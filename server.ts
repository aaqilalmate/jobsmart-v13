import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
interface FirebaseConfigJson {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId: string;
}

function loadPrimaryFirebaseConfig(): FirebaseConfigJson {
  const cfgPath = path.join(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(cfgPath, 'utf8');
  return JSON.parse(raw) as FirebaseConfigJson;
}

const RUNTIME_DB_STATE_PATH = path.join(process.cwd(), '.jobsmart-db-state.json');

interface RuntimeDbState {
  activeTarget: 'primary' | 'replacement';
  replacementConfig: {
    label: string;
    projectId: string;
    firestoreDatabaseId: string;
    storageBucket: string;
    authDomain: string;
    apiKey: string;
    appId?: string;
    messagingSenderId?: string;
  } | null;
  migrationStatus: {
    state: 'idle' | 'validated' | 'switched';
    lastSwitchedAt: string | null;
    switchedBy: string | null;
    note: string | null;
  };
  backupInfo: {
    lastExportedAt: string | null;
    exportedBy: string | null;
    collectionsCovered: string[];
  };
}

const DEFAULT_BACKUP_COLLECTIONS = [
  'job_categories',
  'locations',
  'jobs',
  'ad_requests',
  'admins',
  'bank_accounts',
  'job_payments',
  'referrer_payouts',
  'referral_links',
  'blog_posts',
  'legal_documents',
  'settings',
];

function readRuntimeDbState(): RuntimeDbState {
  try {
    if (fs.existsSync(RUNTIME_DB_STATE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(RUNTIME_DB_STATE_PATH, 'utf8'));
      return {
        activeTarget: parsed.activeTarget === 'replacement' ? 'replacement' : 'primary',
        replacementConfig: parsed.replacementConfig || null,
        migrationStatus: parsed.migrationStatus || {
          state: 'idle',
          lastSwitchedAt: null,
          switchedBy: null,
          note: null,
        },
        backupInfo: parsed.backupInfo || {
          lastExportedAt: null,
          exportedBy: null,
          collectionsCovered: DEFAULT_BACKUP_COLLECTIONS,
        },
      };
    }
  } catch {
    // fallback cleanly
  }
  return {
    activeTarget: 'primary',
    replacementConfig: null,
    migrationStatus: {
      state: 'idle',
      lastSwitchedAt: null,
      switchedBy: null,
      note: null,
    },
    backupInfo: {
      lastExportedAt: null,
      exportedBy: null,
      collectionsCovered: DEFAULT_BACKUP_COLLECTIONS,
    },
  };
}

function writeRuntimeDbState(state: RuntimeDbState): void {
  fs.writeFileSync(RUNTIME_DB_STATE_PATH, JSON.stringify(state, null, 2), 'utf8');
}

function isValidFirebaseProjectId(projectId: string): boolean {
  return /^[a-z][a-z0-9-]{4,60}$/.test(projectId);
}

function isValidFirestoreDbId(dbId: string): boolean {
  return dbId === '(default)' || /^[a-z0-9-]{4,120}$/.test(dbId);
}

function buildFirestoreBaseUrl(projectId: string, databaseId: string): string {
  if (!isValidFirebaseProjectId(projectId) || !isValidFirestoreDbId(databaseId)) {
    throw new Error('Invalid Firebase Project ID or Firestore Database ID format.');
  }
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents`;
}

function getEffectiveTargetConfig() {
  const primary = loadPrimaryFirebaseConfig();
  const state = readRuntimeDbState();
  if (state.activeTarget === 'replacement' && state.replacementConfig) {
    return { primary, state, active: state.replacementConfig };
  }
  return {
    primary,
    state,
    active: {
      label: 'Primary Production Firebase',
      projectId: primary.projectId,
      firestoreDatabaseId: primary.firestoreDatabaseId,
      storageBucket: primary.storageBucket,
      authDomain: primary.authDomain,
      apiKey: primary.apiKey,
    },
  };
}

interface AdminSession {
  uid: string;
  username: string;
  role: string;
  idToken: string;
}

function extractBearerToken(req: express.Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim();
}

function decodeFirestoreStringField(field: any): string {
  if (!field) return '';
  if (typeof field.stringValue === 'string') return field.stringValue;
  return '';
}

function decodeFirestoreBoolField(field: any): boolean {
  if (!field) return false;
  return Boolean(field.booleanValue);
}

// Google checks the token's signature, expiry and project, and returns the account it belongs to.
async function verifyFirebaseIdToken(idToken: string): Promise<{ uid: string } | null> {
  const primary = loadPrimaryFirebaseConfig();
  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(primary.apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!resp.ok) return null;
  const json = (await resp.json()) as { users?: Array<{ localId?: string; disabled?: boolean }> };
  const user = json.users?.[0];
  return user?.localId && !user.disabled ? { uid: user.localId } : null;
}

async function loadAdminSession(req: express.Request): Promise<AdminSession | null> {
  const idToken = extractBearerToken(req);
  const verified = idToken ? await verifyFirebaseIdToken(idToken) : null;
  if (!idToken || !verified) return null;

  // Read the caller's own role record as the caller, so the database rules apply
  const primary = loadPrimaryFirebaseConfig();
  const baseUrl = buildFirestoreBaseUrl(primary.projectId, primary.firestoreDatabaseId);
  const resp = await fetch(`${baseUrl}/admins/${encodeURIComponent(verified.uid)}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!resp.ok) return null;
  const { fields = {} } = (await resp.json()) as { fields?: Record<string, any> };
  if (!decodeFirestoreBoolField(fields.is_active)) return null;
  const role = decodeFirestoreStringField(fields.role);
  const isAdminPortal =
    role === 'super_admin' ||
    role === 'admin' ||
    (decodeFirestoreStringField(fields.portal_access) === 'admin' && role !== 'referrer' && role !== 'call_agent');
  if (!isAdminPortal) return null;
  return { uid: verified.uid, username: decodeFirestoreStringField(fields.username), role, idToken };
}

