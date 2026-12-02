import { AdminUser } from '../types';

const LOGIN_LOCKOUT_STORAGE_KEY = 'jobsmart_sec_login_lockout_v3';
const RATE_LIMIT_MEMORY: Record<string, number[]> = {};

const SQLI_NOSQLI_XSS_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  {
    pattern: /\b(?:union\s+(?:all\s+)?select|select\s+.*\s+from\s+information_schema|drop\s+table|truncate\s+table|alter\s+table|insert\s+into\s+\w+\s+values|delete\s+from\s+\w+)\b/i,
    label: 'SQL Injection (DDL/DML/UNION)',
  },
  {
    pattern: /(?:'\s*(?:or|and)\s*'?\d+'?\s*=\s*'?\d+'?|--\s*$|;\s*(?:exec|execute|declare|sp_|xp_))/i,
    label: 'SQL Boolean/Tautology or Command Injection',
  },
  {
    pattern: /\b(?:sleep\s*\(\s*\d+\s*\)|benchmark\s*\(\s*\d+|waitfor\s+delay|pg_sleep)\b/i,
    label: 'Time-Based Blind SQL Injection',
  },
  {
    pattern: /(?:\$where|\$ne|\$gt|\$lt|\$gte|\$lte|\$regex|\$nin|\$in)\s*:/i,
    label: 'NoSQL Operator Injection',
  },
  {
    pattern: /<\s*\/?\s*(?:script|iframe|object|embed|applet|meta|link|style|svg)\b/i,
    label: 'Cross-Site Scripting (XSS Tag)',
  },
  {
    pattern: /(?:javascript\s*:|vbscript\s*:|data\s*:\s*text\/html|\bon(?:error|load|click|mouseover|focus|blur)\s*=)/i,
    label: 'Cross-Site Scripting (Event/URI)',
  },
];

/**
 * Inspects a raw string for SQL Injection, NoSQL Injection, or XSS attack vectors.
 */
export function detectMaliciousInjection(raw: unknown): {
  malicious: boolean;
  reason?: string;
} {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { malicious: false };
  }
  for (const rule of SQLI_NOSQLI_XSS_PATTERNS) {
    if (rule.pattern.test(raw)) {
      return { malicious: true, reason: rule.label };
    }
  }
  return { malicious: false };
}

/**
 * Sanitizes user input strings by removing null bytes, executable HTML/script tags,
 * inline JS event handlers, and dangerous SQL/NoSQL tokens while preserving legitimate text.
 */