async function requireAdminSession(req: express.Request, res: express.Response, next: express.NextFunction) {
  const session = await loadAdminSession(req).catch(() => null);
  if (!session) {
    return res.status(401).json({ success: false, error: 'Please sign in with an admin account.' });
  }
  (req as any).adminSession = session;
  next();
}

async function requireSuperAdminSession(req: express.Request, res: express.Response, next: express.NextFunction) {
  const session = await loadAdminSession(req).catch(() => null);
  if (!session || session.role !== 'super_admin') {
    return res.status(403).json({ success: false, error: 'Only Super Admin accounts can do this.' });
  }
  (req as any).adminSession = session;
  next();
}

function getTextModelClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 8000,
      headers: {
        'User-Agent': 'jobsmart-server',
      },
    },
  });
}

// Built-in parser used when the text model is unavailable
function fallbackExtractJobDetails(
  rawText: string,
  categories: Array<{ id: string; name: string; slug?: string }>,
  locations: Array<{ id: string; name: string; slug?: string }>
) {
  const text = rawText.trim();
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Extract Title
  let title = '';
  const titleLabeled = text.match(
    /(?:job\s*title|position|vacancy|role|hiring(?:\s+for)?|looking\s+for)\s*[:\-–]\s*([^\n\r]+)/i
  );
  if (titleLabeled?.[1]) {
    title = titleLabeled[1].trim();
  } else {
    const weAreHiring = text.match(
      /(?:we\s+are\s+hiring|urgent\s+vacancy(?:\s+for)?|applications\s+are\s+invited\s+for(?:\s+the\s+post\s+of)?)\s+(?:a\s+|an\s+)?([^\n\r.,]+)/i
    );
    if (weAreHiring?.[1]) {
      title = weAreHiring[1]
        .trim()
        .replace(/\s+\bat\s+[A-Z].*$/i, '')
        .replace(/\s+\bin\s+[A-Z].*$/i, '')
        .trim();
    } else if (lines.length > 0) {
      title = lines[0].replace(/^[#*•\-–\s]+/, '').slice(0, 120);
    }
  }

  // 2. Extract Company Name
  let company_name = '';
  const companyLabeled = text.match(
    /(?:company(?:\s+name)?|organization|employer|institution)\s*[:\-–]\s*([^\n\r]+)/i
  );
  if (companyLabeled?.[1]) {
    company_name = companyLabeled[1].trim();
  } else {
    const atCompany = text.match(
      /\bat\s+([A-Z][A-Za-z0-9&'()\- ]{1,50}?)(?=\s+in\s+[A-Z]|\.|,|\r|\n|$)/
    );
    if (atCompany?.[1]) {
      company_name = atCompany[1].trim();
    }
  }

  // 3. Match Location (Sri Lankan 25 districts)
  const lowerText = text.toLowerCase();
  let location_id = 'colombo';
  const defaultLocations =
    Array.isArray(locations) && locations.length > 0
      ? locations
      : [
          { id: 'colombo', name: 'Colombo' },
          { id: 'gampaha', name: 'Gampaha' },
          { id: 'kalutara', name: 'Kalutara' },
          { id: 'kandy', name: 'Kandy' },
          { id: 'galle', name: 'Galle' },
          { id: 'kurunegala', name: 'Kurunegala' },
          { id: 'jaffna', name: 'Jaffna' },
          { id: 'matara', name: 'Matara' },
          { id: 'negombo', name: 'Gampaha' },
          { id: 'anuradhapura', name: 'Anuradhapura' },
          { id: 'ratnapura', name: 'Ratnapura' },
          { id: 'badulla', name: 'Badulla' },
          { id: 'batticaloa', name: 'Batticaloa' },
          { id: 'trincomalee', name: 'Trincomalee' },
        ];

  for (const loc of defaultLocations) {
    const locName = (loc.name || loc.id).toLowerCase();
    if (lowerText.includes(locName) || lowerText.includes(loc.id.toLowerCase())) {
      location_id = loc.id;
      break;
    }
  }

  // 4. Match Category
  let category_id =
    Array.isArray(categories) && categories.length > 0 ? categories[0].id : 'it-software';
  const keywordCategoryMap: Array<{ keywords: string[]; id: string }> = [
    {
      keywords: ['software', 'developer', 'engineer', 'react', 'node', 'java', 'python', 'qa', 'devops', 'it ', 'cyber', 'data'],
      id: 'it-software',
    },
    {
      keywords: ['accountant', 'accounting', 'audit', 'finance', 'bookkeeper', 'ca ', 'cima', 'acca', 'tax'],
      id: 'accounting-finance',
    },
    {
      keywords: ['bank', 'insurance', 'credit', 'leasing', 'teller', 'microfinance'],
      id: 'banking-insurance',
    },
    {
      keywords: ['sales', 'marketing', 'business development', 'brand', 'digital marketing', 'seo', 'social media'],
      id: 'sales-marketing',
    },
    {
      keywords: ['hr', 'human resource', 'recruitment', 'talent', 'payroll'],
      id: 'human-resources',
    },
    {
      keywords: ['teacher', 'lecturer', 'tutor', 'academic', 'school', 'education'],
      id: 'education',
    },
    {
      keywords: ['nurse', 'doctor', 'medical', 'pharmacist', 'lab', 'hospital', 'healthcare'],
      id: 'healthcare',
    },
    {
      keywords: ['hotel', 'chef', 'cook', 'waiter', 'hospitality', 'resort', 'tourism', 'barista'],
      id: 'hospitality-tourism',
    },
    {
      keywords: ['civil', 'mechanical', 'electrical', 'quantity surveyor', 'draughtsman', 'construction'],
      id: 'engineering',
    },
    {
      keywords: ['customer service', 'call center', 'receptionist', 'front office', 'support'],
      id: 'customer-service',
    },
    {
      keywords: ['admin', 'secretary', 'coordinator', 'office assistant', 'data entry', 'clerk'],
      id: 'administration',
    },
    {
      keywords: ['driver', 'logistics', 'warehouse', 'supply chain', 'storekeeper', 'delivery', 'shipping'],
      id: 'logistics-transportation',
    },
  ];

  for (const entry of keywordCategoryMap) {
    if (entry.keywords.some((kw) => lowerText.includes(kw))) {
      const matched =
        Array.isArray(categories) &&
        categories.find(
          (c) =>
            c.id.toLowerCase().includes(entry.id) ||
            (c.slug && c.slug.toLowerCase().includes(entry.id))
        );
      category_id = matched ? matched.id : entry.id;
      break;
    }
  }

  // 5. Employment & Workplace Type
  let employment_type = 'Full-Time';
  if (/\bpart[\s\-]*time\b/i.test(text)) employment_type = 'Part-Time';
  else if (/\bintern(?:ship)?\b|\btrainee\b/i.test(text)) employment_type = 'Internship';
  else if (/\bcontract\b/i.test(text)) employment_type = 'Contract';
  else if (/\btemporary\b/i.test(text)) employment_type = 'Temporary';

  let workplace_type = 'On-site';
  if (/\bremote\b|\bwork\s+from\s+home\b|\bwfh\b/i.test(text)) workplace_type = 'Remote';
  else if (/\bhybrid\b/i.test(text)) workplace_type = 'Hybrid';

  // 6. Salary extraction
  let salary_min = 0;
  let salary_max = 0;
  let salary_visible = false;
  const salaryRangeMatch = text.match(
    /(?:lkr|rs\.?|salary)\s*[:\-]?\s*([\d,]{4,9})\s*(?:to|\-|–|~)\s*(?:lkr|rs\.?)?\s*([\d,]{4,9})/i
  );
  if (salaryRangeMatch) {
    salary_min = Number(salaryRangeMatch[1].replace(/,/g, '')) || 0;
    salary_max = Number(salaryRangeMatch[2].replace(/,/g, '')) || 0;
    salary_visible = salary_min > 0 || salary_max > 0;
  } else {
    const singleSalaryMatch = text.match(/(?:lkr|rs\.?|salary\s*[:\-])\s*([\d,]{5,9})/i);
    if (singleSalaryMatch) {
      salary_min = Number(singleSalaryMatch[1].replace(/,/g, '')) || 0;
      salary_visible = salary_min > 0;
    }
  }

  // 7. Contact channels (Email, WhatsApp/Phone, URL)
  const emailMatch = text.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/);
  const contact_email = emailMatch ? emailMatch[0] : '';

  const phoneMatch = text.match(/(?:\+94|0)\s*7\d[\d\s\-]{7,9}/);
  let whatsapp_number = '';
  if (phoneMatch) {
    const digits = phoneMatch[0].replace(/\D/g, '');
    whatsapp_number = digits.startsWith('0')
      ? `+94${digits.slice(1)}`
      : digits.startsWith('94')
      ? `+${digits}`
      : phoneMatch[0].trim();
  }

  const urlMatch = text.match(/https?:\/\/[^\s,;)>"']+/i);
  const career_url = urlMatch ? urlMatch[0] : '';

  let application_method = 'whatsapp';
  if (whatsapp_number && contact_email) application_method = 'mixed';
  else if (contact_email && !whatsapp_number) application_method = 'email';
  else if (career_url && !whatsapp_number && !contact_email) application_method = 'portal';

  // 8. Experience Level
  let experience_level = 'Mid Level (2-4 years)';
  const expMatch = text.match(/(\d+\s*(?:\+|\-\s*\d+)?\s*years?(?:\s+of\s+experience)?)/i);
  if (expMatch) {
    experience_level = expMatch[1].trim();
  } else if (/\bfresher|\bentry\s+level|\bschool\s+leaver|\bno\s+experience/i.test(text)) {
    experience_level = 'Entry Level / School Leaver';
  }

  // 9. Deadline (YYYY-MM-DD)
  let deadline = '';
  const isoDateMatch = text.match(/\b(202\d-\d{2}-\d{2})\b/);
  if (isoDateMatch) {
    deadline = isoDateMatch[1];
  }

  // 10. Split Responsibilities & Requirements if headings exist
  let responsibilities = '';
  let requirements = '';

  const respSection = text.match(
    /(?:responsibilities|duties|what\s+you\s+will\s+do|key\s+role)\s*[:\-]?\s*([\s\S]*?)(?=(?:requirements|qualifications|skills|who\s+you\s+are|how\s+to\s+apply|salary|benefits|$))/i
  );
  if (respSection?.[1] && respSection[1].trim().length > 10) {
    responsibilities = respSection[1].trim().slice(0, 4000);
  }

  const reqSection = text.match(
    /(?:requirements|qualifications|skills\s+required|candidate\s+profile)\s*[:\-]?\s*([\s\S]*?)(?=(?:responsibilities|duties|how\s+to\s+apply|benefits|send\s+your\s+cv|$))/i
  );
  if (reqSection?.[1] && reqSection[1].trim().length > 10) {
    requirements = reqSection[1].trim().slice(0, 4000);
  }

  return {
    title: title || 'Job Vacancy',
    company_name: company_name || 'Hiring Organization',
    category_id,
    location_id,
    employment_type,
    workplace_type,
    salary_min,
    salary_max,
    salary_currency: 'LKR',
    salary_visible,
    description: text.slice(0, 8000),
    responsibilities,
    requirements,
    experience_level,
    application_method,
    whatsapp_number,
    contact_email,
    career_url,
    external_instructions: '',
    deadline,
  };
}

// ==========================================================================
// SERVER-SIDE SECURITY: ANTI-DDOS RATE LIMITING, WAF & INJECTION PROTECTION
// ==========================================================================
const ipRequestLog = new Map<string, number[]>();
const ipExtractLog = new Map<string, number[]>();

function getClientIp(req: express.Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim().slice(0, 64);
  }
  return (req.socket?.remoteAddress || '127.0.0.1').slice(0, 64);
}

function isRateLimited(
  store: Map<string, number[]>,
  ip: string,
  maxReqs: number,
  windowMs: number
): { limited: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - windowMs;
  const timestamps = (store.get(ip) || []).filter((t) => t > windowStart);

  if (timestamps.length >= maxReqs) {
    const oldest = timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    store.set(ip, timestamps);
    return { limited: true, retryAfterSec };
  }

  timestamps.push(now);
  store.set(ip, timestamps);
  return { limited: false, retryAfterSec: 0 };
}

const SERVER_INJECTION_PATTERNS: RegExp[] = [
  /\b(?:union\s+(?:all\s+)?select|select\s+.*\s+from\s+information_schema|drop\s+table|truncate\s+table|delete\s+from\s+\w+)\b/i,
  /(?:'\s*(?:or|and)\s*'?\d+'?\s*=\s*'?\d+'?|;\s*(?:exec|execute|xp_cmdshell|sp_))/i,
  /\b(?:sleep\s*\(\s*\d+\s*\)|benchmark\s*\(\s*\d+|waitfor\s+delay|pg_sleep)\b/i,
  /(?:\$where|\$ne|\$gt|\$lt|\$regex)\s*:/i,
  /<\s*script\b[^>]*>[\s\S]*?<\s*\/\s*script\s*>/i,
];

function containsMaliciousPayload(val: unknown, depth = 0): boolean {
  if (depth > 5 || val === null || val === undefined) return false;
  if (typeof val === 'string') {
    return SERVER_INJECTION_PATTERNS.some((rx) => rx.test(val));
  }
  if (Array.isArray(val)) {
    return val.some((item) => containsMaliciousPayload(item, depth + 1));
  }
  if (typeof val === 'object') {
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype' || k.startsWith('$')) {
        return true;
      }
      if (containsMaliciousPayload(v, depth + 1)) return true;
    }
  }
  return false;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // 1. Security Headers Middleware (Anti-XSS, Clickjacking & MIME-Sniffing Protection)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
    );
    next();
  });

  // 2. Strict JSON Body Size Limit (250kb) to prevent memory-exhaustion DDoS payloads
  app.use(express.json({ limit: '250kb' }));

  // 3. Global API Anti-DDoS Rate Limiter & SQLi/NoSQLi/XSS Request Firewall
  app.use('/api', (req, res, next) => {
    const ip = getClientIp(req);
    const rateCheck = isRateLimited(ipRequestLog, ip, 60, 60 * 1000);
    if (rateCheck.limited) {
      res.setHeader('Retry-After', String(rateCheck.retryAfterSec));
      return res.status(429).json({
        success: false,
        error: `Too many requests detected from your network. Please wait ${rateCheck.retryAfterSec} seconds before retrying.`,
      });
    }

    if (
      containsMaliciousPayload(req.query) ||
      containsMaliciousPayload(req.params) ||
      containsMaliciousPayload(req.body)
    ) {
      return res.status(400).json({
        success: false,
        error: 'Security Firewall: Request blocked due to potentially malicious SQL/NoSQL/script injection patterns.',
      });
    }

    next();
  });

  // ==========================================================================
  // SUPER ADMIN DATABASE MANAGEMENT ENDPOINTS (Non-Destructive Real Operations)
  // ==========================================================================
  app.get('/api/admin/database/status', requireSuperAdminSession, async (_req, res) => {
    try {
      const { primary, state, active } = getEffectiveTargetConfig();
      const baseUrl = buildFirestoreBaseUrl(active.projectId, active.firestoreDatabaseId);
      let connected = false;
      let healthStatus: 'healthy' | 'degraded' | 'error' = 'error';
      let lastError: string | null = null;

      try {
        const probeResp = await fetch(
          `${baseUrl}/job_categories?key=${encodeURIComponent(active.apiKey || primary.apiKey)}&pageSize=1`
        );
        if (probeResp.ok) {
          connected = true;
          healthStatus = 'healthy';
        } else {
          const text = await probeResp.text();
          healthStatus = 'degraded';
          lastError = `Firestore HTTP ${probeResp.status}: ${text.slice(0, 240)}`;
        }
      } catch (probeErr: any) {
        healthStatus = 'error';
        lastError = probeErr?.message || 'Unable to connect to Firestore endpoint.';
      }

      return res.json({
        success: true,
        status: {
          connected,
          activeTarget: state.activeTarget,
          primaryConfig: {
            label: 'Primary Production Firebase',
            projectId: primary.projectId,
            firestoreDatabaseId: primary.firestoreDatabaseId,
            storageBucket: primary.storageBucket,
            authDomain: primary.authDomain,
          },
          replacementConfig: state.replacementConfig
            ? {
                label: state.replacementConfig.label,
                projectId: state.replacementConfig.projectId,
                firestoreDatabaseId: state.replacementConfig.firestoreDatabaseId,
                storageBucket: state.replacementConfig.storageBucket,
                authDomain: state.replacementConfig.authDomain,
              }
            : null,
          healthStatus,
          lastError,
          lastCheckedAt: new Date().toISOString(),
          migrationStatus: state.migrationStatus,
          backupInfo: state.backupInfo,
        },
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Failed to inspect database status.',
      });
    }
  });

  app.post('/api/admin/database/test-rw', requireSuperAdminSession, async (req, res) => {
    try {
      const primary = loadPrimaryFirebaseConfig();
      const targetProjectId = primary.projectId;
      const targetDbId = primary.firestoreDatabaseId;
      const authHeader = { Authorization: `Bearer ${((req as any).adminSession as AdminSession).idToken}` };

      const baseUrl = buildFirestoreBaseUrl(targetProjectId, targetDbId);
      const probeId = `probe_${Date.now()}`;
      const docUrl = `${baseUrl}/healthcheck/${probeId}`;

      const writeResp = await fetch(docUrl, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({
          fields: {
            probe: { stringValue: probeId },
            checked_at: { stringValue: new Date().toISOString() },
          },
        }),
      });
      if (!writeResp.ok) {
        const msg = await writeResp.text();
        return res.status(400).json({
          success: false,
          readOk: false,
          writeOk: false,
          error: `Write probe failed (${writeResp.status}): ${msg.slice(0, 300)}`,
        });
      }

      const readResp = await fetch(docUrl, { headers: authHeader });
      const readOk = readResp.ok;
      await fetch(docUrl, { method: 'DELETE', headers: authHeader }).catch(() => undefined);

      return res.json({
        success: readOk,
        readOk,
        writeOk: true,
        projectId: targetProjectId,
        firestoreDatabaseId: targetDbId,
        testedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        readOk: false,
        writeOk: false,
        error: err?.message || 'Read/write probe failed.',
      });
    }
  });

  app.post('/api/admin/database/validate', requireSuperAdminSession, async (req, res) => {
    try {
      const { label, projectId, firestoreDatabaseId, storageBucket, authDomain, apiKey, appId, messagingSenderId } =
        req.body || {};
      const cleanProject = String(projectId || '').trim();
      const cleanDbId = String(firestoreDatabaseId || '(default)').trim();
      const cleanKey = String(apiKey || '').trim();

      if (!isValidFirebaseProjectId(cleanProject)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid Firebase Project ID (lowercase letters, digits, hyphens only).',
        });
      }
      if (!isValidFirestoreDbId(cleanDbId)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid Firestore Database ID.',
        });
      }
      if (!cleanKey || cleanKey.length < 15) {
        return res.status(400).json({
          success: false,
          error: 'Valid Firebase Web API Key is required to validate connection.',
        });
      }

      const baseUrl = buildFirestoreBaseUrl(cleanProject, cleanDbId);
      const checkResp = await fetch(`${baseUrl}/job_categories?key=${encodeURIComponent(cleanKey)}&pageSize=1`);
      if (!checkResp.ok) {
        const errText = await checkResp.text();
        return res.status(400).json({
          success: false,
          error: `Replacement database validation failed (${checkResp.status}): ${errText.slice(0, 280)}`,
        });
      }

      const state = readRuntimeDbState();
      state.replacementConfig = {
        label: String(label || 'Replacement Firebase Database').trim().slice(0, 100),
        projectId: cleanProject,
        firestoreDatabaseId: cleanDbId,
        storageBucket: String(storageBucket || `${cleanProject}.firebasestorage.app`).trim(),
        authDomain: String(authDomain || `${cleanProject}.firebaseapp.com`).trim(),
        apiKey: cleanKey,
        appId: appId ? String(appId).trim() : undefined,
        messagingSenderId: messagingSenderId ? String(messagingSenderId).trim() : undefined,
      };
      state.migrationStatus = {
        ...state.migrationStatus,
        state: 'validated',
        note: `Validated replacement project ${cleanProject} (${cleanDbId}). Production database untouched.`,
      };
      writeRuntimeDbState(state);

      return res.json({
        success: true,
        message: 'Replacement database connection validated successfully. Ready for approved switching.',
        replacementConfig: {
          label: state.replacementConfig.label,
          projectId: state.replacementConfig.projectId,
          firestoreDatabaseId: state.replacementConfig.firestoreDatabaseId,
          storageBucket: state.replacementConfig.storageBucket,
          authDomain: state.replacementConfig.authDomain,
        },
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || 'Validation failed.',
      });
    }
  });

  app.post('/api/admin/database/switch', requireSuperAdminSession, async (req, res) => {
    try {
      const { target, confirmed } = req.body || {};
      if (confirmed !== true) {
        return res.status(400).json({
          success: false,
          error: 'Explicit confirmation flag is required before switching active database target.',
        });
      }
      if (target !== 'primary' && target !== 'replacement') {
        return res.status(400).json({
          success: false,
          error: 'Target must be "primary" or "replacement".',
        });
      }

      const state = readRuntimeDbState();
      if (target === 'replacement' && !state.replacementConfig) {
        return res.status(400).json({
          success: false,
          error: 'No validated replacement database is configured. Validate a connection first.',
        });
      }

      const session = (req as any).adminSession as AdminSession;
      state.activeTarget = target;
      state.migrationStatus = {
        state: 'switched',
        lastSwitchedAt: new Date().toISOString(),
        switchedBy: session.username,
        note:
          target === 'primary'
            ? 'Switched back to Primary Production Firebase database.'
            : `Switched active backend target to ${state.replacementConfig?.projectId}. Primary production database preserved intact.`,
      };
      writeRuntimeDbState(state);

      return res.json({
        success: true,
        activeTarget: state.activeTarget,
        migrationStatus: state.migrationStatus,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Failed to switch database target.',
      });
    }
  });

  app.get('/api/admin/database/backup-export', requireSuperAdminSession, async (req, res) => {
    try {
      const { primary, state, active } = getEffectiveTargetConfig();
      const baseUrl = buildFirestoreBaseUrl(active.projectId, active.firestoreDatabaseId);
      const apiKey = active.apiKey || primary.apiKey;
      const session = (req as any).adminSession as AdminSession;
      const headers: Record<string, string> =
        active.projectId === primary.projectId ? { Authorization: `Bearer ${session.idToken}` } : {};
      const exportPayload: Record<string, unknown> = {
        exportedAt: new Date().toISOString(),
        projectId: active.projectId,
        firestoreDatabaseId: active.firestoreDatabaseId,
        collections: {},
      };

      const collectionsData: Record<string, any[]> = {};
      for (const col of DEFAULT_BACKUP_COLLECTIONS) {
        try {
          const resp = await fetch(`${baseUrl}/${col}?key=${encodeURIComponent(apiKey)}&pageSize=300`, { headers });
          if (resp.ok) {
            const json = (await resp.json()) as { documents?: any[] };
            collectionsData[col] = json.documents || [];
            for (const document of collectionsData[col]) {
              for (const field of ['password', 'password_plain', 'totp_secret']) delete document.fields?.[field];
            }
          } else {
            collectionsData[col] = [];
          }
        } catch {
          collectionsData[col] = [];
        }
      }
      exportPayload.collections = collectionsData;

      state.backupInfo = {
        lastExportedAt: exportPayload.exportedAt as string,
        exportedBy: session.username,
        collectionsCovered: DEFAULT_BACKUP_COLLECTIONS,
      };
      writeRuntimeDbState(state);

      res.setHeader('Content-Type', 'application/json');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="jobsmart-firebase-backup-${new Date().toISOString().slice(0, 10)}.json"`
      );
      return res.send(JSON.stringify(exportPayload, null, 2));
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Failed to export database backup.',
      });
    }
  });

  // ==========================================================================
  // JOB DESCRIPTION IMPORT ENDPOINT (Admin Only)
  // Tries each configured model in turn,
  // with a resilient server-side parser fallback so Admin extraction never fails.
  // ==========================================================================
  app.post('/api/admin/extract-job', requireAdminSession, async (req, res) => {
    const ip = getClientIp(req);
    const extractLimit = isRateLimited(ipExtractLog, ip, 15, 60 * 1000);
    if (extractLimit.limited) {
      res.setHeader('Retry-After', String(extractLimit.retryAfterSec));
      return res.status(429).json({
        success: false,
        error: `Rate limit reached for job import. Please wait ${extractLimit.retryAfterSec} seconds.`,
      });
    }

    const { rawText, categories, locations } = req.body || {};

    if (!rawText || typeof rawText !== 'string' || rawText.trim().length < 15) {
      return res.status(400).json({
        success: false,
        error: 'Please paste a valid job description (at least 15 characters) to extract.',
      });
    }

    const categoryListText = Array.isArray(categories)
      ? categories.map((c: any) => `${c.id} (${c.name})`).join(', ')
      : 'it-software, banking-insurance, accounting-finance, sales-marketing, education, healthcare, hospitality-tourism, engineering, human-resources, administration, customer-service, retail-supermarket, logistics-transportation, construction, manufacturing, government-public-sector';

    const locationListText = Array.isArray(locations)
      ? locations.map((l: any) => `${l.id} (${l.name})`).join(', ')
      : 'colombo, gampaha, kalutara, kandy, matale, nuwara-eliya, galle, matara, hambantota, jaffna, kilinochchi, mannar, vavuniya, mullaitivu, batticaloa, ampara, trincomalee, kurunegala, puttalam, anuradhapura, polonnaruwa, badulla, monaragala, ratnapura, kegalle';

    const todayIso = new Date().toISOString().split('T')[0];
    const client = getTextModelClient();

    if (client) {
      const candidateModels = [
        'gemini-3.8-flash',
        'gemini-flash-latest',
        'gemini-3.1-flash-lite',
      ];

      for (const modelName of candidateModels) {
        try {
          const response = await client.models.generateContent({
            model: modelName,
            contents: `Extract structured Sri Lankan job vacancy details from the following authorized job advertisement text:\n\n"""\n${rawText.slice(0, 15000)}\n"""`,
            config: {
              systemInstruction: `You are an expert recruitment data extractor for Jobsmart.lk in Sri Lanka.
Extract job details accurately from the provided text into the JSON schema.
Rules:
1. Do not invent facts that are not implied by the text. If a field is not mentioned, return an empty string or 0.
2. Map category_id to the closest matching ID from this list: [${categoryListText}].
3. Map location_id to the closest matching Sri Lankan district ID from this list: [${locationListText}]. Default to "colombo" only if location is in Colombo or unspecified.
4. employment_type must be one of: "Full-Time", "Part-Time", "Contract", "Internship", "Temporary".
5. workplace_type must be one of: "On-site", "Remote", "Hybrid".
6. application_method must be one of: "whatsapp", "email", "portal", "mixed".
7. If deadline is mentioned, format it strictly as YYYY-MM-DD (reference date today is ${todayIso}). If not mentioned, return "".
8. Keep description, responsibilities, and requirements clean, well-structured, and human-readable.`,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  title: {
                    type: Type.STRING,
                    description: 'Job title or position name (max 200 chars).',
                  },
                  company_name: {
                    type: Type.STRING,
                    description: 'Hiring company or organization name (max 200 chars).',
                  },
                  category_id: {
                    type: Type.STRING,
                    description: 'Closest matching category ID from the provided category list.',
                  },
                  location_id: {
                    type: Type.STRING,
                    description: 'Closest matching Sri Lankan district ID from the provided location list.',
                  },
                  employment_type: {
                    type: Type.STRING,
                    description: 'One of: Full-Time, Part-Time, Contract, Internship, Temporary.',
                  },
                  workplace_type: {
                    type: Type.STRING,
                    description: 'One of: On-site, Remote, Hybrid.',
                  },
                  salary_min: {
                    type: Type.NUMBER,
                    description: 'Minimum monthly salary in numeric form if stated, otherwise 0.',
                  },
                  salary_max: {
                    type: Type.NUMBER,
                    description: 'Maximum monthly salary in numeric form if stated, otherwise 0.',
                  },
                  salary_currency: {
                    type: Type.STRING,
                    description: 'Currency code, default LKR.',
                  },
                  salary_visible: {
                    type: Type.BOOLEAN,
                    description: 'True if explicit salary numbers were mentioned in the text.',
                  },
                  description: {
                    type: Type.STRING,
                    description: 'Comprehensive role overview and summary paragraph(s).',
                  },
                  responsibilities: {
                    type: Type.STRING,
                    description: 'Bullet-style or line-separated key duties and responsibilities.',
                  },
                  requirements: {
                    type: Type.STRING,
                    description: 'Bullet-style or line-separated qualifications, skills, and education required.',
                  },
                  experience_level: {
                    type: Type.STRING,
                    description: 'Experience level required, e.g., Entry Level, 1-2 years, Mid Level (2-4 years), Senior (5+ years).',
                  },
                  application_method: {
                    type: Type.STRING,
                    description: 'Primary application channel: whatsapp, email, portal, or mixed.',
                  },
                  whatsapp_number: {
                    type: Type.STRING,
                    description: 'WhatsApp or phone number for applications (formatted e.g. +947XXXXXXXX) if present, else empty string.',
                  },
                  contact_email: {
                    type: Type.STRING,
                    description: 'Application email address if present, else empty string.',
                  },
                  career_url: {
                    type: Type.STRING,
                    description: 'External application link/URL if present, else empty string.',
                  },
                  external_instructions: {
                    type: Type.STRING,
                    description: 'Any special application instructions (e.g. subject line, walk-in venue/dates).',
                  },
                  deadline: {
                    type: Type.STRING,
                    description: 'Application closing date in YYYY-MM-DD format if stated, else empty string.',
                  },
                },
                required: [
                  'title',
                  'company_name',
                  'category_id',
                  'location_id',
                  'employment_type',
                  'workplace_type',
                  'description',
                  'responsibilities',
                  'requirements',
                  'experience_level',
                  'application_method',
                ],
              },
            },
          });

          const rawJson = (response.text ?? '{}').trim();
          const extracted = JSON.parse(rawJson);

          return res.json({
            success: true,
            modelUsed: modelName,
            extracted,
          });
        } catch (err: any) {
          console.warn(
            `[Job import] Model ${modelName} failed (${err?.status || err?.code || 'ERR'}), trying next fallback...`
          );
        }
      }
    }

    // If no model is available, use the server-side structured parser fallback
    try {
      const extracted = fallbackExtractJobDetails(
        rawText,
        Array.isArray(categories) ? categories : [],
        Array.isArray(locations) ? locations : []
      );
      return res.json({
        success: true,
        modelUsed: 'server-structured-extractor',
        extracted,
      });
    } catch (fallbackErr: any) {
      return res.status(500).json({
        success: false,
        error: fallbackErr?.message || 'Failed to extract job description.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Jobsmart.lk server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