export function sanitizeInput(value: unknown, maxLength = 2000): string {
  if (value === null || value === undefined) return '';
  let str = String(value);

  // Strip null bytes & control characters (except newline/tab)
  str = str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  // Strip dangerous HTML tags (<script>, <iframe>, <object>, <embed>, etc.)
  str = str.replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '');
  str = str.replace(/<\s*\/?\s*(?:script|iframe|object|embed|applet|meta|link)\b[^>]*>/gi, '');

  // Strip inline DOM event handlers and javascript: URIs
  str = str.replace(/\bon[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  str = str.replace(/(?:javascript|vbscript)\s*:/gi, '');

  return str.trim().slice(0, maxLength);
}

/**
 * Recursively sanitizes all string fields in an object and strips prototype pollution
 * or NoSQL operator keys ($where, __proto__, constructor, etc.).
 */
export function sanitizePayloadObject<T>(input: T, maxStringLength = 5000): T {
  if (input === null || input === undefined) return input;
  if (typeof input === 'string') {
    return sanitizeInput(input, maxStringLength) as unknown as T;
  }
  if (Array.isArray(input)) {
    return input.map((item) => sanitizePayloadObject(item, maxStringLength)) as unknown as T;
  }
  if (typeof input === 'object') {
    const clean: Record<string, any> = {};
    for (const [key, val] of Object.entries(input as Record<string, any>)) {
      if (
        key === '__proto__' ||
        key === 'constructor' ||
        key === 'prototype' ||
        key.startsWith('$')
      ) {
        continue;
      }
      clean[key] = sanitizePayloadObject(val, maxStringLength);
    }
    return clean as T;
  }
  return input;
}

/**
 * Sliding-window client-side rate limiter to protect against DDoS, bot floods, and rapid write spam.
 */
export function checkClientRateLimit(
  actionKey: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - windowMs;

  const existing = (RATE_LIMIT_MEMORY[actionKey] || []).filter((ts) => ts > windowStart);
  if (existing.length >= maxRequests) {
    const oldest = existing[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    RATE_LIMIT_MEMORY[actionKey] = existing;
    return { allowed: false, retryAfterSec };
  }

  existing.push(now);
  RATE_LIMIT_MEMORY[actionKey] = existing;
  return { allowed: true, retryAfterSec: 0 };
}

export interface LockoutRecord {
  attempts: number;
  lockedUntil: number;
  lockoutTier: number; // 1 = 5m, 2 = 10m, 3 = 20m, 4 = 40m...
  totalLockoutSec: number;
}

export interface LockoutStatus {
  locked: boolean;
  remainingSec: number;
  totalLockoutSec: number;
  attempts: number;
  attemptsLeft: number;
  lockoutTier: number;
  multiplier: number;
}

function getLockoutMap(): Record<string, LockoutRecord> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(LOGIN_LOCKOUT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLockoutMap(map: Record<string, LockoutRecord>): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LOGIN_LOCKOUT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage error
  }
}

/**
 * Checks if an account or portal is temporarily locked out due to 3 wrong password or 2FA entries.
 * Enforces a progressive multiplying cooldown: 5 min -> 10 min -> 20 min -> 40 min.
 */
export function checkLoginLockout(
  portal: 'admin' | 'referrer',
  identifier = 'global',
  maxAttempts = 3
): LockoutStatus {
  const map = getLockoutMap();
  const specificKey = `${portal}_${identifier.trim().toLowerCase() || 'global'}`;
  const globalKey = `${portal}_global_terminal`;

  const now = Date.now();
  const candidates = [
    { key: specificKey, rec: map[specificKey] },
    { key: globalKey, rec: map[globalKey] },
  ];

  let dirty = false;
  for (const item of candidates) {
    if (item.rec && item.rec.lockedUntil !== 0 && item.rec.lockedUntil <= now) {
      // Lockout timer finished: reset attempts to 0 for the next cycle, but keep lockoutTier so repeat failure multiplies!
      map[item.key] = {
        attempts: 0,
        lockedUntil: 0,
        lockoutTier: item.rec.lockoutTier || 1,
        totalLockoutSec: item.rec.totalLockoutSec || 300,
      };
      dirty = true;
    }
  }
  if (dirty) {
    saveLockoutMap(map);
  }

  const activeSpecific = map[specificKey];
  const activeGlobal = map[globalKey];

  const lockedRec =
    activeSpecific && activeSpecific.lockedUntil > now
      ? activeSpecific
      : activeGlobal && activeGlobal.lockedUntil > now
      ? activeGlobal
      : null;

  if (lockedRec) {
    const tier = Math.max(1, lockedRec.lockoutTier || 1);
    const multiplier = Math.pow(2, tier - 1);
    const totalSec = lockedRec.totalLockoutSec || 300 * multiplier;
    return {
      locked: true,
      remainingSec: Math.max(1, Math.ceil((lockedRec.lockedUntil - now) / 1000)),
      totalLockoutSec: totalSec,
      attempts: lockedRec.attempts || maxAttempts,
      attemptsLeft: 0,
      lockoutTier: tier,
      multiplier,
    };
  }

  const currentRec = activeSpecific || activeGlobal;
  const attempts = currentRec?.attempts || 0;
  const tier = currentRec?.lockoutTier || 0;
  const multiplier = tier > 0 ? Math.pow(2, tier - 1) : 1;

  return {
    locked: false,
    remainingSec: 0,
    totalLockoutSec: 300 * multiplier,
    attempts,
    attemptsLeft: Math.max(0, maxAttempts - attempts),
    lockoutTier: tier,
    multiplier,
  };
}

/**
 * Records a failed login or 2FA attempt.
 * After 3 wrong entries, locks the portal for 5 minutes on Tier 1, 10 minutes on Tier 2, 20 minutes on Tier 3, etc.
 */
export function recordFailedLoginAttempt(
  portal: 'admin' | 'referrer',
  identifier = 'global',
  maxAttempts = 3,
  baseLockoutMs = 5 * 60 * 1000
): LockoutStatus {
  const map = getLockoutMap();
  const specificKey = `${portal}_${identifier.trim().toLowerCase() || 'global'}`;
  const globalKey = `${portal}_global_terminal`;

  const currentSpecific = map[specificKey] || {
    attempts: 0,
    lockedUntil: 0,
    lockoutTier: 0,
    totalLockoutSec: 300,
  };
  const currentGlobal = map[globalKey] || {
    attempts: 0,
    lockedUntil: 0,
    lockoutTier: 0,
    totalLockoutSec: 300,
  };

  const nextAttempts = Math.max(currentSpecific.attempts, currentGlobal.attempts) + 1;
  const baseTier = Math.max(currentSpecific.lockoutTier || 0, currentGlobal.lockoutTier || 0);

  if (nextAttempts >= maxAttempts) {
    const nextTier = baseTier + 1;
    const multiplier = Math.pow(2, nextTier - 1); // 1x (5m), 2x (10m), 4x (20m), 8x (40m)
    const lockoutDurationMs = baseLockoutMs * multiplier;
    const totalLockoutSec = Math.ceil(lockoutDurationMs / 1000);
    const lockedUntil = Date.now() + lockoutDurationMs;

    const updatedRec: LockoutRecord = {
      attempts: nextAttempts,
      lockedUntil,
      lockoutTier: nextTier,
      totalLockoutSec,
    };

    map[specificKey] = updatedRec;
    map[globalKey] = updatedRec;
    saveLockoutMap(map);

    return {
      locked: true,
      remainingSec: totalLockoutSec,
      totalLockoutSec,
      attempts: nextAttempts,
      attemptsLeft: 0,
      lockoutTier: nextTier,
      multiplier,
    };
  }

  const partialRec: LockoutRecord = {
    attempts: nextAttempts,
    lockedUntil: 0,
    lockoutTier: baseTier,
    totalLockoutSec: Math.ceil((baseLockoutMs * Math.pow(2, Math.max(0, baseTier))) / 1000),
  };

  map[specificKey] = partialRec;
  map[globalKey] = partialRec;
  saveLockoutMap(map);

  return {
    locked: false,
    remainingSec: 0,
    totalLockoutSec: partialRec.totalLockoutSec,
    attempts: nextAttempts,
    attemptsLeft: Math.max(0, maxAttempts - nextAttempts),
    lockoutTier: baseTier,
    multiplier: Math.pow(2, Math.max(0, baseTier)),
  };
}

export function clearLoginAttempts(portal: 'admin' | 'referrer', identifier = 'global'): void {
  const specificKey = `${portal}_${identifier.trim().toLowerCase() || 'global'}`;
  const globalKey = `${portal}_global_terminal`;
  const map = getLockoutMap();
  delete map[specificKey];
  delete map[globalKey];
  saveLockoutMap(map);
}

// Fields written by earlier versions of the site. They must never be kept or returned.
const LEGACY_CREDENTIAL_FIELDS = ['password', 'password_plain', 'totp_secret', 'totp_enabled'];

export function hasLegacyCredentials(user: object): boolean {
  return LEGACY_CREDENTIAL_FIELDS.some((field) => field in user);
}

/** Returns the account without any old stored credentials. */
export function stripSensitiveUserFields(user: AdminUser): AdminUser {
  return Object.fromEntries(
    Object.entries(user).filter(([key]) => !LEGACY_CREDENTIAL_FIELDS.includes(key))
  ) as unknown as AdminUser;
}
