import {
  collection,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  setDoc,
  updateDoc,
  increment,
  deleteDoc,
  query,
  where,
  limit,
  writeBatch,
} from 'firebase/firestore';
import { withTimeout, restGetDocument, restRunQuery } from './firestoreRest';
import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  getAuth,
  signOut,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  User as FirebaseUser,
} from 'firebase/auth';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  Job,
  JobCategory,
  Location,
  AdminUser,
  AdRequest,
  ActivityLog,
  ContactMessage,
  AdRequestFile,
  PosterVersion,
  ReferrerPayout,
  CommunitySettings,
  CommunityCardConfig,
  CustomRole,
  AdminPermissionKey,
  EmployerPackageType,
  EmployerPackageOption,
  ReferralLink,
  ReferralClick,
  ReferralPolicySettings,
  AnalyticsEvent,
  QrCampaign,
  TrafficSourceChannel,
  BlogPost,
  CompanyContact,
  AgentCallReport,
  CallCentrePolicySettings,
  FinancialTransaction,
  WithdrawalStatus,
  CallOutcomeOption,
  MandatoryQuestion1Option,
  MandatoryQuestion2Option,
  InfrastructureProviderPreset,
  ExternalInfrastructureTerminal,
  PrimaryFirebaseEditableConfig,
  InfrastructureTerminalsSettings,
  DuplicateMatchedJobSnapshot,
  LegalDocument,
  BankAccount,
  JobPayment,
  JobAssignmentHistoryItem,
  DatabaseConnectionStatus,
} from '../types';
import { SRI_LANKA_DISTRICTS, INITIAL_CATEGORIES } from '../data/sriLankanData';
import {
  db,
  auth,
  googleProvider,
  firebaseConfig,
  OperationType,
  handleFirestoreError,
} from './firebase';
import {
  detectMaliciousInjection,
  sanitizeInput,
  checkClientRateLimit,
  checkLoginLockout,
  recordFailedLoginAttempt,
  clearLoginAttempts,
  stripSensitiveUserFields,
  hasLegacyCredentials,
  LockoutStatus,
} from './security';
import { sanitizeBlogHtml, extractPlainTextFromHtml, isLikelyHtmlContent } from './sanitizeHtml';

export const STORAGE_KEYS = {
  JOBS: 'jobsmart_jobs',
  CATEGORIES: 'jobsmart_categories',
  LOCATIONS: 'jobsmart_locations',
  REQUESTS: 'jobsmart_requests',
  SETTINGS: 'jobsmart_settings',
  ADMIN_USER: 'jobsmart_admin_user',
  REFERRER_USER: 'jobsmart_referrer_user',
  AUTH_TOKEN: 'jobsmart_auth_token',
  MESSAGES: 'jobsmart_messages',
  ADMIN_USERS: 'jobsmart_admin_users',
  ACTIVITY_LOGS: 'jobsmart_activity_logs',
  FIRESTORE_SEEDED: 'jobsmart_firestore_seeded_v2',
  MY_SUBMITTED_REFS: 'jobsmart_my_submitted_refs',
  VISITOR_HASH: 'jobsmart_visitor_hash',
  ACTIVE_REFERRAL: 'jobsmart_active_referral',
  SESSION_SOURCE: 'jobsmart_session_source',
  VIEWED_JOBS: 'jobsmart_viewed_jobs',
  APPLIED_JOBS: 'jobsmart_applied_jobs',
  SEARCHED_TERMS: 'jobsmart_searched_terms',
  CALL_AGENT_USER: 'jobsmart_call_agent_user',
};

export const REFERRAL_REWARD_LKR = 500;

export const DEFAULT_CALL_CENTRE_POLICY: CallCentrePolicySettings = {
  id: 'call_centre_policy',
  required_conversions: 30,
  required_service_days: 30,
  min_withdrawal_lkr: 500,
  referrer_paid_ad_commission_lkr: 500,
  updated_at: '2026-11-11T00:00:00.000Z',
  updated_by: null,
};

export const DEFAULT_REFERRAL_POLICY: ReferralPolicySettings = {
  id: 'referral_policy',
  earnings_enabled: true,
  commission_rate_lkr: 500,
  qualifying_event: 'job_approved',
  updated_at: '2026-11-04T00:00:00.000Z',
  updated_by: null,
};

export function generateUniqueReferralCode(prefix = 'REF'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'REF';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let randomPart = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(6);
    crypto.getRandomValues(arr);
    for (let i = 0; i < 6; i++) {
      randomPart += chars[arr[i] % chars.length];
    }
  } else {
    for (let i = 0; i < 6; i++) {
      randomPart += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return `${cleanPrefix}${randomPart}`;
}

export function getOrCreateVisitorHash(): string {
  try {
    const existing = localStorage.getItem(STORAGE_KEYS.VISITOR_HASH);
    if (existing && existing.length >= 8) return existing;
    const generated =
      'vh_' +
      Date.now().toString(36) +
      '_' +
      Math.random().toString(36).slice(2, 10) +
      Math.random().toString(36).slice(2, 6);
    localStorage.setItem(STORAGE_KEYS.VISITOR_HASH, generated);
    return generated;
  } catch {
    return 'vh_anon_' + Math.random().toString(36).slice(2, 12);
  }
}
export const OFFICIAL_WHATSAPP_PAYMENT_NUMBER = '94720312630';
export const OFFICIAL_WHATSAPP_DISPLAY = '072 031 2630';

export const EMPLOYER_PACKAGES: EmployerPackageOption[] = [
  {
    id: 'free_web',
    name: 'Website Publish (Free Listing)',
    shortLabel: 'Free Website',
    priceLkr: 0,
    priceDisplay: 'FREE',
    badge: 'Standard Website Listing',
    description:
      'Publish your job vacancy on the Jobsmart.lk website directory at zero cost after admin verification.',
    features: [
      'Standard job vacancy listing on Jobsmart.lk website',
      'Searchable by district, industry category, and keywords',
      'Direct candidate applications via WhatsApp, Email, or Career URL',
      'Can be boosted to 23,000+ social media job seekers anytime',
    ],
    includesFreePoster: false,
    includesSocialShare: false,
    includesFeaturedTargetReach: false,
  },
  {
    id: 'social_1000',
    name: 'Social Media Share Package (23,000+ Job Seekers)',
    shortLabel: 'Social Media Share (Rs. 1,000)',
    priceLkr: 1000,
    priceDisplay: 'Rs. 1,000/=',
    badge: 'Most Popular',
    description:
      'Publish on Jobsmart.lk AND broadcast your vacancy across our WhatsApp Community, WhatsApp Channel, and Facebook Page to 23,000+ active job seekers.',
    features: [
      'Everything in Website Publish + Priority Admin Verification',
      'Shared to 23,000+ Job Seekers (WhatsApp Community, Channel & FB Page)',
      '+1 Free Custom Advertisement Poster Design (Worth Rs. 500)',
      'Direct candidate engagement via WhatsApp, Email, or Career Portal',
    ],
    includesFreePoster: true,
    includesSocialShare: true,
    includesFeaturedTargetReach: false,
  },
  {
    id: 'featured_2400',
    name: 'Featured + Targeted Audience Reach Package',
    shortLabel: 'Featured Target Reach (Rs. 2,400)',
    priceLkr: 2400,
    priceDisplay: 'Rs. 2,400/=',
    badge: 'Maximum Target Reach',
    description:
      'Full recruitment boost with Homepage Featured placement, 23,000+ social media broadcast, and targeted candidate audience reach.',
    features: [
      'Featured Priority Badge on Homepage & Top of Category Search',
      'Targeted Audience Reach Recruitment Campaign for your industry',
      'Shared across WhatsApp Community, WhatsApp Channel & Facebook (23,000+)',
      '+1 Free Custom High-Converting Poster Design (Worth Rs. 500)',
    ],
    includesFreePoster: true,
    includesSocialShare: true,
    includesFeaturedTargetReach: true,
  },
];

export function getEmployerPackage(packageType?: string | null): EmployerPackageOption {
  return (
    EMPLOYER_PACKAGES.find((p) => p.id === packageType) ||
    EMPLOYER_PACKAGES[1] // Default to social_1000
  );
}

export function getWhatsAppBankRequestUrl(req: {
  reference_no?: string | null;
  job_title?: string | null;
  employer_name?: string | null;
  package_type?: string | null;
  package_name?: string | null;
  package_price_lkr?: number | null;
}): string {
  const pkg = getEmployerPackage(req.package_type);
  const pkgLabel =
    req.package_name ||
    `${pkg.name} (${pkg.priceLkr > 0 ? `Rs. ${pkg.priceLkr.toLocaleString()}/=` : 'Free'})`;
  const priceText =
    req.package_price_lkr !== undefined && req.package_price_lkr !== null
      ? `Rs. ${Number(req.package_price_lkr).toLocaleString()}/=`
      : pkg.priceDisplay;

  const messageLines = [
    'Hello Jobsmart.lk Team, I need to advertise my submitted job vacancy and request bank payment details.',
    '',
    `Job Reference: ${req.reference_no || 'Pending'}`,
    `Job Title: ${req.job_title || 'Vacancy'}`,
    `Employer / Company: ${req.employer_name || 'Employer'}`,
    `Selected Package: ${pkgLabel} - ${priceText}`,
    '',
    'Please send me the bank transfer payment details. Thank you!',
  ];

  return `https://wa.me/${OFFICIAL_WHATSAPP_PAYMENT_NUMBER}?text=${encodeURIComponent(
    messageLines.join('\n')
  )}`;
}

function saveSubmittedRefToLocal(refNo: string, phone?: string, email?: string, requestId?: string) {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MY_SUBMITTED_REFS);
    const parsed: Array<{ ref: string; id?: string; phone?: string; email?: string; at: string }> = raw
      ? JSON.parse(raw)
      : [];
    const filtered = parsed.filter((item) => item.ref !== refNo);
    filtered.unshift({
      ref: refNo,
      id: requestId || undefined,
      phone: phone?.trim() || undefined,
      email: email?.trim() || undefined,
      at: new Date().toISOString(),
    });
    localStorage.setItem(STORAGE_KEYS.MY_SUBMITTED_REFS, JSON.stringify(filtered.slice(0, 30)));
  } catch {
    // Ignore storage quota errors
  }
}

export function getSavedEmployerRefs(): Array<{ ref: string; id?: string; phone?: string; email?: string; at: string }> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MY_SUBMITTED_REFS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function generateSecureJobReference(): string {
  // Generates an unguessable 8-digit random mixed number prefixed with JS (no symbols, no spaces, e.g. JS48291057)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(2);
    crypto.getRandomValues(buf);
    const mixed = ((buf[0] ^ (buf[1] << 7)) >>> 0) % 90000000;
    const eightDigits = 10000000 + mixed;
    return `JS${eightDigits}`;
  }
  const fallbackEight = Math.floor(10000000 + Math.random() * 90000000);
  return `JS${fallbackEight}`;
}

export function normalizeJobReference(rawRef: string): string {
  return (rawRef || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

export async function fileToViewableDataUrl(file: File): Promise<string | null> {
  if (!file || typeof window === 'undefined') return null;

  // Compress and resize images via canvas so they stay crisp and well under Firestore's 1MB document limit
  if (file.type.startsWith('image/') && file.type !== 'image/svg+xml') {
    try {
      const rawDataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });

      const compressPass = (maxDim: number, quality: number) =>
        new Promise<string>((resolve) => {
          const img = new Image();
          img.onload = () => {
            let width = img.width || 900;
            let height = img.height || 900;
            if (width > maxDim || height > maxDim) {
              if (width > height) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
              } else {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(rawDataUrl);
              return;
            }
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', quality));
          };
          img.onerror = () => resolve(rawDataUrl);
          img.src = rawDataUrl;
        });

      let compressed = await compressPass(1300, 0.82);
      if (compressed.length > 380000) {
        compressed = await compressPass(1000, 0.72);
      }
      if (compressed.length > 380000) {
        compressed = await compressPass(800, 0.65);
      }
      return compressed;
    } catch {
      return null;
    }
  }

  // For SVGs or PDFs (<= 700 KB), store direct Data URL
  if (file.size <= 700 * 1024) {
    try {
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
    } catch {
      return null;
    }
  }

  return null;
}

function isRealUploadedDataUrl(url?: string | null): url is string {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  // Filter out any legacy auto-generated SVG preview
  if (
    trimmed.startsWith('data:image/svg+xml') &&
    trimmed.includes('Published%20via%20Jobsmart.lk')
  ) {
    return false;
  }
  return (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('blob:')
  );
}

export interface VisualPosterItem {
  id: string;
  label: string;
  filename: string;
  url: string;
  type: 'poster' | 'logo' | 'completed_poster' | 'supporting';
  createdAt?: string;
}

export function getRequestVisualPosters(req: AdRequest): VisualPosterItem[] {
  const items: VisualPosterItem[] = [];
  const seenUrls = new Set<string>();

  // 1. Real employer-uploaded files (poster first, then logo & supporting files)
  if (Array.isArray(req.files)) {
    const orderedFiles = [...req.files].sort((a, b) => {
      if (a.file_type === 'poster' && b.file_type !== 'poster') return -1;
      if (a.file_type !== 'poster' && b.file_type === 'poster') return 1;
      return 0;
    });

    orderedFiles.forEach((f) => {
      const candidateUrl =
        (isRealUploadedDataUrl(f.file_url) ? f.file_url : null) ||
        (f.file_type === 'poster' && isRealUploadedDataUrl(req.poster_url)
          ? req.poster_url
          : null);

      if (!candidateUrl) return;

      const typeLabel =
        f.file_type === 'poster'
          ? 'Employer Uploaded Job Poster'
          : f.file_type === 'logo'
          ? 'Employer Uploaded Company Logo'
          : 'Employer Supporting Document';

      seenUrls.add(candidateUrl);
      items.push({
        id: f.id,
        label: typeLabel,
        filename: f.original_filename || 'uploaded-poster.jpg',
        url: candidateUrl,
        type: f.file_type,
        createdAt: f.created_at,
      });
    });
  }

  // 2. Direct poster_url on request if not already represented in files
  if (isRealUploadedDataUrl(req.poster_url) && !seenUrls.has(req.poster_url)) {
    seenUrls.add(req.poster_url);
    items.push({
      id: `poster_${req.id}`,
      label: 'Employer Uploaded Job Poster',
      filename: `${req.reference_no}-poster.jpg`,
      url: req.poster_url,
      type: 'poster',
      createdAt: req.created_at,
    });
  }

  // 3. Completed poster versions uploaded by Admin design team (only real uploaded files)
  if (Array.isArray(req.poster_versions)) {
    req.poster_versions.forEach((v) => {
      if (!isRealUploadedDataUrl(v.file_url)) return;
      items.push({
        id: v.id,
        label: `Admin Completed Poster v${v.version_number}`,
        filename: v.file_path || `poster-v${v.version_number}.jpg`,
        url: v.file_url,
        type: 'completed_poster',
        createdAt: v.created_at,
      });
    });
  }

  return items;
}

export const ALL_ADMIN_PERMISSIONS: Array<{
  key: AdminPermissionKey;
  label: string;
  description: string;
}> = [
  { key: 'dashboard', label: 'Dashboard Overview', description: 'View portal metrics and summary cards' },
  { key: 'jobs', label: 'Job Vacancies (Full Access)', description: 'Full access to create, edit, publish, verify, and delete job vacancies' },
  { key: 'jobs.create', label: 'Jobs: Create & Import', description: 'Add new vacancies or run bulk job imports' },
  { key: 'jobs.edit', label: 'Jobs: Edit Details', description: 'Edit job details, assign referrers, or duplicate vacancies' },
  { key: 'jobs.publish', label: 'Jobs: Publish & Archive', description: 'Approve, publish, expire, archive, or republish vacancies' },
  { key: 'jobs.verify', label: 'Jobs: Verify & Feature', description: 'Mark vacancies as Verified or Featured on the public site' },
  { key: 'jobs.delete', label: 'Jobs: Delete Permanently', description: 'Permanently delete vacancy records from Firestore' },
  { key: 'blog', label: 'Blog & Career Articles', description: 'Create, edit, and publish SEO blog posts with rich HTML & cover images' },
  { key: 'analytics', label: 'Web Analytics & QR Tracking', description: 'View unique visits, traffic sources, search terms, job CTR, and generate QR codes (Default: Super Admin only)' },
  { key: 'call_centre', label: 'Call Centre Hub (/staff001)', description: 'Manage Call Centre Agents, company contacts, auto-distribution, call reports, and 30-conversion eligibility' },
  { key: 'finance_withdrawals', label: 'Finance, Paid Ads & Withdrawals', description: 'Confirm Paid Advertisements, verify employer payment receipts, credit Rs. 500 commissions, manage bank accounts, and process withdrawals' },
  { key: 'referrers', label: 'Referrer CRM & Approvals', description: 'Approve referrer jobs and manage Paid Advertisement commissions' },
  { key: 'categories', label: 'Categories & Industries', description: 'Add, rename, or remove job categories' },
  { key: 'requests', label: 'Advertisement Requests', description: 'Manage employer ad requests and custom posters' },
  { key: 'messages', label: 'Contact Messages', description: 'Read and update public contact inquiries' },
  { key: 'community', label: 'Community & Social Settings', description: 'Manage 23,000+ community counter and social cards' },
  { key: 'users', label: 'Admin Accounts & Roles', description: 'Create user accounts, custom roles, and permissions' },
  { key: 'activity', label: 'Audit Activity Logs', description: 'Inspect security and operational audit logs' },
];

export const DEFAULT_CUSTOM_ROLES: CustomRole[] = [
  {
    id: 'role_super_admin',
    name: 'Super Admin',
    slug: 'super_admin',
    portal: 'admin',
    description: 'Full unrestricted access to all admin modules, Call Centre Hub, Finance & Withdrawals, web analytics, QR generator, categories, social settings, roles, and user accounts.',
    permissions: [
      'dashboard',
      'jobs',
      'jobs.create',
      'jobs.edit',
      'jobs.publish',
      'jobs.verify',
      'jobs.delete',
      'blog',
      'analytics',
      'call_centre',
      'finance_withdrawals',
      'referrers',
      'categories',
      'requests',
      'messages',
      'community',
      'users',
      'activity',
    ],
    is_system: true,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'role_admin',
    name: 'Admin',
    slug: 'admin',
    portal: 'admin',
    description: 'Operations administrator with access to jobs, blog articles, Call Centre Hub, Finance & Withdrawals, referrer approvals, ad requests, messages, community settings, and audit logs.',
    permissions: ['dashboard', 'jobs', 'blog', 'call_centre', 'finance_withdrawals', 'referrers', 'requests', 'messages', 'community', 'activity'],
    is_system: true,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'role_referrer',
    name: 'Referrer',
    slug: 'referrer',
    portal: 'referrer',
    description: 'Partner job referrer with access to the Referrer CRM (/referrer) earning Rs. 500 LKR per confirmed Paid Advertisement.',
    permissions: [],
    is_system: true,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  },
];

export const DEFAULT_COMMUNITY_SETTINGS: CommunitySettings = {
  id: 'default',
  enabled: true,
  animate_enabled: true,
  headline: 'Reach 23,000+ Active Job Seekers Across Sri Lanka!',
  description:
    'All over our social media platforms, 23,000+ active job seekers in Sri Lanka are following us and waiting for good job placements. Are you ready to publish your first job offer with us?',
  marketing_highlight:
    'Rs. 1,000/= All-Inclusive Package · Free Custom Job Poster Design (Worth Rs. 500) · Instant Multi-Channel Broadcast Across All 25 Districts',
  total_count: 23000,
  total_suffix: '+',
  total_label: 'Active Job Seekers',
  cta_text: 'Publish Your First Job Vacancy',
  cta_url: '/advertise',
  cards: [
    {
      id: 'whatsapp_community',
      platform: 'whatsapp_community',
      title: 'WhatsApp Community',
      audience_count: '2,000+ Job Seekers',
      button_text: 'Join Community',
      url: 'https://chat.whatsapp.com/FTFEk1nbvx8KHpWCGr1FwJ',
      enabled: true,
    },
    {
      id: 'whatsapp_channel',
      platform: 'whatsapp_channel',
      title: 'WhatsApp Channel',
      audience_count: '3,500+ Job Seekers',
      button_text: 'Follow Channel',
      url: 'https://whatsapp.com/channel/0029Vb7EsRSGOj9iMzGnKM3s',
      enabled: true,
    },
    {
      id: 'facebook_page',
      platform: 'facebook_page',
      title: 'Facebook Page',
      audience_count: '17,300 Job Seekers',
      button_text: 'Follow Our Page',
      url: 'https://www.facebook.com/share/1E12rGaJJy/',
      enabled: true,
    },
  ],
  updated_at: '2026-11-02T00:00:00.000Z',
};

const INITIAL_SAMPLE_JOBS: Job[] = [];
const INITIAL_SAMPLE_REQUESTS: AdRequest[] = [];

let cachedCategories: JobCategory[] = [...INITIAL_CATEGORIES];

export function getEffectivePermissions(user: AdminUser, roles: CustomRole[] = DEFAULT_CUSTOM_ROLES): AdminPermissionKey[] {
  if (user.role === 'super_admin') {
    return ALL_ADMIN_PERMISSIONS.map((p) => p.key);
  }
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    return user.permissions;
  }
  const matchedRole = roles.find((r) => r.slug === user.role || r.id === user.role);
  if (matchedRole && Array.isArray(matchedRole.permissions)) {
    return matchedRole.permissions;
  }
  if (user.role === 'admin') {
    return ['dashboard', 'jobs', 'blog', 'call_centre', 'finance_withdrawals', 'referrers', 'requests', 'messages', 'community', 'activity'];
  }
  return ['dashboard'];
}

export function hasJobPermission(
  user: AdminUser | null,
  action: 'any' | 'create' | 'edit' | 'publish' | 'verify' | 'delete' = 'any',
  roles: CustomRole[] = DEFAULT_CUSTOM_ROLES
): boolean {
  if (!user) return false;
  if (user.role === 'super_admin') return true;
  const perms = getEffectivePermissions(user, roles);
  if (perms.includes('jobs')) return true;
  if (action === 'any') {
    return (
      perms.includes('jobs.create') ||
      perms.includes('jobs.edit') ||
      perms.includes('jobs.publish') ||
      perms.includes('jobs.verify') ||
      perms.includes('jobs.delete')
    );
  }
  return perms.includes(`jobs.${action}` as AdminPermissionKey);
}

export function isAdminPortalUser(user: AdminUser, roles: CustomRole[] = DEFAULT_CUSTOM_ROLES): boolean {
  if (user.role === 'call_agent' || user.portal_access === 'staff001') return false;
  if (user.role === 'referrer' || user.portal_access === 'referrer') return false;
  if (user.role === 'super_admin' || user.role === 'admin') return true;
  if (user.portal_access === 'admin') return true;
  const matchedRole = roles.find((r) => r.slug === user.role || r.id === user.role);
  if (matchedRole) return matchedRole.portal === 'admin';
  return true;
}

const VALIDATED_SL_WHATSAPP_REGEX = /^947\d{8}$/;

export function normalizeSriLankanWhatsApp(raw?: string | null): {
  valid: boolean;
  e164: string | null;
  error?: string;
} {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) {
    return { valid: false, e164: null, error: 'WhatsApp number is required.' };
  }
  let nineDigits = digits;
  if (digits.startsWith('94')) {
    nineDigits = digits.slice(2);
  } else if (digits.startsWith('0')) {
    nineDigits = digits.slice(1);
  }
  const normalized = `94${nineDigits}`;
  if (!VALIDATED_SL_WHATSAPP_REGEX.test(normalized)) {
    return {
      valid: false,
      e164: null,
      error: 'Enter a valid 9-digit Sri Lankan mobile number after +94 starting with 7 (e.g. +94 77 123 4567).',
    };
  }
  return { valid: true, e164: `+${normalized}` };
}

async function addActivityLog(
  username: string,
  action: string,
  entityType: string,
  details?: string,
  entityId?: string | null
) {
  if (!auth.currentUser) return;
  const logEntry: ActivityLog = {
    id: 'act_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    user_id: auth.currentUser?.uid || null,
    username: (username || auth.currentUser?.email || 'system').slice(0, 120),
    action: action.slice(0, 250),
    entity_type: entityType.slice(0, 64),
    entity_id: entityId || null,
    details: details ? details.slice(0, 2000) : null,
    ip_address: '127.0.0.1',
    created_at: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'activity_logs', logEntry.id), logEntry);
  } catch {
    // Ignore non-fatal log error
  }
}

function enrichJob(j: any, categories: JobCategory[], locations: Location[]): Job {
  const cat = categories.find((c) => c.id === j.category_id || c.slug === j.category_slug);
  const isOnlineNoDistrict =
    j.location_id === 'online' ||
    j.location_slug === 'online' ||
    (j.workplace_type === 'Remote' && (!j.location_id || j.location_id === 'online' || j.location_id === 'all'));
  const loc = isOnlineNoDistrict
    ? null
    : locations.find((l) => l.id === j.location_id || l.slug === j.location_slug);
  const refId = j.referred_by_id || j.referrer_id || null;
  const refName = j.referred_by_name || j.referrer_name || null;

  const rawAdditional: string[] = Array.isArray(j.additional_districts)
    ? j.additional_districts.filter(Boolean)
    : [];
  const resolvedAdditionalIds: string[] = [];
  const resolvedAdditionalNames: string[] = [];
  rawAdditional.forEach((dIdOrName) => {
    const matched = locations.find(
      (l) =>
        l.id === dIdOrName ||
        l.slug === dIdOrName ||
        l.name.toLowerCase() === String(dIdOrName).toLowerCase()
    );
    if (matched && (!loc || matched.id !== loc.id) && !resolvedAdditionalIds.includes(matched.id)) {
      resolvedAdditionalIds.push(matched.id);
      resolvedAdditionalNames.push(matched.name);
    }
  });

  const isAllIsland = Boolean(j.is_all_island) || resolvedAdditionalIds.length >= 24;

  return {
    ...j,
    category_name: cat?.name || j.category_name || 'General',
    category_slug: cat?.slug || j.category_slug || 'general',
    location_id: isOnlineNoDistrict ? 'online' : loc?.id || j.location_id || 'loc_01',
    location_name: isOnlineNoDistrict
      ? 'Online / All Districts'
      : isAllIsland && !loc
      ? 'All Island (25 Districts)'
      : loc?.name || j.location_name || 'Colombo',
    location_slug: isOnlineNoDistrict ? 'online' : loc?.slug || j.location_slug || 'colombo',
    location_province: isOnlineNoDistrict
      ? 'Online / Remote'
      : loc?.province || j.location_province || 'Western Province',
    city: j.city ? String(j.city).trim() : null,
    additional_districts: resolvedAdditionalIds,
    additional_district_names: resolvedAdditionalNames,
    is_all_island: isAllIsland,
    referred_by_id: refId,
    referrer_id: refId,
    referred_by_name: refName,
    referrer_name: refName,
  };
}

// ====================================================
// NORMALIZED & SIMILARITY-BASED DUPLICATE JOB ENGINE
// ====================================================
const COMPANY_STOP_WORDS = new Set([
  'pvt',
  'ltd',
  'limited',
  'plc',
  'private',
  'company',
  'co',
  'group',
  'holdings',
  'holding',
  'sri',
  'lanka',
  'lankan',
  'corporation',
  'corp',
  'inc',
  'enterprises',
  'enterprise',
  'international',
  'the',
]);

const TITLE_STOP_WORDS = new Set([
  'urgent',
  'vacancy',
  'vacancies',
  'wanted',
  'hiring',
  'immediate',
  'needed',
  'required',
  'job',
  'jobs',
  'opportunity',
  'opening',
  'for',
  'in',
  'at',
  'the',
  'a',
  'an',
  'and',
]);

export function normalizeCompanyForMatch(raw?: string | null): string {
  if (!raw) return '';
  return String(raw)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !COMPANY_STOP_WORDS.has(w))
    .join(' ')
    .trim();
}

export function normalizeTitleForMatch(raw?: string | null): string {
  if (!raw) return '';
  return String(raw)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !TITLE_STOP_WORDS.has(w))
    .join(' ')
    .trim();
}

export function normalizeDescriptionForMatch(raw?: string | null): string {
  if (!raw) return '';
  return String(raw)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizePhoneForMatch(raw?: string | null): string {
  if (!raw) return '';
  const digits = String(raw).replace(/\D/g, '');
  if (!digits || digits.length < 7) return '';
  const tail9 = digits.length >= 9 ? digits.slice(-9) : digits;
  // Ignore portal default placeholder WhatsApp number for duplicate contact matching
  if (tail9 === '720312630') return '';
  return tail9;
}

export function normalizeEmailForMatch(raw?: string | null): string {
  if (!raw) return '';
  return String(raw).toLowerCase().trim();
}

export function normalizeUrlForMatch(raw?: string | null): string {
  if (!raw) return '';
  return String(raw)
    .toLowerCase()
    .trim()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/+$/, '');
}

export function computeStringSimilarity(aRaw: string, bRaw: string): number {
  const a = aRaw.trim();
  const b = bRaw.trim();
  if (!a || !b) return 0;
  if (a === b) return 1;

  // Substring containment boost for meaningful strings
  let containmentScore = 0;
  if (a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a))) {
    const minLen = Math.min(a.length, b.length);
    const maxLen = Math.max(a.length, b.length);
    containmentScore = Math.min(0.95, 0.72 + (minLen / maxLen) * 0.25);
  }

  // Word-token Jaccard similarity
  const tokensA = new Set(a.split(/\s+/).filter((t) => t.length >= 2));
  const tokensB = new Set(b.split(/\s+/).filter((t) => t.length >= 2));
  let tokenJaccard = 0;
  if (tokensA.size > 0 && tokensB.size > 0) {
    let intersection = 0;
    tokensA.forEach((t) => {
      if (tokensB.has(t)) intersection++;
    });
    const union = tokensA.size + tokensB.size - intersection;
    tokenJaccard = union > 0 ? intersection / union : 0;
  }

  // Character bigram Dice similarity
  const cleanA = a.replace(/\s+/g, '');
  const cleanB = b.replace(/\s+/g, '');
  let diceScore = 0;
  if (cleanA.length >= 2 && cleanB.length >= 2) {
    const bigramsA = new Map<string, number>();
    for (let i = 0; i < cleanA.length - 1; i++) {
      const bg = cleanA.slice(i, i + 2);
      bigramsA.set(bg, (bigramsA.get(bg) || 0) + 1);
    }
    let matches = 0;
    for (let i = 0; i < cleanB.length - 1; i++) {
      const bg = cleanB.slice(i, i + 2);
      const count = bigramsA.get(bg) || 0;
      if (count > 0) {
        bigramsA.set(bg, count - 1);
        matches++;
      }
    }
    diceScore = (2 * matches) / (cleanA.length - 1 + (cleanB.length - 1));
  }

  const blended = tokenJaccard * 0.55 + diceScore * 0.45;
  return Math.max(containmentScore, blended);
}

export interface DuplicateCandidateInput {
  title: string;
  company_name: string;
  location_id?: string | null;
  location_name?: string | null;
  city?: string | null;
  additional_districts?: string[];
  workplace_type?: string | null;
  description?: string | null;
  responsibilities?: string | null;
  requirements?: string | null;
  whatsapp_number?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  career_url?: string | null;
}

export interface DuplicateDetectionResult {
  isDuplicate: boolean;
  score: number;
  reasons: string[];
  matchedSnapshot: DuplicateMatchedJobSnapshot | null;
}

const DUPLICATE_POOL_TTL_MS = 60_000;
let duplicatePoolCache: { jobsDocs: any[]; reqsDocs: any[]; fetchedAt: number } | null = null;

async function detectLikelyDuplicateSubmission(
  candidate: DuplicateCandidateInput,
  excludeJobId?: string | null,
  excludeRequestId?: string | null
): Promise<DuplicateDetectionResult> {
  const emptyResult: DuplicateDetectionResult = {
    isDuplicate: false,
    score: 0,
    reasons: [],
    matchedSnapshot: null,
  };

  try {
    const nowMs = Date.now();
    const adminSession = Boolean(auth.currentUser && localStorage.getItem(STORAGE_KEYS.ADMIN_USER));
    let jobsDocs: any[];
    let reqsDocs: any[];
    if (duplicatePoolCache && nowMs - duplicatePoolCache.fetchedAt < DUPLICATE_POOL_TTL_MS) {
      jobsDocs = duplicatePoolCache.jobsDocs;
      reqsDocs = duplicatePoolCache.reqsDocs;
    } else {
      const [jobsRows, reqsRows] = await Promise.all([
        fetchCollectionWithFallback('jobs', {
          limit: 1000,
          timeoutMs: 15000,
          filters: adminSession ? [] : [['status', 'published']],
          selectFields: [
            'id',
            'title',
            'company_name',
            'description',
            'responsibilities',
            'requirements',
            'location_id',
            'location_name',
            'additional_districts',
            'workplace_type',
            'whatsapp_number',
            'contact_phone',
            'contact_email',
            'career_url',
            'status',
            'deadline',
            'created_at',
            'duplicate_review_status',
          ],
        }),
        adminSession
          ? fetchCollectionWithFallback('ad_requests', { limit: 1000, timeoutMs: 15000 })
          : Promise.resolve([]),
      ]);
      jobsDocs = jobsRows.map((d) => ({ id: d.id, data: () => d.data }));
      reqsDocs = reqsRows.map((d) => ({ id: d.id, data: () => d.data }));
      duplicatePoolCache = { jobsDocs, reqsDocs, fetchedAt: nowMs };
    }
    const jobsSnap = { docs: jobsDocs };
    const reqsSnap = { docs: reqsDocs };

    const candCompany = normalizeCompanyForMatch(candidate.company_name);
    const candTitle = normalizeTitleForMatch(candidate.title);
    const candDesc = normalizeDescriptionForMatch(
      `${candidate.description || ''} ${candidate.responsibilities || ''} ${candidate.requirements || ''}`
    );
    const candPhone =
      normalizePhoneForMatch(candidate.whatsapp_number) ||
      normalizePhoneForMatch(candidate.contact_phone);
    const candEmail = normalizeEmailForMatch(candidate.contact_email);
    const candUrl = normalizeUrlForMatch(candidate.career_url);

    const candLocs = new Set<string>();
    if (candidate.workplace_type === 'Remote' || candidate.location_id === 'online') {
      candLocs.add('online');
    }
    if (candidate.location_id) {
      candLocs.add(String(candidate.location_id).toLowerCase());
      const dist = SRI_LANKA_DISTRICTS.find(
        (d) =>
          d.id.toLowerCase() === String(candidate.location_id).toLowerCase() ||
          d.slug.toLowerCase() === String(candidate.location_id).toLowerCase() ||
          d.name.toLowerCase() === String(candidate.location_id).toLowerCase()
      );
      if (dist) {
        candLocs.add(dist.id.toLowerCase());
        candLocs.add(dist.name.toLowerCase());
      }
    }
    if (candidate.location_name) {
      candLocs.add(String(candidate.location_name).toLowerCase().trim());
    }
    if (Array.isArray(candidate.additional_districts)) {
      candidate.additional_districts.forEach((dId) => {
        if (!dId) return;
        candLocs.add(String(dId).toLowerCase());
        const dist = SRI_LANKA_DISTRICTS.find(
          (d) => d.id === dId || d.slug === dId || d.name.toLowerCase() === String(dId).toLowerCase()
        );
        if (dist) {
          candLocs.add(dist.id.toLowerCase());
          candLocs.add(dist.name.toLowerCase());
        }
      });
    }
    const candCity = candidate.city ? String(candidate.city).toLowerCase().trim() : '';

    // Collect existing Pending and Published jobs (sorted oldest first so the 1st uploader is always prioritized as the original)
    const activeJobs = jobsSnap.docs
      .map((d) => ({ ...d.data(), id: d.id } as Job))
      .filter(
        (j) =>
          j.id !== excludeJobId &&
          (j.status === 'published' || j.status === 'pending_approval') &&
          j.duplicate_review_status !== 'confirmed_duplicate'
      )
      .sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));

    // Also include active Pending/Approved AdRequests that haven't been converted to a Job yet
    const convertedJobIds = new Set(activeJobs.map((j) => j.id));
    const activeRequests = reqsSnap.docs
      .map((d) => ({ ...d.data(), id: d.id } as AdRequest))
      .filter(
        (r) =>
          r.id !== excludeRequestId &&
          (!r.published_job_id || !convertedJobIds.has(r.published_job_id)) &&
          (r.status === 'pending_review' ||
            r.status === 'awaiting_payment' ||
            r.status === 'approved' ||
            r.status === 'in_progress' ||
            r.status === 'ready_to_publish') &&
          r.duplicate_review_status !== 'confirmed_duplicate'
      )
      .sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));

    typeExistingItem: {
      // Evaluate against all existing Pending and Published records
    }

    const existingPool: Array<{
      id: string;
      entity_type: 'job' | 'ad_request';
      reference_code: string | null;
      title: string;
      company_name: string;
      location_id?: string | null;
      location_name?: string | null;
      city?: string | null;
      additional_districts?: string[];
      workplace_type?: string | null;
      description: string;
      status: string;
      referrer_id?: string | null;
      referrer_name?: string | null;
      whatsapp_number?: string | null;
      contact_email?: string | null;
      career_url?: string | null;
      created_at: string;
    }> = [
      ...activeJobs.map((j) => ({
        id: j.id,
        entity_type: 'job' as const,
        reference_code: j.job_code || j.id,
        title: j.title || '',
        company_name: j.company_name || '',
        location_id: j.location_id || null,
        location_name: j.location_name || null,
        city: j.city || null,
        additional_districts: j.additional_districts || [],
        workplace_type: j.workplace_type || null,
        description: `${j.description || ''} ${j.responsibilities || ''} ${j.requirements || ''}`,
        status: j.status,
        referrer_id: j.referred_by_id || j.referrer_id || null,
        referrer_name: j.referred_by_name || j.referrer_name || null,
        whatsapp_number: j.whatsapp_number || j.contact_phone || null,
        contact_email: j.contact_email || null,
        career_url: j.career_url || null,
        created_at: j.created_at || new Date().toISOString(),
      })),
      ...activeRequests.map((r) => ({
        id: r.id,
        entity_type: 'ad_request' as const,
        reference_code: r.reference_no || r.id,
        title: r.job_title || '',
        company_name: r.employer_name || r.company_name || '',
        location_id: r.location || null,
        location_name: r.location || null,
        city: r.city || null,
        additional_districts: r.additional_districts || [],
        workplace_type: r.workplace_type || null,
        description: `${r.job_description || ''} ${r.responsibilities || ''} ${r.requirements || ''}`,
        status: r.status,
        referrer_id: r.referrer_id || null,
        referrer_name: r.referrer_name || null,
        whatsapp_number: r.poster_whatsapp || r.phone || r.whatsapp || null,
        contact_email: r.poster_email || r.email || null,
        career_url: r.application_url || null,
        created_at: r.created_at || new Date().toISOString(),
      })),
    ];

    let bestMatch: DuplicateDetectionResult = emptyResult;

    for (const item of existingPool) {
      const exCompany = normalizeCompanyForMatch(item.company_name);
      const exTitle = normalizeTitleForMatch(item.title);
      const exDesc = normalizeDescriptionForMatch(item.description);
      const exPhone = normalizePhoneForMatch(item.whatsapp_number);
      const exEmail = normalizeEmailForMatch(item.contact_email);
      const exUrl = normalizeUrlForMatch(item.career_url);

      const companySim = computeStringSimilarity(candCompany, exCompany);
      const titleSim = computeStringSimilarity(candTitle, exTitle);
      const descSim = computeStringSimilarity(candDesc, exDesc);

      // Location comparison
      const exLocs = new Set<string>();
      if (item.workplace_type === 'Remote' || item.location_id === 'online') {
        exLocs.add('online');
      }
      if (item.location_id) {
        exLocs.add(String(item.location_id).toLowerCase());
        const dist = SRI_LANKA_DISTRICTS.find(
          (d) =>
            d.id.toLowerCase() === String(item.location_id).toLowerCase() ||
            d.slug.toLowerCase() === String(item.location_id).toLowerCase() ||
            d.name.toLowerCase() === String(item.location_id).toLowerCase()
        );
        if (dist) {
          exLocs.add(dist.id.toLowerCase());
          exLocs.add(dist.name.toLowerCase());
        }
      }
      if (item.location_name) {
        exLocs.add(String(item.location_name).toLowerCase().trim());
      }
      if (Array.isArray(item.additional_districts)) {
        item.additional_districts.forEach((dId) => {
          if (!dId) return;
          exLocs.add(String(dId).toLowerCase());
          const dist = SRI_LANKA_DISTRICTS.find(
            (d) => d.id === dId || d.slug === dId || d.name.toLowerCase() === String(dId).toLowerCase()
          );
          if (dist) {
            exLocs.add(dist.id.toLowerCase());
            exLocs.add(dist.name.toLowerCase());
          }
        });
      }
      const exCity = item.city ? String(item.city).toLowerCase().trim() : '';

      let locationOverlap = false;
      candLocs.forEach((l) => {
        if (exLocs.has(l)) locationOverlap = true;
      });
      if (candCity && exCity && computeStringSimilarity(candCity, exCity) >= 0.8) {
        locationOverlap = true;
      }

      const samePhone = Boolean(candPhone && exPhone && candPhone === exPhone);
      const diffPhone = Boolean(candPhone && exPhone && candPhone !== exPhone);
      const sameEmail = Boolean(candEmail && exEmail && candEmail === exEmail);
      const sameUrl = Boolean(candUrl && exUrl && candUrl === exUrl);
      const sameContact = samePhone || sameEmail || sameUrl;

      // Evaluate multi-signal match rules (flags likely duplicates even when contact numbers differ)
      const ruleCompanyAndTitle = companySim >= 0.72 && titleSim >= 0.65;
      const ruleCompanyAndDesc = companySim >= 0.75 && descSim >= 0.58 && (locationOverlap || titleSim >= 0.45);
      const ruleTitleAndDescAndLoc = titleSim >= 0.75 && descSim >= 0.62 && locationOverlap;
      const ruleSameContactAndRole = sameContact && (titleSim >= 0.58 || companySim >= 0.65);

      const isLikelyMatch =
        ruleCompanyAndTitle ||
        ruleCompanyAndDesc ||
        ruleTitleAndDescAndLoc ||
        ruleSameContactAndRole;

      if (!isLikelyMatch) continue;

      // Compute weighted 0..100 confidence score
      let weighted =
        companySim * 38 +
        titleSim * 36 +
        (locationOverlap ? 10 : 0) +
        descSim * 16 +
        (sameContact ? 10 : 0);
      if (ruleCompanyAndTitle && locationOverlap) {
        weighted = Math.max(weighted, 82);
      } else if (ruleCompanyAndTitle) {
        weighted = Math.max(weighted, 75);
      }
      const score = Math.min(99, Math.max(65, Math.round(weighted)));

      const reasons: string[] = [];
      if (companySim >= 0.92) {
        reasons.push('Exact Company Match');
      } else if (companySim >= 0.7) {
        reasons.push(`Similar Company (${Math.round(companySim * 100)}%)`);
      }
      if (titleSim >= 0.92) {
        reasons.push('Exact Job Title Match');
      } else if (titleSim >= 0.62) {
        reasons.push(`Similar Job Title (${Math.round(titleSim * 100)}%)`);
      }
      if (locationOverlap) {
        reasons.push(`Matching Location (${item.location_name || 'Same District'})`);
      }
      if (descSim >= 0.55) {
        reasons.push(`Similar Description (${Math.round(descSim * 100)}%)`);
      }
      if (sameContact) {
        reasons.push('Matching Contact Details');
      } else if (diffPhone) {
        reasons.push('Different Contact Number than Original');
      }

      if (score > bestMatch.score) {
        bestMatch = {
          isDuplicate: true,
          score,
          reasons,
          matchedSnapshot: {
            id: item.id,
            entity_type: item.entity_type,
            reference_code: item.reference_code,
            title: item.title,
            company_name: item.company_name,
            location_name: item.location_name || null,
            city: item.city || null,
            description_excerpt: String(item.description || '').trim().slice(0, 260) || null,
            status: item.status,
            referrer_id: item.referrer_id || null,
            referrer_name: item.referrer_name || null,
            whatsapp_number: item.whatsapp_number || null,
            contact_email: item.contact_email || null,
            career_url: item.career_url || null,
            created_at: item.created_at,
          },
        };
      }
    }

    return bestMatch;
  } catch (err) {
    console.warn('Duplicate check skipped due to error:', err);
    return emptyResult;
  }
}

export function getTodayDateKey(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getAnalyticsDateKeys(d = new Date()): {
  dateKey: string;
  weekKey: string;
  monthKey: string;
  isoNow: string;
} {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const dateKey = `${year}-${month}-${day}`;
  const monthKey = `${year}-${month}`;

  // ISO week calculation
  const temp = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((temp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  const weekKey = `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;

  return {
    dateKey,
    weekKey,
    monthKey,
    isoNow: d.toISOString(),
  };
}

export function detectTrafficSourceChannel(): {
  channel: TrafficSourceChannel;
  referrerHost: string;
  qrCode: string | null;
  refCode: string | null;
} {
  if (typeof window === 'undefined') {
    return { channel: 'direct', referrerHost: 'direct', qrCode: null, refCode: null };
  }

  const params = new URLSearchParams(window.location.search || '');
  const qrParam = (params.get('qr') || params.get('qrcode') || '').trim().toUpperCase() || null;
  const refParam = (params.get('ref') || params.get('referral') || '').trim().toUpperCase() || null;
  const utmSource = (params.get('utm_source') || params.get('source') || '').trim().toLowerCase();
  const hasFbclid = params.has('fbclid');
  const hasGclid = params.has('gclid');

  let referrerHost = '';
  try {
    if (document.referrer) {
      const refUrl = new URL(document.referrer);
      if (refUrl.hostname && refUrl.hostname !== window.location.hostname) {
        referrerHost = refUrl.hostname.toLowerCase();
      }
    }
  } catch {
    referrerHost = '';
  }

  let channel: TrafficSourceChannel | null = null;
  const combinedSource = `${utmSource} ${referrerHost}`.toLowerCase();

  if (qrParam) {
    channel = 'qr_code';
  } else if (refParam) {
    channel = 'referral_link';
  } else if (
    combinedSource.includes('whatsapp') ||
    combinedSource.includes('wa.me') ||
    utmSource === 'wa'
  ) {
    channel = 'whatsapp';
  } else if (
    hasGclid ||
    combinedSource.includes('google.') ||
    utmSource === 'google'
  ) {
    channel = 'google';
  } else if (
    hasFbclid ||
    combinedSource.includes('facebook.') ||
    combinedSource.includes('fb.com') ||
    combinedSource.includes('fb.me') ||
    utmSource === 'fb'
  ) {
    channel = 'facebook';
  } else if (combinedSource.includes('instagram.') || utmSource === 'ig') {
    channel = 'instagram';
  } else if (combinedSource.includes('linkedin.') || combinedSource.includes('lnkd.in')) {
    channel = 'linkedin';
  } else if (combinedSource.includes('tiktok.')) {
    channel = 'tiktok';
  } else if (combinedSource.includes('youtube.') || combinedSource.includes('youtu.be')) {
    channel = 'youtube';
  } else if (
    combinedSource.includes('t.co') ||
    combinedSource.includes('twitter.') ||
    combinedSource.includes('x.com') ||
    combinedSource.includes('telegram') ||
    combinedSource.includes('t.me')
  ) {
    channel = 'social_other';
  } else if (referrerHost) {
    channel = 'other_web';
  }

  // Persist or read session-level attribution so internal navigation preserves entry source
  try {
    if (channel) {
      sessionStorage.setItem(
        STORAGE_KEYS.SESSION_SOURCE,
        JSON.stringify({
          channel,
          referrerHost: referrerHost || utmSource || channel,
          qrCode: qrParam,
          refCode: refParam,
        })
      );
      return {
        channel,
        referrerHost: referrerHost || utmSource || channel,
        qrCode: qrParam,
        refCode: refParam,
      };
    } else {
      const saved = sessionStorage.getItem(STORAGE_KEYS.SESSION_SOURCE);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          channel: parsed.channel || 'direct',
          referrerHost: parsed.referrerHost || 'direct',
          qrCode: parsed.qrCode || null,
          refCode: parsed.refCode || null,
        };
      }
    }
  } catch {
    // Ignore storage error
  }

  return {
    channel: 'direct',
    referrerHost: 'direct',
    qrCode: null,
    refCode: null,
  };
}

export function isJobDeadlineExpired(deadline?: string | null): boolean {
  if (!deadline || typeof deadline !== 'string') return false;
  const cleanDate = deadline.trim().split('T')[0];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) return false;
  return cleanDate < getTodayDateKey();
}

export function isFutureDeadlineDate(deadline?: string | null): boolean {
  if (!deadline || typeof deadline !== 'string') return false;
  const cleanDate = deadline.trim().split('T')[0];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) return false;
  return cleanDate > getTodayDateKey();
}

const PUBLIC_JOBS_CACHE_TTL_MS = 60_000;
const PUBLIC_CATEGORIES_CACHE_TTL_MS = 120_000;
const PUBLIC_LOCATIONS_CACHE_TTL_MS = 300_000;
const EXPIRY_SYNC_INTERVAL_MS = 300_000;

let publishedJobsCache: { docs: Array<{ id: string; data: any }>; fetchedAt: number } | null = null;
let publishedJobsInFlight: Promise<Array<{ id: string; data: any }>> | null = null;
let categoriesCache: { data: JobCategory[]; fetchedAt: number } | null = null;
let categoriesInFlight: Promise<JobCategory[]> | null = null;
let locationsCache: { data: Location[]; fetchedAt: number } | null = null;
let locationsInFlight: Promise<Location[]> | null = null;
const jobMediaCache = new Map<string, { image_url: string | null; poster_url: string | null }>();

const PUBLIC_JOB_LITE_FIELDS = [
  'id',
  'title',
  'slug',
  'company_name',
  'category_id',
  'category_name',
  'category_slug',
  'location_id',
  'location_name',
  'location_slug',
  'location_province',
  'city',
  'additional_districts',
  'additional_district_names',
  'is_all_island',
  'workplace_type',
  'employment_type',
  'experience_level',
  'salary_min',
  'salary_max',
  'salary_visible',
  'description',
  'deadline',
  'status',
  'featured',
  'is_verified',
  'created_at',
  'published_at',
  'is_flagged_duplicate',
  'duplicate_review_status',
];

const ADMIN_JOB_LITE_FIELDS = [
  ...PUBLIC_JOB_LITE_FIELDS,
  'referred_by_id',
  'referred_by_name',
  'referrer_id',
  'referrer_name',
  'ad_type',
  'ad_payment_status',
  'commission_status',
  'commission_amount_lkr',
  'views_count',
  'unique_views_count',
  'apply_clicks_count',
  'unique_apply_clicks_count',
  'qr_scans_count',
  'unique_qr_scans_count',
  'referral_visits_count',
  'share_analytics_with_submitter',
  'share_analytics_with_referrer',
  'duplicate_of_job_id',
  'duplicate_match_score',
  'duplicate_match_reasons',
];

const JOB_ANALYTICS_FIELDS = [
  'id',
  'title',
  'slug',
  'company_name',
  'category_id',
  'location_id',
  'status',
  'referred_by_id',
  'referred_by_name',
  'referrer_id',
  'referrer_name',
  'ad_type',
  'ad_payment_status',
  'commission_status',
  'commission_amount_lkr',
  'views_count',
  'unique_views_count',
  'apply_clicks_count',
  'unique_apply_clicks_count',
  'qr_scans_count',
  'unique_qr_scans_count',
  'referral_visits_count',
  'share_analytics_with_submitter',
  'share_analytics_with_referrer',
  'deadline',
  'created_at',
];

async function hydrateJobsMedia(jobs: Job[], timeoutMs = 5000): Promise<Job[]> {
  if (!jobs || jobs.length === 0) return jobs;
  const missingIds = Array.from(
    new Set(jobs.map((j) => j.id).filter((id) => Boolean(id) && !jobMediaCache.has(id)))
  );

  if (missingIds.length > 0) {
    await Promise.allSettled(
      missingIds.map(async (id) => {
        try {
          const masked = await restGetDocument('jobs', id, timeoutMs, ['image_url', 'poster_url']);
          jobMediaCache.set(id, {
            image_url: masked?.image_url || null,
            poster_url: masked?.poster_url || null,
          });
        } catch {
          // Non-fatal: card still renders cleanly without background poster preview
        }
      })
    );
  }

  return jobs.map((j) => {
    const cachedMedia = jobMediaCache.get(j.id);
    if (!cachedMedia) return j;
    return {
      ...j,
      image_url: j.image_url || cachedMedia.image_url,
      poster_url: j.poster_url || cachedMedia.poster_url,
    };
  });
}

function invalidatePublicCaches() {
  publishedJobsCache = null;
  categoriesCache = null;
  locationsCache = null;
  duplicatePoolCache = null;
  jobMediaCache.clear();
}

async function getServerAdminAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const user = await currentFirebaseUser();
  if (user) {
    headers['Authorization'] = `Bearer ${await user.getIdToken()}`;
  }
  return headers;
}

let lastExpirySyncAt = 0;
async function syncExpiredJobsFromDocs(docs: Array<{ id: string; data: any }>, force = false): Promise<void> {
  const nowMs = Date.now();
  if (!force && nowMs - lastExpirySyncAt < EXPIRY_SYNC_INTERVAL_MS) return;
  lastExpirySyncAt = nowMs;

  try {
    const expiredDocs = docs.filter((d) => isJobDeadlineExpired(d.data?.deadline));
    if (expiredDocs.length > 0) {
      const nowIso = new Date().toISOString();
      const batch = writeBatch(db);
      expiredDocs.slice(0, 400).forEach((d) => {
        batch.update(doc(db, 'jobs', d.id), {
          status: 'expired',
          updated_at: nowIso,
        });
      });
      await batch.commit();
      invalidatePublicCaches();
    }
  } catch (err) {
    console.warn('Auto-expiry check skipped:', err);
  }
}

async function fetchCollectionWithFallback(
  collectionName: string,
  options?: {
    limit?: number;
    timeoutMs?: number;
    selectFields?: string[];
    filters?: Array<[string, string | number | boolean]>;
  }
): Promise<Array<{ id: string; data: any }>> {
  const filters = options?.filters || [];
  const limitVal = Math.min(options?.limit ?? 1000, 1000);
  const timeoutMs = options?.timeoutMs ?? 12000;
  if ((options?.selectFields && options.selectFields.length > 0) || collectionName === 'jobs') {
    try {
      return await restRunQuery(collectionName, {
        limit: limitVal,
        selectFields: options?.selectFields,
        filters,
        timeoutMs,
      });
    } catch (restErr) {
      console.warn(`[Firestore] ${collectionName} REST query failed, trying SDK fallback:`, restErr);
    }
  }
  try {
    const snap = await withTimeout(
      getDocs(
        query(
          collection(db, collectionName),
          ...filters.map(([field, value]) => where(field, '==', value)),
          limit(limitVal)
        )
      ),
      timeoutMs,
      `Fetch ${collectionName}`
    );
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  } catch (sdkErr) {
    console.warn(`[Firestore] ${collectionName} SDK query failed/timed out, using REST fallback:`, sdkErr);
    return restRunQuery(collectionName, {
      limit: limitVal,
      selectFields: options?.selectFields,
      filters,
      timeoutMs,
    });
  }
}

async function fetchDocWithFallback(
  collectionName: string,
  docId: string,
  timeoutMs = 7000
): Promise<any | null> {
  try {
    const snap = await withTimeout(
      getDoc(doc(db, collectionName, docId)),
      timeoutMs,
      `Fetch ${collectionName}/${docId}`
    );
    return snap.exists() ? snap.data() : null;
  } catch (sdkErr) {
    console.warn(`[Firestore] ${collectionName}/${docId} SDK read failed/timed out, using REST fallback:`, sdkErr);
    return restGetDocument(collectionName, docId, timeoutMs);
  }
}

async function fetchPublishedJobsDocs(): Promise<Array<{ id: string; data: any }>> {
  const now = Date.now();
  if (publishedJobsCache && now - publishedJobsCache.fetchedAt < PUBLIC_JOBS_CACHE_TTL_MS) {
    return publishedJobsCache.docs;
  }
  if (publishedJobsInFlight) {
    return publishedJobsInFlight;
  }
  publishedJobsInFlight = (async () => {
    try {
      let docs: Array<{ id: string; data: any }>;
      try {
        docs = await restRunQuery('jobs', {
          whereField: 'status',
          whereValue: 'published',
          limit: 1000,
          selectFields: PUBLIC_JOB_LITE_FIELDS,
          timeoutMs: 25000,
        });
      } catch (restErr) {
        console.warn('[Firestore] Published jobs REST query failed/timed out, using SDK fallback:', restErr);
        const snap = await withTimeout(
          getDocs(query(collection(db, 'jobs'), where('status', '==', 'published'), limit(1000))),
          25000,
          'Fetch published jobs'
        );
        docs = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
      }
      publishedJobsCache = { docs, fetchedAt: Date.now() };
      return docs;
    } finally {
      publishedJobsInFlight = null;
    }
  })();
  return publishedJobsInFlight;
}

// ----------------------------------------------------------------------------
// ACCOUNT HELPERS (Firebase Authentication; roles live in admins/{uid})
// ----------------------------------------------------------------------------
async function currentFirebaseUser(): Promise<FirebaseUser | null> {
  try {
    await withTimeout(auth.authStateReady(), 5000, 'Firebase authStateReady');
  } catch {
    // fall through with whatever state is available
  }
  return auth.currentUser;
}

async function loadAccountProfile(uid: string): Promise<AdminUser | null> {
  const snap = await withTimeout(getDoc(doc(db, 'admins', uid)), 8000, 'Fetch account profile');
  if (!snap.exists()) return null;
  return { ...stripSensitiveUserFields(snap.data() as AdminUser), id: uid };
}

async function saveAccountRecord(id: string, record: AdminUser): Promise<void> {
  await setDoc(doc(db, 'admins', id), stripSensitiveUserFields(record));
}

function withBankAliases(user: AdminUser): AdminUser {
  return {
    ...user,
    bank_branch: user.bank_branch || user.branch_name || null,
    bank_account_name: user.bank_account_name || user.account_holder || null,
    bank_account_no: user.bank_account_no || user.account_number || null,
  };
}

function isCallAgentUser(user: AdminUser): boolean {
  return user.role === 'call_agent' || user.portal_access === 'staff001';
}

function isReferrerUser(user: AdminUser): boolean {
  return user.role === 'referrer' || user.portal_access === 'referrer';
}

function staffLoginEmail(input: string): string {
  return input.includes('@') ? input : `${input}@staff.jobsmart.lk`;
}

function authErrorMessage(error: any): string {
  switch (error?.code) {
    case 'auth/email-already-in-use':
      return 'A login with this email already exists.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 8 characters).';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a few minutes and try again.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password.';
    default:
      return error?.message || 'Something went wrong. Please try again.';
  }
}

/** Creates a login without replacing the signed-in admin's own session. */
async function createLoginForAccount(email: string, password: string): Promise<string> {
  const secondary = initializeApp(firebaseConfig, `account-creator-${Date.now()}`);
  try {
    const secondaryAuth = getAuth(secondary);
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    await signOut(secondaryAuth).catch(() => undefined);
    return cred.user.uid;
  } finally {
    await deleteApp(secondary).catch(() => undefined);
  }
}

// ----------------------------------------------------------------------------
// VACANCY TRACKING (lookup needs the reference plus the phone or email used)
// ----------------------------------------------------------------------------
const knownRequestIds = new Map<string, string>();

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function normalizeTrackingContact(raw?: string | null): string {
  const value = String(raw || '').trim().toLowerCase();
  if (value.includes('@')) return value;
  const digits = value.replace(/\D/g, '');
  return digits.length >= 9 ? digits.slice(-9) : '';
}

async function requestLookupIds(ref: string, contacts: Array<string | null | undefined>): Promise<string[]> {
  const normalizedRef = normalizeJobReference(ref);
  const unique = Array.from(new Set(contacts.map(normalizeTrackingContact).filter(Boolean)));
  if (normalizedRef.length < 8) return [];
  return Promise.all(unique.map((c) => sha256Hex(`${normalizedRef}|${c}`)));
}

async function findRequestByReference(ref: string, contact?: string | null): Promise<AdRequest | null> {
  const normalizedRef = normalizeJobReference(ref);
  const saved = getSavedEmployerRefs().find((r) => normalizeJobReference(r.ref) === normalizedRef);
  let requestId = knownRequestIds.get(normalizedRef) || (contact ? undefined : saved?.id);
  if (!requestId) {
    const ids = await requestLookupIds(ref, contact ? [contact] : [saved?.phone, saved?.email]);
    for (const id of ids) {
      const lookup = await getDoc(doc(db, 'request_lookup', id));
      if (lookup.exists()) {
        requestId = String(lookup.data().request_id || '');
        break;
      }
    }
  }
  if (!requestId) return null;
  const snap = await getDoc(doc(db, 'ad_requests', requestId));
  if (!snap.exists()) return null;
  const request = { ...snap.data(), id: snap.id } as AdRequest;
  knownRequestIds.set(normalizeJobReference(request.reference_no), request.id);
  return request;
}

// Older submissions have no lookup entry yet: an admin session fills them in once.
let requestLookupsChecked = false;
async function backfillRequestLookups(requests: AdRequest[]): Promise<void> {
  if (requestLookupsChecked || !auth.currentUser) return;
  requestLookupsChecked = true;
  try {
    const existing = new Set(
      (await getDocs(collection(db, 'request_lookup'))).docs.map((d) => d.id)
    );
    for (const r of requests) {
      const ids = await requestLookupIds(r.reference_no, [r.phone, r.poster_whatsapp, r.email]);
      for (const id of ids.filter((x) => !existing.has(x))) {
        await setDoc(doc(db, 'request_lookup', id), {
          request_id: r.id,
          created_at: new Date().toISOString(),
        });
      }
    }
  } catch (err) {
    console.warn('Tracking lookup update skipped:', err);
  }
}

// ----------------------------------------------------------------------------
// REFERRAL CODES (public entry holds only what the job form needs)
// ----------------------------------------------------------------------------
function referralCodeEntry(link: ReferralLink) {
  return {
    code: link.code.toUpperCase(),
    link_id: link.id,
    referrer_id: link.referrer_id,
    referrer_name: link.referrer_name,
    campaign_name: link.campaign_name,
    is_active: Boolean(link.is_active),
  };
}

const syncedReferralCodes = new Set<string>();
async function syncReferralCodes(links: ReferralLink[]): Promise<void> {
  if (!auth.currentUser) return;
  for (const link of links) {
    if (syncedReferralCodes.has(link.id)) continue;
    syncedReferralCodes.add(link.id);
    await setDoc(doc(db, 'referral_codes', link.code.toUpperCase()), referralCodeEntry(link)).catch(
      () => undefined
    );
  }
}

async function findActiveReferralLink(rawCode: string): Promise<ReferralLink | null> {
  const code = rawCode.trim().replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase();
  if (code.length < 3) return null;
  const snap = await getDoc(doc(db, 'referral_codes', code));
  if (!snap.exists() || !snap.data().is_active) return null;
  const d = snap.data();
  return {
    id: String(d.link_id),
    code,
    referrer_id: String(d.referrer_id),
    referrer_name: String(d.referrer_name || ''),
    referrer_email: '',
    campaign_name: String(d.campaign_name || ''),
    target_path: `/post-job?ref=${code}`,
    is_active: true,
    total_clicks: 0,
    unique_clicks: 0,
    submissions_count: 0,
    approved_count: 0,
    created_at: '',
    updated_at: '',
  } as ReferralLink;
}

function rememberOnce(key: string): boolean {
  try {
    if (localStorage.getItem(key) === '1') return false;
    localStorage.setItem(key, '1');
  } catch {
    // Storage unavailable: count as first time
  }
  return true;
}

export const apiClient = {
  // ----------------------------------------------------
  // PUBLIC & DYNAMIC CATEGORIES (With Live Job Counts)
  // ----------------------------------------------------
  async getCategories(): Promise<JobCategory[]> {
    const now = Date.now();
    if (categoriesCache && now - categoriesCache.fetchedAt < PUBLIC_CATEGORIES_CACHE_TTL_MS) {
      return categoriesCache.data;
    }
    if (categoriesInFlight) {
      return categoriesInFlight;
    }
    categoriesInFlight = (async () => {
      try {
        let catDocs: Array<{ id: string; data: any }> = [];
        try {
          const catSnap = await withTimeout(
            getDocs(query(collection(db, 'job_categories'), limit(200))),
            6000,
            'Fetch job_categories'
          );
          catDocs = catSnap.docs.map((d) => ({ id: d.id, data: d.data() }));
        } catch (sdkErr) {
          console.warn('[Firestore] Categories SDK read failed/timed out, trying REST fallback:', sdkErr);
          catDocs = await restRunQuery('job_categories', { limit: 200, timeoutMs: 6000 }).catch(() => []);
        }

        let jobDocsForCounts: Array<{ id: string; data: any }> = [];
        if (publishedJobsCache && Date.now() - publishedJobsCache.fetchedAt < PUBLIC_JOBS_CACHE_TTL_MS) {
          jobDocsForCounts = publishedJobsCache.docs;
        } else {
          // Lightweight projection query (~45 KB instead of 35 MB) so category counts never block or stall
          jobDocsForCounts = await restRunQuery('jobs', {
            whereField: 'status',
            whereValue: 'published',
            limit: 1000,
            selectFields: [
              'status',
              'deadline',
              'category_id',
              'is_flagged_duplicate',
              'duplicate_review_status',
            ],
            timeoutMs: 6000,
          }).catch(() => []);
        }

        const countByCatId: Record<string, number> = {};
        jobDocsForCounts.forEach(({ data: j }) => {
          if (
            j.status === 'published' &&
            !isJobDeadlineExpired(j.deadline) &&
            !(j.is_flagged_duplicate && j.duplicate_review_status === 'pending_review') &&
            j.category_id
          ) {
            countByCatId[j.category_id] = (countByCatId[j.category_id] || 0) + 1;
          }
        });

        const mergedMap = new Map<string, JobCategory>();
        INITIAL_CATEGORIES.forEach((c) => {
          mergedMap.set(c.id, { ...c, job_count: countByCatId[c.id] || 0 });
        });

        catDocs.forEach(({ data }) => {
          const c = data as JobCategory;
          if (c && c.id) {
            mergedMap.set(c.id, {
              ...c,
              job_count: countByCatId[c.id] || 0,
            });
          }
        });

        const list = Array.from(mergedMap.values()).sort(
          (a, b) => (a.display_order || 99) - (b.display_order || 99)
        );
        cachedCategories = list;
        categoriesCache = { data: list, fetchedAt: Date.now() };
        return list;
      } catch (error) {
        console.warn('Fallback to INITIAL_CATEGORIES:', error);
        return INITIAL_CATEGORIES;
      } finally {
        categoriesInFlight = null;
      }
    })();
    return categoriesInFlight;
  },

  // ----------------------------------------------------
  // SUPER ADMIN DYNAMIC CATEGORY CRUD
  // ----------------------------------------------------
  async saveCategory(
    id: string | null,
    data: { name: string; slug?: string; icon?: string; display_order?: number }
  ): Promise<{ success: boolean; category?: JobCategory; error?: string }> {
    const cleanName = String(data.name || '').trim().slice(0, 120);
    if (!cleanName) {
      return { success: false, error: 'Category name is required.' };
    }
    const cleanSlug = (
      data.slug?.trim() ||
      cleanName
        .toLowerCase()
        .replace(/&/g, 'and')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
    ).slice(0, 120);

    const catId =
      id || `cat_${cleanSlug.replace(/-/g, '_').slice(0, 40)}_${Date.now().toString().slice(-4)}`;
    const payload: JobCategory = {
      id: catId,
      name: cleanName,
      slug: cleanSlug,
      icon: (data.icon || 'Briefcase').slice(0, 64),
      display_order: Number(data.display_order || cachedCategories.length + 1),
    };

    try {
      await setDoc(doc(db, 'job_categories', catId), payload);
      invalidatePublicCaches();
      await addActivityLog(
        'super_admin',
        id ? 'Updated Job Category' : 'Added New Job Category',
        'category',
        `${payload.name} (${payload.slug})`,
        catId
      );
      return { success: true, category: payload };
    } catch (error) {
      handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.CREATE, `job_categories/${catId}`);
    }
  },

  async deleteCategory(id: string): Promise<{ success: boolean }> {
    try {
      await deleteDoc(doc(db, 'job_categories', id));
      invalidatePublicCaches();
      await addActivityLog('super_admin', 'Deleted Job Category', 'category', id, id);
      return { success: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `job_categories/${id}`);
    }
  },

  // ----------------------------------------------------
  // PUBLIC LOCATIONS (All 25 Sri Lankan Districts)
  // ----------------------------------------------------
  async getLocations(): Promise<Location[]> {
    const now = Date.now();
    if (locationsCache && now - locationsCache.fetchedAt < PUBLIC_LOCATIONS_CACHE_TTL_MS) {
      return locationsCache.data;
    }
    if (locationsInFlight) {
      return locationsInFlight;
    }
    locationsInFlight = (async () => {
      try {
        let docs: Array<{ id: string; data: any }> = [];
        try {
          const snap = await withTimeout(
            getDocs(query(collection(db, 'locations'), limit(100))),
            6000,
            'Fetch locations'
          );
          docs = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
        } catch (sdkErr) {
          console.warn('[Firestore] Locations SDK read failed/timed out, trying REST fallback:', sdkErr);
          docs = await restRunQuery('locations', { limit: 100, timeoutMs: 6000 }).catch(() => []);
        }

        if (docs.length > 0) {
          const list = docs
            .map((d) => d.data as Location)
            .sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
          locationsCache = { data: list, fetchedAt: Date.now() };
          return list;
        }
        locationsCache = { data: SRI_LANKA_DISTRICTS, fetchedAt: Date.now() };
        return SRI_LANKA_DISTRICTS;
      } catch (error) {
        console.warn('Fallback to SRI_LANKA_DISTRICTS:', error);
        return SRI_LANKA_DISTRICTS;
      } finally {
        locationsInFlight = null;
      }
    })();
    return locationsInFlight;
  },

  // ----------------------------------------------------
  // PUBLIC JOBS (Published only — reactive search, district & salary filtering)
  // ----------------------------------------------------
  async getJobs(params: {
    q?: string;
    category?: string;
    location?: string;
    employment_type?: string;
    workplace_type?: string;
    featured?: string;
    min_salary?: number;
    include_negotiable?: boolean;
    page?: number;
    limit?: number;
  }): Promise<{ jobs: Job[]; pagination: { total: number; page: number; limit: number; totalPages: number } }> {
    let rawJobs: Job[] = [];
    try {
      const [jobDocs, cats] = await Promise.all([
        fetchPublishedJobsDocs(),
        this.getCategories().catch(() => INITIAL_CATEGORIES),
      ]);
      rawJobs = jobDocs
        .map(({ data }) => enrichJob(data, cats, SRI_LANKA_DISTRICTS))
        .filter(
          (j) =>
            j.status === 'published' &&
            !isJobDeadlineExpired(j.deadline) &&
            !(j.is_flagged_duplicate && j.duplicate_review_status === 'pending_review')
        );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'jobs');
    }

    let filtered = rawJobs.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

    if (params.q && params.q.trim()) {
      const term = params.q.toLowerCase().trim();
      filtered = filtered.filter(
        (j) =>
          j.title.toLowerCase().includes(term) ||
          j.company_name.toLowerCase().includes(term) ||
          (j.category_name && j.category_name.toLowerCase().includes(term)) ||
          (j.location_name && j.location_name.toLowerCase().includes(term)) ||
          (j.city && j.city.toLowerCase().includes(term)) ||
          (Array.isArray(j.additional_district_names) &&
            j.additional_district_names.some((dn) => dn.toLowerCase().includes(term))) ||
          (j.description && j.description.toLowerCase().includes(term))
      );
    }

    if (params.category && params.category !== 'all') {
      filtered = filtered.filter((j) => j.category_slug === params.category || j.category_id === params.category);
    }

    if (params.location && params.location !== 'all') {
      const targetLoc = params.location.toLowerCase();
      filtered = filtered.filter((j) => {
        // Online / Remote jobs and All-Island jobs appear in ALL district filtered searches
        if (j.workplace_type === 'Remote' || j.location_id === 'online' || j.location_slug === 'online') {
          return true;
        }
        if (j.is_all_island) {
          return true;
        }
        if (
          (j.location_slug && j.location_slug.toLowerCase() === targetLoc) ||
          (j.location_id && j.location_id.toLowerCase() === targetLoc)
        ) {
          return true;
        }
        if (Array.isArray(j.additional_districts) && j.additional_districts.length > 0) {
          return j.additional_districts.some((dId) => {
            if (String(dId).toLowerCase() === targetLoc) return true;
            const matchedLoc = SRI_LANKA_DISTRICTS.find(
              (l) => l.id === dId || l.slug === dId || l.name.toLowerCase() === String(dId).toLowerCase()
            );
            return (
              matchedLoc?.slug.toLowerCase() === targetLoc ||
              matchedLoc?.id.toLowerCase() === targetLoc
            );
          });
        }
        return false;
      });
    }

    if (params.employment_type && params.employment_type !== 'all') {
      filtered = filtered.filter((j) => j.employment_type === params.employment_type);
    }

    if (params.workplace_type && params.workplace_type !== 'all') {
      filtered = filtered.filter((j) => j.workplace_type === params.workplace_type);
    }

    if (params.featured === '1') {
      filtered = filtered.filter((j) => Boolean(j.featured));
    }

    if (params.min_salary && params.min_salary > 0) {
      const minSalary = params.min_salary;
      filtered = filtered.filter((j) => {
        const isNegotiable = !j.salary_visible || !j.salary_min || j.salary_min === 0;
        if (params.include_negotiable && isNegotiable) return true;
        const max = j.salary_max || j.salary_min || 0;
        return max >= minSalary;
      });
    }

    const page = params.page || 1;
    const limit = params.limit || 12;
    const total = filtered.length;
    const totalPages = Math.ceil(total / limit) || 1;
    const start = (page - 1) * limit;
    const paginated = await hydrateJobsMedia(filtered.slice(start, start + limit), 5000);

    return {
      jobs: paginated,
      pagination: { total, page, limit, totalPages },
    };
  },

  // ----------------------------------------------------
  // PUBLIC JOB BY SLUG (Hides expired/archived/draft jobs)
  // ----------------------------------------------------
  async getJobBySlug(slug: string): Promise<{ job: Job; relatedJobs: Job[] } | null> {
    const cleanSlug = String(slug || '').trim();
    if (!cleanSlug) return null;
    try {
      const cats = await this.getCategories().catch(() => INITIAL_CATEGORIES);
      const isPublicActive = (j: Job) =>
        j.status === 'published' &&
        !isJobDeadlineExpired(j.deadline) &&
        !(j.is_flagged_duplicate && j.duplicate_review_status === 'pending_review');

      // 1. Fast path if published jobs cache is already warm (hydrate full single job doc by ID)
      if (publishedJobsCache && Date.now() - publishedJobsCache.fetchedAt < PUBLIC_JOBS_CACHE_TTL_MS) {
        const allPublished = publishedJobsCache.docs
          .map(({ data }) => enrichJob(data, cats, SRI_LANKA_DISTRICTS))
          .filter(isPublicActive);
        const cachedMatch = allPublished.find((j) => j.slug === cleanSlug) || null;
        if (cachedMatch) {
          const fullDoc = await fetchDocWithFallback('jobs', cachedMatch.id, 10000);
          const fullJob = fullDoc ? enrichJob(fullDoc, cats, SRI_LANKA_DISTRICTS) : cachedMatch;
          const relatedRaw = allPublished
            .filter((j) => j.id !== cachedMatch.id && j.category_id === cachedMatch.category_id)
            .slice(0, 3);
          const related = await hydrateJobsMedia(relatedRaw, 4000);
          return { job: fullJob, relatedJobs: related };
        }
      }

      // 2. Targeted single-slug query (~20-300 KB) for instant direct landing on /jobs/:slug
      let slugDocs: Array<{ id: string; data: any }> = [];
      try {
        slugDocs = await restRunQuery('jobs', {
          filters: [['slug', cleanSlug], ['status', 'published']],
          limit: 5,
          timeoutMs: 10000,
        });
      } catch (restErr) {
        console.warn('[Firestore] Job slug REST query failed/timed out, using SDK fallback:', restErr);
        const snap = await withTimeout(
          getDocs(query(collection(db, 'jobs'), where('slug', '==', cleanSlug), where('status', '==', 'published'), limit(5))),
          10000,
          `Fetch job slug ${cleanSlug}`
        );
        slugDocs = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
      }

      const matchedJob = slugDocs
        .map(({ data }) => enrichJob(data, cats, SRI_LANKA_DISTRICTS))
        .find(isPublicActive);

      if (matchedJob) {
        let related: Job[] = [];
        try {
          let relDocs: Array<{ id: string; data: any }> = [];
          try {
            relDocs = await restRunQuery('jobs', {
              filters: [['category_id', matchedJob.category_id], ['status', 'published']],
              limit: 15,
              selectFields: PUBLIC_JOB_LITE_FIELDS,
              timeoutMs: 6000,
            });
          } catch {
            const relSnap = await withTimeout(
              getDocs(query(collection(db, 'jobs'), where('category_id', '==', matchedJob.category_id), where('status', '==', 'published'), limit(15))),
              6000,
              'Fetch related jobs'
            );
            relDocs = relSnap.docs.map((d) => ({ id: d.id, data: d.data() }));
          }
          const relatedRaw = relDocs
            .map(({ data }) => enrichJob(data, cats, SRI_LANKA_DISTRICTS))
            .filter((j) => j.id !== matchedJob.id && isPublicActive(j))
            .slice(0, 3);
          related = await hydrateJobsMedia(relatedRaw, 4000);
        } catch {
          related = [];
        }
        return { job: matchedJob, relatedJobs: related };
      }

      // 3. Final fallback check against full published list
      const jobDocs = await fetchPublishedJobsDocs();
      const allPublished = jobDocs
        .map(({ data }) => enrichJob(data, cats, SRI_LANKA_DISTRICTS))
        .filter(isPublicActive);
      const liteJob = allPublished.find((j) => j.slug === cleanSlug) || null;
      if (!liteJob) return null;

      const fullDoc = await fetchDocWithFallback('jobs', liteJob.id, 10000);
      const job = fullDoc ? enrichJob(fullDoc, cats, SRI_LANKA_DISTRICTS) : liteJob;
      const relatedRaw = allPublished
        .filter((j) => j.id !== job.id && j.category_id === job.category_id)
        .slice(0, 3);
      const related = await hydrateJobsMedia(relatedRaw, 4000);

      return { job, relatedJobs: related };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `jobs/${cleanSlug}`);
    }
  },

  // ----------------------------------------------------
  // SETTINGS (Employer Ad Popup ON / OFF)
  // ----------------------------------------------------
  async getSettings(): Promise<{ employer_popup_enabled: boolean }> {
    try {
      try {
        const snap = await withTimeout(
          getDoc(doc(db, 'settings', 'public_config')),
          5000,
          'Fetch settings/public_config'
        );
        if (snap.exists()) {
          const data = snap.data();
          return { employer_popup_enabled: Boolean(data.employer_popup_enabled) };
        }
      } catch (sdkErr) {
        console.warn('[Firestore] Settings SDK read failed/timed out, trying REST fallback:', sdkErr);
        const restDoc = await restGetDocument('settings', 'public_config', 5000).catch(() => null);
        if (restDoc) {
          return { employer_popup_enabled: Boolean(restDoc.employer_popup_enabled) };
        }
      }
    } catch (error) {
      console.warn('Fallback to default public settings:', error);
    }
    return { employer_popup_enabled: true };
  },

  async updateSettings(settings: { employer_popup_enabled: boolean }): Promise<boolean> {
    try {
      await setDoc(
        doc(db, 'settings', 'public_config'),
        {
          employer_popup_enabled: Boolean(settings.employer_popup_enabled),
          site_name: 'Jobsmart.lk',
          headline: 'Find Your Next Opportunity with Jobsmart.lk',
          updated_at: new Date().toISOString(),
        },
        { merge: true }
      );
      await addActivityLog(
        auth.currentUser?.email || 'admin',
        `Set Employer Popup to ${settings.employer_popup_enabled ? 'Enabled' : 'Disabled'}`,
        'settings'
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/public_config');
    }
  },

  // ----------------------------------------------------
  // COMMUNITY & SOCIAL MEDIA SETTINGS (Public & Admin)
  // ----------------------------------------------------
  async getCommunitySettings(): Promise<CommunitySettings> {
    try {
      let data: CommunitySettings | null = null;
      try {
        const snap = await withTimeout(
          getDoc(doc(db, 'community_settings', 'default')),
          5000,
          'Fetch community_settings/default'
        );
        if (snap.exists()) {
          data = snap.data() as CommunitySettings;
        }
      } catch (sdkErr) {
        console.warn('[Firestore] Community settings SDK read failed/timed out, trying REST fallback:', sdkErr);
        const restDoc = await restGetDocument('community_settings', 'default', 5000).catch(() => null);
        if (restDoc) {
          data = restDoc as CommunitySettings;
        }
      }
      if (data) {
        return {
          ...DEFAULT_COMMUNITY_SETTINGS,
          ...data,
          cards:
            Array.isArray(data.cards) && data.cards.length > 0
              ? data.cards
              : DEFAULT_COMMUNITY_SETTINGS.cards,
        };
      }
    } catch (error) {
      console.warn('Fallback to DEFAULT_COMMUNITY_SETTINGS:', error);
    }
    return DEFAULT_COMMUNITY_SETTINGS;
  },

  async saveCommunitySettings(
    settings: Partial<CommunitySettings>
  ): Promise<{ success: boolean; settings?: CommunitySettings; error?: string }> {
    const cleanHeadline = String(settings.headline ?? DEFAULT_COMMUNITY_SETTINGS.headline)
      .trim()
      .slice(0, 250);
    const cleanDesc = String(settings.description ?? DEFAULT_COMMUNITY_SETTINGS.description)
      .trim()
      .slice(0, 1000);
    const cleanHighlight = String(
      settings.marketing_highlight ?? DEFAULT_COMMUNITY_SETTINGS.marketing_highlight
    )
      .trim()
      .slice(0, 400);
    const cleanTotalCount = Math.max(
      0,
      Math.min(100000000, Number(settings.total_count ?? DEFAULT_COMMUNITY_SETTINGS.total_count) || 0)
    );
    const cleanSuffix = String(settings.total_suffix ?? '+').trim().slice(0, 20);
    const cleanLabel = String(settings.total_label ?? 'Active Job Seekers')
      .trim()
      .slice(0, 120);
    const cleanCtaText = String(settings.cta_text ?? DEFAULT_COMMUNITY_SETTINGS.cta_text)
      .trim()
      .slice(0, 120);
    const cleanCtaUrl = String(settings.cta_url ?? '/advertise').trim().slice(0, 500);

    if (!cleanHeadline) {
      return { success: false, error: 'Main headline cannot be empty.' };
    }
    if (!cleanCtaText || !cleanCtaUrl) {
      return { success: false, error: 'CTA button text and destination URL are required.' };
    }
    if (
      !cleanCtaUrl.startsWith('/') &&
      !cleanCtaUrl.startsWith('https://') &&
      !cleanCtaUrl.startsWith('http://')
    ) {
      return {
        success: false,
        error: 'CTA destination URL must be an internal path (e.g. /advertise) or a valid https:// URL.',
      };
    }

    const rawCards =
      Array.isArray(settings.cards) && settings.cards.length > 0
        ? settings.cards
        : DEFAULT_COMMUNITY_SETTINGS.cards;

    const sanitizedCards: CommunityCardConfig[] = [];
    for (const card of rawCards) {
      const url = String(card.url || '').trim().slice(0, 500);
      if (card.enabled && (!url.startsWith('https://') && !url.startsWith('http://'))) {
        return {
          success: false,
          error: `Invalid URL for "${card.title || card.platform}". Social media URLs must start with https:// or http://.`,
        };
      }
      sanitizedCards.push({
        id: String(card.id || card.platform || 'social').slice(0, 64),
        platform: String(card.platform || 'whatsapp_community').slice(0, 64),
        title: String(card.title || 'Community').trim().slice(0, 120),
        audience_count: String(card.audience_count || '0 Job Seekers').trim().slice(0, 120),
        button_text: String(card.button_text || 'Follow').trim().slice(0, 80),
        url: url || 'https://jobsmart.lk',
        enabled: Boolean(card.enabled),
      });
    }

    const payload: CommunitySettings = {
      id: 'default',
      enabled: settings.enabled !== undefined ? Boolean(settings.enabled) : true,
      animate_enabled:
        settings.animate_enabled !== undefined ? Boolean(settings.animate_enabled) : true,
      headline: cleanHeadline,
      description: cleanDesc,
      marketing_highlight: cleanHighlight,
      total_count: cleanTotalCount,
      total_suffix: cleanSuffix,
      total_label: cleanLabel,
      cta_text: cleanCtaText,
      cta_url: cleanCtaUrl,
      cards: sanitizedCards,
      updated_at: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'community_settings', 'default'), payload);
      await addActivityLog(
        auth.currentUser?.email || 'admin',
        'Updated Community & Social Media Settings',
        'community_settings',
        `${payload.total_count.toLocaleString()}${payload.total_suffix} ${payload.total_label}`,
        'default'
      );
      return { success: true, settings: payload };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'community_settings/default');
    }
  },

  // ----------------------------------------------------
  // ADMIN AUTHENTICATION (Super Admin, Admin & Custom Admin Roles; blocks Referrer/Visitor)
  // ----------------------------------------------------
  async adminGoogleLogin(): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const record = await loadAccountProfile(cred.user.uid);
      const roles = await this.getCustomRoles();
      if (!record || !record.is_active || !isAdminPortalUser(record, roles)) {
        await signOut(auth);
        return { success: false, error: 'This account is not authorized for the Admin Dashboard.' };
      }
      const user = { ...record, permissions: getEffectivePermissions(record, roles) };
      localStorage.setItem(STORAGE_KEYS.ADMIN_USER, JSON.stringify(user));
      await addActivityLog(user.username, 'Admin Signed In via Google', 'auth', `Role: ${user.role}`);
      return { success: true, user };
    } catch (error: any) {
      return { success: false, error: error.message || 'Google Sign-In was cancelled or failed.' };
    }
  },

  async adminLogin(
    emailInput: string,
    password: string
  ): Promise<{ success: boolean; user?: AdminUser; lockout?: LockoutStatus; error?: string }> {
    const email = sanitizeInput(String(emailInput || ''), 160).trim().toLowerCase();
    if (detectMaliciousInjection(email).malicious || !email.includes('@')) {
      return { success: false, error: 'Please sign in with your email address.' };
    }
    const lockout = checkLoginLockout('admin', email, 3);
    if (lockout.locked) {
      return {
        success: false,
        lockout,
        error: `Too many failed attempts. Please wait ${lockout.remainingSec}s.`,
      };
    }

    let uid: string;
    try {
      uid = (await signInWithEmailAndPassword(auth, email, password)).user.uid;
    } catch (error: any) {
      if (error?.code === 'auth/multi-factor-auth-required') {
        return {
          success: false,
          error: 'This account uses multi-factor sign-in, which this login screen does not support yet.',
        };
      }
      const failStatus = recordFailedLoginAttempt('admin', email, 3);
      return {
        success: false,
        lockout: failStatus,
        error: failStatus.locked
          ? `Too many failed attempts. Please wait ${Math.round(failStatus.totalLockoutSec / 60)} minutes.`
          : `${authErrorMessage(error)} ${failStatus.attemptsLeft} attempts remaining.`,
      };
    }

    try {
      const record = await loadAccountProfile(uid);
      const roles = await this.getCustomRoles();
      if (!record || !record.is_active || !isAdminPortalUser(record, roles)) {
        await signOut(auth);
        return { success: false, error: 'This account is not authorized for the Admin Dashboard.' };
      }
      clearLoginAttempts('admin', email);
      const user = { ...record, permissions: getEffectivePermissions(record, roles) };
      localStorage.setItem(STORAGE_KEYS.ADMIN_USER, JSON.stringify(user));
      await addActivityLog(user.username, 'Admin Signed In', 'auth', `Role: ${user.role}`);
      return { success: true, user };
    } catch (error: any) {
      await signOut(auth).catch(() => undefined);
      return { success: false, error: authErrorMessage(error) };
    }
  },

  async sendPasswordReset(emailInput: string): Promise<{ success: boolean; error?: string }> {
    const email = String(emailInput || '').trim().toLowerCase();
    if (!email.includes('@')) return { success: false, error: 'Please enter your email address first.' };
    try {
      await sendPasswordResetEmail(auth, email);
      return { success: true };
    } catch (error: any) {
      if (error?.code === 'auth/user-not-found') return { success: true };
      return { success: false, error: authErrorMessage(error) };
    }
  },


  async getSuperAdminSecurityProfile(userId: string): Promise<{
    success: boolean;
    profile?: { id: string; username: string; email: string; full_name: string; phone: string };
    error?: string;
  }> {
    try {
      const data = await loadAccountProfile(userId);
      if (!data || data.role !== 'super_admin') {
        return { success: false, error: 'Super Admin record not found.' };
      }
      return {
        success: true,
        profile: {
          id: data.id,
          username: data.username,
          email: data.email,
          full_name: data.full_name,
          phone: data.phone || '',
        },
      };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to load Super Admin security profile.' };
    }
  },


  async updateSuperAdminCredentials(
    userId: string,
    payload: {
      currentPassword: string;
      username: string;
      email: string;
      full_name: string;
      phone?: string;
      newPassword?: string;
    }
  ): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
    try {
      const fbUser = await currentFirebaseUser();
      if (!fbUser?.email || fbUser.uid !== userId) {
        return { success: false, error: 'Please sign in again to change your details.' };
      }
      const data = await loadAccountProfile(userId);
      if (!data || data.role !== 'super_admin') {
        return { success: false, error: 'Only Super Admins can use this screen.' };
      }
      const cleanUsername = sanitizeInput(payload.username, 80).toLowerCase().replace(/[^a-z0-9_.-]/g, '');
      const cleanFullName = sanitizeInput(payload.full_name, 160);
      const nextPassword = String(payload.newPassword || '').trim();
      if (!cleanUsername || !cleanFullName) {
        return { success: false, error: 'Username and full name are required.' };
      }
      if (payload.email.trim().toLowerCase() !== fbUser.email.toLowerCase()) {
        return { success: false, error: 'The login email can only be changed in the Firebase console.' };
      }
      if (nextPassword && nextPassword.length < 8) {
        return { success: false, error: 'New password must be at least 8 characters long.' };
      }

      await reauthenticateWithCredential(
        fbUser,
        EmailAuthProvider.credential(fbUser.email, payload.currentPassword)
      );
      const updated: AdminUser = {
        ...data,
        username: cleanUsername,
        full_name: cleanFullName,
        phone: payload.phone ? sanitizeInput(payload.phone, 64) : data.phone || '',
        updated_at: new Date().toISOString(),
      };
      await saveAccountRecord(userId, updated);
      if (nextPassword) await updatePassword(fbUser, nextPassword);
      localStorage.setItem(STORAGE_KEYS.ADMIN_USER, JSON.stringify(updated));
      await addActivityLog(updated.username, 'Updated Super Admin Account', 'security', `Username: @${updated.username}`);
      return { success: true, user: updated };
    } catch (err: any) {
      return { success: false, error: authErrorMessage(err) };
    }
  },

  async getAdminMe(): Promise<AdminUser | null> {
    try {
      const fbUser = await currentFirebaseUser();
      const record = fbUser ? await loadAccountProfile(fbUser.uid) : null;
      const roles = fbUser ? await this.getCustomRoles() : DEFAULT_CUSTOM_ROLES;
      if (!record || !record.is_active || !isAdminPortalUser(record, roles)) {
        localStorage.removeItem(STORAGE_KEYS.ADMIN_USER);
        return null;
      }
      const user = { ...record, permissions: getEffectivePermissions(record, roles) };
      localStorage.setItem(STORAGE_KEYS.ADMIN_USER, JSON.stringify(user));
      return user;
    } catch {
      return null;
    }
  },

  async adminLogout(): Promise<void> {
    const currentUser = localStorage.getItem(STORAGE_KEYS.ADMIN_USER);
    if (currentUser) {
      try {
        const u = JSON.parse(currentUser);
        await addActivityLog(u.username, 'Admin Logged Out', 'auth');
      } catch {}
    }
    localStorage.removeItem(STORAGE_KEYS.ADMIN_USER);
    localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    await signOut(auth).catch(() => undefined);
  },

  // ----------------------------------------------------
  // REFERRER AUTHENTICATION, SELF-REGISTRATION & SESSION (/referrer)
  // ----------------------------------------------------
  async registerReferrerAccount(data: {
    full_name: string;
    username: string;
    email: string;
    password: string;
    phone?: string;
    bank_name?: string;
    bank_branch?: string;
    bank_account_name?: string;
    bank_account_no?: string;
  }): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
    const cleanUsername = String(data.username || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.-]/g, '')
      .slice(0, 120);
    const cleanEmail = String(data.email || '').trim().toLowerCase().slice(0, 254);
    const cleanName = String(data.full_name || '').trim().slice(0, 200);
    const cleanPass = String(data.password || '').trim().slice(0, 128);

    if (!cleanName || !cleanUsername || !cleanEmail || !cleanPass) {
      return { success: false, error: 'Please complete all required fields.' };
    }

    if (cleanPass.length < 8) {
      return { success: false, error: 'Please choose a password of at least 8 characters.' };
    }

    try {
      const now = new Date().toISOString();
      const userId = (await createUserWithEmailAndPassword(auth, cleanEmail, cleanPass)).user.uid;
      const newRef: AdminUser = {
        id: userId,
        username: cleanUsername,
        email: cleanEmail,
        full_name: cleanName,
        role: 'referrer',
        must_change_password: false,
        is_active: true,
        phone: data.phone ? String(data.phone).trim().slice(0, 64) : null,
        portal_access: 'referrer',
        bank_name: data.bank_name ? String(data.bank_name).trim().slice(0, 120) : null,
        branch_name: data.bank_branch ? String(data.bank_branch).trim().slice(0, 120) : null,
        account_holder: data.bank_account_name
          ? String(data.bank_account_name).trim().slice(0, 200)
          : cleanName,
        account_number: data.bank_account_no
          ? String(data.bank_account_no).trim().slice(0, 64)
          : null,
        bank_branch: data.bank_branch ? String(data.bank_branch).trim().slice(0, 120) : null,
        bank_account_name: data.bank_account_name
          ? String(data.bank_account_name).trim().slice(0, 200)
          : cleanName,
        bank_account_no: data.bank_account_no
          ? String(data.bank_account_no).trim().slice(0, 64)
          : null,
        total_referrals_approved: 0,
        total_earned_lkr: 0,
        total_paid_lkr: 0,
        created_at: now,
        updated_at: now,
      };

      await saveAccountRecord(userId, newRef);
      const safeRef = stripSensitiveUserFields(newRef);
      localStorage.setItem(STORAGE_KEYS.REFERRER_USER, JSON.stringify(safeRef));
      await addActivityLog(
        safeRef.username,
        'Registered New Referrer Account',
        'referrer_signup',
        `${safeRef.full_name} (${safeRef.email})`,
        userId
      );
      return { success: true, user: safeRef };
    } catch (error: any) {
      return {
        success: false,
        error: authErrorMessage(error),
      };
    }
  },

  async referrerGoogleLogin(): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
    try {
      const fbUser = (await signInWithPopup(auth, googleProvider)).user;
      const email = (fbUser.email || '').toLowerCase();
      let record = await loadAccountProfile(fbUser.uid);
      if (!record) {
        const now = new Date().toISOString();
        record = {
          id: fbUser.uid,
          username: (email.split('@')[0] || 'referrer').replace(/[^a-z0-9_.-]/g, '') || 'referrer',
          email,
          full_name: fbUser.displayName || 'Jobsmart Referrer',
          role: 'referrer',
          portal_access: 'referrer',
          must_change_password: false,
          is_active: true,
          total_referrals_approved: 0,
          total_earned_lkr: 0,
          total_paid_lkr: 0,
          created_at: now,
          updated_at: now,
        };
        await saveAccountRecord(fbUser.uid, record);
      }
      if (!record.is_active || !isReferrerUser(record)) {
        await signOut(auth);
        return { success: false, error: 'This account is not an active Referrer account.' };
      }
      const user = withBankAliases(record);
      localStorage.setItem(STORAGE_KEYS.REFERRER_USER, JSON.stringify(user));
      await addActivityLog(user.username, 'Referrer Signed In via Google', 'auth', `Role: ${user.role}`);
      return { success: true, user };
    } catch (error: any) {
      return { success: false, error: error.message || 'Google Sign-In failed.' };
    }
  },

  async referrerLogin(
    emailInput: string,
    password: string
  ): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
    const email = sanitizeInput(String(emailInput || ''), 160).trim().toLowerCase();
    if (detectMaliciousInjection(email).malicious || !email.includes('@')) {
      return { success: false, error: 'Please sign in with your email address.' };
    }
    const lockout = checkLoginLockout('referrer', email);
    if (lockout.locked) {
      return {
        success: false,
        error: `Too many failed login attempts. Please wait ${lockout.remainingSec} seconds.`,
      };
    }
    let uid: string;
    try {
      uid = (await signInWithEmailAndPassword(auth, email, password)).user.uid;
    } catch (error: any) {
      const failStatus = recordFailedLoginAttempt('referrer', email);
      return {
        success: false,
        error: failStatus.locked
          ? `Too many failed login attempts. Please wait ${failStatus.remainingSec} seconds.`
          : `${authErrorMessage(error)} ${failStatus.attemptsLeft} attempts remaining.`,
      };
    }
    try {
      const record = await loadAccountProfile(uid);
      if (!record || !record.is_active || !isReferrerUser(record)) {
        await signOut(auth);
        return { success: false, error: 'This account is not an active Referrer account.' };
      }
      clearLoginAttempts('referrer', email);
      const user = withBankAliases(record);
      localStorage.setItem(STORAGE_KEYS.REFERRER_USER, JSON.stringify(user));
      await addActivityLog(user.username, 'Referrer Signed In', 'auth', `Role: ${user.role}`);
      return { success: true, user };
    } catch (error: any) {
      await signOut(auth).catch(() => undefined);
      return { success: false, error: authErrorMessage(error) };
    }
  },

  async getReferrerMe(): Promise<AdminUser | null> {
    try {
      const fbUser = await currentFirebaseUser();
      const record = fbUser ? await loadAccountProfile(fbUser.uid) : null;
      if (!record || !record.is_active || !isReferrerUser(record)) {
        localStorage.removeItem(STORAGE_KEYS.REFERRER_USER);
        return null;
      }
      const user = withBankAliases(record);
      localStorage.setItem(STORAGE_KEYS.REFERRER_USER, JSON.stringify(user));
      return user;
    } catch {
      return null;
    }
  },

  async referrerLogout(): Promise<void> {
    const current = localStorage.getItem(STORAGE_KEYS.REFERRER_USER);
    if (current) {
      try {
        const u = JSON.parse(current);
        await addActivityLog(u.username, 'Referrer Logged Out', 'auth');
      } catch {}
    }
    localStorage.removeItem(STORAGE_KEYS.REFERRER_USER);
    await signOut(auth).catch(() => undefined);
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
    try {
      const fbUser = await currentFirebaseUser();
      if (!fbUser?.email) {
        return { success: false, error: 'Please sign in again to change your password.' };
      }
      await reauthenticateWithCredential(fbUser, EmailAuthProvider.credential(fbUser.email, currentPassword));
      await updatePassword(fbUser, newPassword);
      await addActivityLog(fbUser.email, 'Changed Account Password', 'auth');
      return { success: true };
    } catch (error: any) {
      return { success: false, error: authErrorMessage(error) };
    }
  },

  // ----------------------------------------------------
  // ADMIN VACANCY CRUD, TEXT IMPORT, BULK IMPORT/EXPORT & EXPIRY LIFECYCLE
  // ----------------------------------------------------
  async getAdminJobs(params: {
    q?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<{
    jobs: Job[];
    filteredIds: string[];
    pagination: { total: number; page: number; limit: number; totalPages: number };
  }> {
    let rows: Job[] = [];
    try {
      const [jobDocs, cats] = await Promise.all([
        fetchCollectionWithFallback('jobs', {
          limit: 1000,
          timeoutMs: 20000,
          selectFields: ADMIN_JOB_LITE_FIELDS,
        }),
        this.getCategories(),
      ]);
      const publishedDocs = jobDocs
        .filter((d) => d.data?.status === 'published')
        .map((d) => ({ id: d.id, data: d.data }));
      void syncExpiredJobsFromDocs(publishedDocs, false);
      rows = jobDocs.map((d) => {
        const data = d.data;
        if (data.status === 'published' && isJobDeadlineExpired(data.deadline)) {
          return enrichJob({ ...data, status: 'expired' }, cats, SRI_LANKA_DISTRICTS);
        }
        return enrichJob(data, cats, SRI_LANKA_DISTRICTS);
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'jobs');
    }

    let filtered: Job[] = rows.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

    if (params.q && params.q.trim()) {
      const term = params.q.toLowerCase().trim();
      filtered = filtered.filter(
        (j) =>
          j.title.toLowerCase().includes(term) ||
          j.company_name.toLowerCase().includes(term) ||
          (j.referred_by_name && j.referred_by_name.toLowerCase().includes(term)) ||
          (j.description && j.description.toLowerCase().includes(term))
      );
    }

    if (params.status && params.status !== 'all') {
      if (params.status === 'expired_or_archived') {
        filtered = filtered.filter((j) => j.status === 'expired' || j.status === 'archived');
      } else if (params.status === 'flagged_duplicates') {
        filtered = filtered.filter(
          (j) => Boolean(j.is_flagged_duplicate) && j.duplicate_review_status !== 'cleared'
        );
      } else {
        filtered = filtered.filter((j) => j.status === params.status);
      }
    }

    const filteredIds = filtered.map((j) => j.id);
    const page = params.page || 1;
    const limitVal = params.limit || 25;
    const total = filtered.length;
    const totalPages = Math.ceil(total / limitVal) || 1;
    const start = (page - 1) * limitVal;
    const paginated = await hydrateJobsMedia(filtered.slice(start, start + limitVal), 5000);

    return {
      jobs: paginated,
      filteredIds,
      pagination: { total, page, limit: limitVal, totalPages },
    };
  },

  async getAllAdminJobsForExport(params?: {
    q?: string;
    status?: string;
    selectedIds?: string[];
  }): Promise<Job[]> {
    try {
      const [jobDocs, cats] = await Promise.all([
        fetchCollectionWithFallback('jobs', {
          limit: 1000,
          timeoutMs: 25000,
          selectFields: [
            ...ADMIN_JOB_LITE_FIELDS,
            'responsibilities',
            'requirements',
            'benefits',
            'application_method',
            'whatsapp_number',
            'contact_email',
            'career_url',
            'external_instructions',
            'salary_currency',
          ],
        }),
        this.getCategories(),
      ]);
      const publishedDocs = jobDocs
        .filter((d) => d.data?.status === 'published')
        .map((d) => ({ id: d.id, data: d.data }));
      void syncExpiredJobsFromDocs(publishedDocs);
      let rows = jobDocs
        .map((d) => enrichJob(d.data, cats, SRI_LANKA_DISTRICTS))
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

      if (params?.selectedIds && params.selectedIds.length > 0) {
        const idSet = new Set(params.selectedIds);
        return rows.filter((j) => idSet.has(j.id));
      }

      if (params?.q && params.q.trim()) {
        const term = params.q.toLowerCase().trim();
        rows = rows.filter(
          (j) =>
            j.title.toLowerCase().includes(term) ||
            j.company_name.toLowerCase().includes(term) ||
            (j.referred_by_name && j.referred_by_name.toLowerCase().includes(term)) ||
            (j.description && j.description.toLowerCase().includes(term))
        );
      }

      if (params?.status && params.status !== 'all') {
        if (params.status === 'expired_or_archived') {
          rows = rows.filter((j) => j.status === 'expired' || j.status === 'archived');
        } else if (params.status === 'flagged_duplicates') {
          rows = rows.filter(
            (j) => Boolean(j.is_flagged_duplicate) && j.duplicate_review_status !== 'cleared'
          );
        } else {
          rows = rows.filter((j) => j.status === params.status);
        }
      }

      return rows;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'jobs');
    }
  },

  async getAdminJobById(id: string): Promise<Job | null> {
    try {
      const [jobData, cats] = await Promise.all([
        fetchDocWithFallback('jobs', id, 8000),
        this.getCategories(),
      ]);
      if (!jobData) return null;
      return enrichJob(jobData, cats, SRI_LANKA_DISTRICTS);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `jobs/${id}`);
    }
  },

  async extractJobFromText(rawText: string): Promise<{
    success: boolean;
    extracted?: any;
    error?: string;
  }> {
    try {
      const [cats, locs] = await Promise.all([this.getCategories(), this.getLocations()]);
      let adminRole = 'admin';
      try {
        const rawUser = localStorage.getItem(STORAGE_KEYS.ADMIN_USER);
        if (rawUser) {
          const parsed = JSON.parse(rawUser) as AdminUser;
          adminRole = parsed.role || 'admin';
        }
      } catch {
        // default to admin
      }

      const headers = await getServerAdminAuthHeaders();
      const response = await fetch('/api/admin/extract-job', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          rawText,
          categories: cats.map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
          locations: locs.map((l) => ({ id: l.id, name: l.name, slug: l.slug })),
          adminRole,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        return {
          success: false,
          error: data.error || 'Failed to extract job details.',
        };
      }

      await addActivityLog(
        'admin',
        'Extracted Job Description (Draft Review)',
        'job_text_extract',
        data.extracted?.title || 'Extracted Vacancy'
      );

      return { success: true, extracted: data.extracted };
    } catch (error: any) {
      return {
        success: false,
        error: error?.message || 'Network error while calling the job text importer.',
      };
    }
  },

  async saveAdminJob(id: string | null, jobData: any): Promise<{ success: boolean; job?: Job; error?: string }> {
    const timestamp = new Date().toISOString();
    const jobId = id || `job_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const cats = await this.getCategories();
    const cat =
      cats.find(
        (c) =>
          c.id === jobData.category_id ||
          c.slug === jobData.category_id ||
          c.name.toLowerCase() === String(jobData.category_id || '').toLowerCase()
      ) ||
      cats[0] ||
      INITIAL_CATEGORIES[0];
    const workplaceType = jobData.workplace_type || 'On-site';
    const isOnlineNoDistrict =
      jobData.location_id === 'online' ||
      (workplaceType === 'Remote' && (!jobData.location_id || jobData.location_id === 'online' || jobData.location_id === 'all'));
    const loc = isOnlineNoDistrict
      ? null
      : SRI_LANKA_DISTRICTS.find(
          (l) =>
            l.id === jobData.location_id ||
            l.slug === jobData.location_id ||
            l.name.toLowerCase() === String(jobData.location_id || '').toLowerCase()
        ) || SRI_LANKA_DISTRICTS[0];

    const rawAdditional: string[] = Array.isArray(jobData.additional_districts)
      ? jobData.additional_districts.filter(Boolean)
      : [];
    const additionalIds: string[] = [];
    const additionalNames: string[] = [];
    rawAdditional.forEach((dIdOrName) => {
      const m = SRI_LANKA_DISTRICTS.find(
        (l) =>
          l.id === dIdOrName ||
          l.slug === dIdOrName ||
          l.name.toLowerCase() === String(dIdOrName).toLowerCase()
      );
      if (m && (!loc || m.id !== loc.id) && !additionalIds.includes(m.id)) {
        additionalIds.push(m.id);
        additionalNames.push(m.name);
      }
    });
    const isAllIsland = Boolean(jobData.is_all_island) || additionalIds.length >= 24;
    const cleanCity = jobData.city ? String(jobData.city).trim().slice(0, 120) : null;

    try {
      let existingJob: Job | null = null;
      if (id) {
        const snap = await getDoc(doc(db, 'jobs', id));
        if (snap.exists()) existingJob = snap.data() as Job;
      }

      const nextStatus = jobData.status || 'published';
      const cleanDeadline = jobData.deadline ? String(jobData.deadline).trim().split('T')[0].slice(0, 64) : null;

      // Guard: If republishing an expired or archived job (or setting status to published with an expired deadline), require a valid future deadline
      if (nextStatus === 'published' && cleanDeadline && isJobDeadlineExpired(cleanDeadline)) {
        return {
          success: false,
          error: `Cannot publish vacancy with a past expiry date (${cleanDeadline}). Please set a valid future deadline date or save as Draft/Expired.`,
        };
      }
      if (
        nextStatus === 'published' &&
        (existingJob?.status === 'expired' || existingJob?.status === 'archived') &&
        !isFutureDeadlineDate(cleanDeadline)
      ) {
        return {
          success: false,
          error:
            'To republish an Expired or Archived vacancy, you must specify a valid future Application Deadline date.',
        };
      }

      const slug =
        existingJob?.slug ||
        `${String(jobData.title || 'job')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '')
          .slice(0, 180)}-${Date.now().toString().slice(-5)}`;

      const isReferralApproved =
        Boolean(existingJob?.referred_by_id) && nextStatus === 'published';

      const payload: Job = {
        id: jobId,
        title: String(jobData.title || '').trim().slice(0, 200),
        slug,
        company_name: String(jobData.company_name || '').trim().slice(0, 200),
        company_logo_url: jobData.company_logo_url || existingJob?.company_logo_url || null,
        category_id: cat.id,
        category_name: cat.name,
        category_slug: cat.slug,
        location_id: isOnlineNoDistrict ? 'online' : loc!.id,
        location_name: isOnlineNoDistrict ? 'Online / All Districts' : loc!.name,
        location_slug: isOnlineNoDistrict ? 'online' : loc!.slug,
        location_province: isOnlineNoDistrict ? 'Online / Remote' : loc!.province,
        city: cleanCity,
        additional_districts: additionalIds,
        additional_district_names: additionalNames,
        is_all_island: isAllIsland,
        employment_type: jobData.employment_type || 'Full-Time',
        workplace_type: workplaceType,
        salary_min: jobData.salary_min !== undefined && jobData.salary_min !== '' && jobData.salary_min !== null ? Number(jobData.salary_min) : null,
        salary_max: jobData.salary_max !== undefined && jobData.salary_max !== '' && jobData.salary_max !== null ? Number(jobData.salary_max) : null,
        salary_currency: String(jobData.salary_currency || 'LKR').slice(0, 16),
        salary_visible: Boolean(jobData.salary_visible),
        description: String(jobData.description || '').slice(0, 10000),
        responsibilities: String(jobData.responsibilities || '').slice(0, 8000),
        requirements: String(jobData.requirements || '').slice(0, 8000),
        experience_level: String(jobData.experience_level || '').slice(0, 120),
        application_method: jobData.application_method || 'whatsapp',
        career_url: jobData.career_url ? String(jobData.career_url).slice(0, 1000) : null,
        whatsapp_number: jobData.whatsapp_number ? String(jobData.whatsapp_number).slice(0, 64) : null,
        contact_email: jobData.contact_email ? String(jobData.contact_email).slice(0, 254) : null,
        external_instructions: jobData.external_instructions
          ? String(jobData.external_instructions).slice(0, 2000)
          : null,
        deadline: cleanDeadline,
        featured: Boolean(jobData.featured),
        status: nextStatus,
        views_count: existingJob?.views_count ?? 0,
        published_at:
          nextStatus === 'published'
            ? existingJob?.published_at || timestamp
            : existingJob?.published_at || null,
        created_at: existingJob?.created_at || timestamp,
        updated_at: timestamp,
        referred_by_id:
          jobData.referred_by_id !== undefined
            ? jobData.referred_by_id || null
            : existingJob?.referred_by_id || null,
        referrer_id:
          jobData.referred_by_id !== undefined
            ? jobData.referred_by_id || null
            : existingJob?.referrer_id || existingJob?.referred_by_id || null,
        referred_by_name:
          jobData.referred_by_name !== undefined
            ? jobData.referred_by_name || null
            : existingJob?.referred_by_name || null,
        referrer_name:
          jobData.referred_by_name !== undefined
            ? jobData.referred_by_name || null
            : existingJob?.referrer_name || existingJob?.referred_by_name || null,
        referred_by_email:
          jobData.referred_by_email !== undefined
            ? jobData.referred_by_email || null
            : existingJob?.referred_by_email || null,
        referral_commission_lkr:
          (jobData.referred_by_id !== undefined ? jobData.referred_by_id : existingJob?.referred_by_id)
            ? existingJob?.referral_commission_lkr ?? REFERRAL_REWARD_LKR
            : 0,
        referral_status: isReferralApproved
          ? 'approved'
          : nextStatus === 'rejected'
          ? 'rejected'
          : existingJob?.referral_status || null,
        rejection_reason: jobData.rejection_reason || existingJob?.rejection_reason || null,
        poster_url:
          jobData.poster_url !== undefined
            ? jobData.poster_url
            : jobData.image_url !== undefined
            ? jobData.image_url
            : existingJob?.poster_url || existingJob?.image_url || null,
        image_url:
          jobData.image_url !== undefined
            ? jobData.image_url
            : jobData.poster_url !== undefined
            ? jobData.poster_url
            : existingJob?.image_url || existingJob?.poster_url || null,
        is_verified:
          jobData.is_verified !== undefined
            ? Boolean(jobData.is_verified)
            : Boolean(existingJob?.is_verified),
        assignment_history: (() => {
          const prevHistory: JobAssignmentHistoryItem[] = Array.isArray(existingJob?.assignment_history)
            ? [...existingJob.assignment_history]
            : [];
          const prevRefId = existingJob?.referred_by_id || existingJob?.referrer_id || null;
          const prevRefName = existingJob?.referred_by_name || existingJob?.referrer_name || null;
          const nextRefId =
            jobData.referred_by_id !== undefined ? jobData.referred_by_id || null : prevRefId;
          const nextRefName =
            jobData.referred_by_name !== undefined ? jobData.referred_by_name || null : prevRefName;
          if (jobData.referred_by_id !== undefined && prevRefId !== nextRefId) {
            let actor = 'admin';
            try {
              const raw = localStorage.getItem(STORAGE_KEYS.ADMIN_USER);
              if (raw) actor = (JSON.parse(raw) as AdminUser).username || 'admin';
            } catch {}
            prevHistory.unshift({
              action: !prevRefId && nextRefId ? 'assigned' : prevRefId && !nextRefId ? 'removed' : 'changed',
              previous_referrer_id: prevRefId,
              previous_referrer_name: prevRefName,
              new_referrer_id: nextRefId,
              new_referrer_name: nextRefName,
              assigned_by: actor,
              assigned_at: timestamp,
            });
          }
          return prevHistory;
        })(),
      };

      // Duplicate-Job Detection before accepting submission (unless explicitly cleared by Admin)
      let duplicateResult: DuplicateDetectionResult | null = null;
      const alreadyCleared =
        existingJob?.duplicate_review_status === 'cleared' || Boolean(jobData._forceClearDuplicate);
      if (!alreadyCleared && !jobData._skipDuplicateDetection) {
        const matchCheck = await detectLikelyDuplicateSubmission(
          {
            title: payload.title,
            company_name: payload.company_name,
            location_id: payload.location_id,
            location_name: payload.location_name,
            city: payload.city,
            additional_districts: payload.additional_districts,
            workplace_type: payload.workplace_type,
            description: payload.description,
            responsibilities: payload.responsibilities,
            requirements: payload.requirements,
            whatsapp_number: payload.whatsapp_number,
            contact_email: payload.contact_email,
            career_url: payload.career_url,
          },
          jobId
        );
        if (matchCheck.isDuplicate && matchCheck.matchedSnapshot) {
          duplicateResult = matchCheck;
          // Hold flagged duplicates in Pending Review; never publish flagged duplicates to public viewers
          payload.status = 'pending_approval';
          payload.published_at = null;
          payload.is_flagged_duplicate = true;
          payload.duplicate_review_status = 'pending_review';
          payload.duplicate_of_job_id = matchCheck.matchedSnapshot.id;
          payload.duplicate_match_score = matchCheck.score;
          payload.duplicate_match_reasons = matchCheck.reasons;
          payload.duplicate_matched_snapshot = matchCheck.matchedSnapshot;
          if (payload.referred_by_id) {
            payload.referral_status = 'pending';
          }
        } else if (existingJob?.is_flagged_duplicate) {
          payload.is_flagged_duplicate = existingJob.is_flagged_duplicate;
          payload.duplicate_review_status = existingJob.duplicate_review_status || null;
          payload.duplicate_of_job_id = existingJob.duplicate_of_job_id || null;
          payload.duplicate_match_score = existingJob.duplicate_match_score || null;
          payload.duplicate_match_reasons = existingJob.duplicate_match_reasons || [];
          payload.duplicate_matched_snapshot = existingJob.duplicate_matched_snapshot || null;
        }
      } else if (alreadyCleared) {
        payload.is_flagged_duplicate = false;
        payload.duplicate_review_status = 'cleared';
        payload.duplicate_of_job_id = existingJob?.duplicate_of_job_id || null;
        payload.duplicate_match_score = existingJob?.duplicate_match_score || null;
        payload.duplicate_match_reasons = existingJob?.duplicate_match_reasons || [];
        payload.duplicate_matched_snapshot = existingJob?.duplicate_matched_snapshot || null;
      }

      await setDoc(doc(db, 'jobs', jobId), payload);
      invalidatePublicCaches();
      await addActivityLog(
        'admin',
        duplicateResult
          ? `Flagged Likely Duplicate Vacancy for Admin Review (${duplicateResult.score}% match)`
          : id
          ? 'Updated Vacancy'
          : 'Created Vacancy',
        'job',
        payload.title,
        jobId
      );
      return {
        success: true,
        job: payload,
        duplicateDetected: Boolean(duplicateResult),
        duplicateMatch: duplicateResult,
      } as any;
    } catch (error: any) {
      handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.CREATE, `jobs/${jobId}`);
    }
  },

  async republishAdminJob(
    id: string,
    newDeadline: string
  ): Promise<{ success: boolean; job?: Job; error?: string }> {
    const cleanDeadline = String(newDeadline || '').trim().split('T')[0];
    if (!isFutureDeadlineDate(cleanDeadline)) {
      return {
        success: false,
        error: 'Please select a valid future expiry deadline date (after today) to republish this vacancy.',
      };
    }

    try {
      const existing = await this.getAdminJobById(id);
      if (!existing) {
        return { success: false, error: 'Vacancy not found in Firestore.' };
      }
      const nowIso = new Date().toISOString();
      const updated: Job = {
        ...existing,
        status: 'published',
        deadline: cleanDeadline,
        published_at: nowIso,
        featured: Boolean(existing.featured),
        salary_visible: Boolean(existing.salary_visible),
        created_at: existing.created_at || nowIso,
        updated_at: nowIso,
      };
      await setDoc(doc(db, 'jobs', id), updated);
      invalidatePublicCaches();
      await addActivityLog(
        'admin',
        `Republished Vacancy with New Expiry (${cleanDeadline})`,
        'job',
        existing.title,
        id
      );
      return { success: true, job: updated };
    } catch (error: any) {
      handleFirestoreError(error, OperationType.UPDATE, `jobs/${id}`);
    }
  },

  async bulkImportAdminJobs(
    rows: Array<Partial<Job> & { _duplicateAction?: 'skip' | 'import_draft' }>,
    targetStatus: 'draft' | 'pending_approval' = 'draft',
    onProgress?: (processed: number, total: number) => void
  ): Promise<{
    success: boolean;
    importedCount: number;
    skippedCount: number;
    batchCount: number;
    error?: string;
  }> {
    // Enforce strict non-publish safety rule: bulk imports NEVER publish automatically
    const safeStatus: 'draft' | 'pending_approval' =
      targetStatus === 'pending_approval' ? 'pending_approval' : 'draft';

    try {
      const [cats, locs] = await Promise.all([this.getCategories(), this.getLocations()]);
      const rowsToImport = rows.filter((r) => r._duplicateAction !== 'skip');
      const skippedCount = rows.length - rowsToImport.length;

      if (rowsToImport.length === 0) {
        return {
          success: true,
          importedCount: 0,
          skippedCount,
          batchCount: 0,
        };
      }

      const CHUNK_SIZE = 400; // Strictly within Firestore 500-operation batch limit
      let importedCount = 0;
      let batchCount = 0;
      const nowIso = new Date().toISOString();

      for (let i = 0; i < rowsToImport.length; i += CHUNK_SIZE) {
        const chunk = rowsToImport.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);

        chunk.forEach((rawRow, idx) => {
          const jobId = `job_imp_${Date.now()}_${i + idx}_${Math.random().toString(36).slice(2, 6)}`;
          const rawCat = String(rawRow.category_id || rawRow.category_slug || rawRow.category_name || '').trim().toLowerCase();
          const matchedCat =
            cats.find(
              (c) =>
                c.id.toLowerCase() === rawCat ||
                c.slug.toLowerCase() === rawCat ||
                c.name.toLowerCase() === rawCat
            ) ||
            cats[0] ||
            INITIAL_CATEGORIES[0];

          const rawLoc = String(rawRow.location_id || rawRow.location_slug || rawRow.location_name || '').trim().toLowerCase();
          const matchedLoc =
            locs.find(
              (l) =>
                l.id.toLowerCase() === rawLoc ||
                l.slug.toLowerCase() === rawLoc ||
                l.name.toLowerCase() === rawLoc
            ) ||
            locs[0] ||
            SRI_LANKA_DISTRICTS[0];

          const cleanTitle = String(rawRow.title || 'Untitled Vacancy').trim().slice(0, 200);
          const cleanCompany = String(rawRow.company_name || 'Hiring Company').trim().slice(0, 200);
          const cleanDescription = String(rawRow.description || cleanTitle).trim().slice(0, 10000);

          const validEmpTypes = ['Full-Time', 'Part-Time', 'Contract', 'Internship', 'Temporary'];
          const empType = validEmpTypes.includes(String(rawRow.employment_type || ''))
            ? (rawRow.employment_type as Job['employment_type'])
            : 'Full-Time';

          const validWorkplaces = ['On-site', 'Remote', 'Hybrid'];
          const workplaceType = validWorkplaces.includes(String(rawRow.workplace_type || ''))
            ? (rawRow.workplace_type as Job['workplace_type'])
            : 'On-site';

          const slug = `${cleanTitle
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '')
            .slice(0, 170)}-${Date.now().toString().slice(-4)}${idx}`;

          const rowStatus: 'draft' | 'pending_approval' =
            rawRow._duplicateAction === 'import_draft' ? 'draft' : safeStatus;

          const payload: Job = {
            id: jobId,
            title: cleanTitle,
            slug,
            company_name: cleanCompany,
            company_logo_url: null,
            category_id: matchedCat.id,
            category_name: matchedCat.name,
            category_slug: matchedCat.slug,
            location_id: matchedLoc.id,
            location_name: matchedLoc.name,
            location_slug: matchedLoc.slug,
            location_province: matchedLoc.province,
            employment_type: empType,
            workplace_type: workplaceType,
            salary_min:
              rawRow.salary_min !== undefined && rawRow.salary_min !== null && Number(rawRow.salary_min) > 0
                ? Number(rawRow.salary_min)
                : null,
            salary_max:
              rawRow.salary_max !== undefined && rawRow.salary_max !== null && Number(rawRow.salary_max) > 0
                ? Number(rawRow.salary_max)
                : null,
            salary_currency: String(rawRow.salary_currency || 'LKR').slice(0, 16),
            salary_visible:
              rawRow.salary_visible !== undefined ? Boolean(rawRow.salary_visible) : true,
            description: cleanDescription,
            responsibilities: String(rawRow.responsibilities || '').slice(0, 8000),
            requirements: String(rawRow.requirements || '').slice(0, 8000),
            experience_level: String(rawRow.experience_level || 'Mid Level').slice(0, 120),
            application_method: String(rawRow.application_method || 'whatsapp').slice(0, 32),
            career_url: rawRow.career_url ? String(rawRow.career_url).slice(0, 1000) : null,
            whatsapp_number: rawRow.whatsapp_number
              ? String(rawRow.whatsapp_number).slice(0, 64)
              : null,
            contact_email: rawRow.contact_email
              ? String(rawRow.contact_email).slice(0, 254)
              : null,
            external_instructions: rawRow.external_instructions
              ? String(rawRow.external_instructions).slice(0, 2000)
              : null,
            deadline: rawRow.deadline ? String(rawRow.deadline).trim().split('T')[0].slice(0, 64) : null,
            featured: Boolean(rawRow.featured),
            status: rowStatus,
            views_count: 0,
            published_at: null,
            created_at: nowIso,
            updated_at: nowIso,
            referred_by_id: null,
            referred_by_name: null,
            referred_by_email: null,
            referral_commission_lkr: 0,
            referral_status: null,
            rejection_reason: null,
            poster_url: null,
          };

          batch.set(doc(db, 'jobs', jobId), payload);
        });

        await batch.commit();
        invalidatePublicCaches();
        importedCount += chunk.length;
        batchCount += 1;
        if (onProgress) {
          onProgress(importedCount, rowsToImport.length);
        }
      }

      await addActivityLog(
        'admin',
        `Bulk Imported ${importedCount} Vacancies as ${safeStatus === 'draft' ? 'Draft' : 'Pending Review'}`,
        'job_bulk_import',
        `Imported: ${importedCount}, Skipped Duplicates: ${skippedCount}, Batches: ${batchCount}`
      );

      return {
        success: true,
        importedCount,
        skippedCount,
        batchCount,
      };
    } catch (error: any) {
      return {
        success: false,
        importedCount: 0,
        skippedCount: 0,
        batchCount: 0,
        error: error?.message || 'Failed to execute batched Firestore import.',
      };
    }
  },

  async deleteAdminJob(id: string): Promise<boolean> {
    try {
      const existing = await this.getAdminJobById(id);
      await deleteDoc(doc(db, 'jobs', id));
      invalidatePublicCaches();
      await addActivityLog('admin', 'Deleted Vacancy', 'job', existing?.title || id, id);
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `jobs/${id}`);
    }
  },

  async toggleAdminJobFeatured(id: string, current: boolean): Promise<boolean> {
    try {
      const existing = await this.getAdminJobById(id);
      if (!existing) return false;
      const updated: Job = {
        ...existing,
        featured: !current,
        salary_visible: Boolean(existing.salary_visible),
        updated_at: new Date().toISOString(),
      };
      await setDoc(doc(db, 'jobs', id), updated);
      invalidatePublicCaches();
      await addActivityLog(
        'admin',
        !current ? 'Featured Job' : 'Unfeatured Job',
        'job',
        existing.title,
        id
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `jobs/${id}`);
    }
  },

  async toggleAdminJobVerified(id: string, current: boolean): Promise<boolean> {
    try {
      const existing = await this.getAdminJobById(id);
      if (!existing) return false;
      const updated: Job = {
        ...existing,
        is_verified: !current,
        featured: Boolean(existing.featured),
        salary_visible: Boolean(existing.salary_visible),
        updated_at: new Date().toISOString(),
      };
      await setDoc(doc(db, 'jobs', id), updated);
      invalidatePublicCaches();
      await addActivityLog(
        'admin',
        !current ? 'Marked Job as Verified' : 'Unmarked Job as Verified',
        'job',
        existing.title,
        id
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `jobs/${id}`);
    }
  },

  async updateAdminJobStatus(id: string, newStatus: string): Promise<boolean> {
    try {
      const existing = await this.getAdminJobById(id);
      if (!existing) return false;
      const referralStatus =
        existing.referred_by_id && newStatus === 'published'
          ? 'approved'
          : existing.referred_by_id && newStatus === 'rejected'
          ? 'rejected'
          : existing.referral_status || null;

      const updated: Job = {
        ...existing,
        status: newStatus as any,
        referral_status: referralStatus,
        published_at:
          newStatus === 'published' ? existing.published_at || new Date().toISOString() : existing.published_at,
        featured: Boolean(existing.featured),
        salary_visible: Boolean(existing.salary_visible),
        updated_at: new Date().toISOString(),
      };
      await setDoc(doc(db, 'jobs', id), updated);
      invalidatePublicCaches();
      await addActivityLog(
        'admin',
        `Changed Job Status to ${newStatus}`,
        'job',
        existing.title,
        id
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `jobs/${id}`);
    }
  },

  async duplicateAdminJob(id: string): Promise<Job | null> {
    const source = await this.getAdminJobById(id);
    if (!source) return null;
    const { id: _id, referred_by_id: _refId, referred_by_name: _refName, referred_by_email: _refEmail, ...data } = source;
    const copy = await this.saveAdminJob(null, {
      ...data,
      title: `${source.title} (Copy)`,
      status: 'draft',
      featured: false,
      published_at: null,
      views_count: 0,
    });
    return copy.job || null;
  },

  // ----------------------------------------------------
  // REFERRER CRM & 500 LKR REWARD WORKFLOW
  // ----------------------------------------------------
  async submitReferrerJob(
    referrer: AdminUser,
    jobData: any
  ): Promise<{ success: boolean; job?: Job; error?: string }> {
    const timestamp = new Date().toISOString();
    const jobId = `job_ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const cats = await this.getCategories();
    const cat = cats.find((c) => c.id === jobData.category_id) || cats[0] || INITIAL_CATEGORIES[0];
    const workplaceType = jobData.workplace_type || 'On-site';
    const isOnlineNoDistrict =
      jobData.location_id === 'online' ||
      (workplaceType === 'Remote' && (!jobData.location_id || jobData.location_id === 'online' || jobData.location_id === 'all'));
    const loc = isOnlineNoDistrict
      ? null
      : SRI_LANKA_DISTRICTS.find((l) => l.id === jobData.location_id) || SRI_LANKA_DISTRICTS[0];

    const rawAdditional: string[] = Array.isArray(jobData.additional_districts)
      ? jobData.additional_districts.filter(Boolean)
      : [];
    const additionalIds: string[] = [];
    const additionalNames: string[] = [];
    rawAdditional.forEach((dIdOrName) => {
      const m = SRI_LANKA_DISTRICTS.find(
        (l) =>
          l.id === dIdOrName ||
          l.slug === dIdOrName ||
          l.name.toLowerCase() === String(dIdOrName).toLowerCase()
      );
      if (m && (!loc || m.id !== loc.id) && !additionalIds.includes(m.id)) {
        additionalIds.push(m.id);
        additionalNames.push(m.name);
      }
    });
    const isAllIsland = Boolean(jobData.is_all_island) || additionalIds.length >= 24;
    const cleanCity = jobData.city ? String(jobData.city).trim().slice(0, 120) : null;

    const slug = `${String(jobData.title || 'job')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 180)}-${Date.now().toString().slice(-5)}`;

    let normalizedWhatsApp: string | null = null;
    if (jobData.whatsapp_number && String(jobData.whatsapp_number).trim()) {
      const waCheck = normalizeSriLankanWhatsApp(String(jobData.whatsapp_number));
      if (!waCheck.valid || !waCheck.e164) {
        return { success: false, error: waCheck.error || 'Invalid Sri Lankan WhatsApp number.' };
      }
      normalizedWhatsApp = waCheck.e164;
    }

    const cleanDescription = String(jobData.description || '').trim().slice(0, 10000);
    const cleanResponsibilities = String(jobData.responsibilities || '').trim().slice(0, 8000);
    const cleanRequirements = String(jobData.requirements || '').trim().slice(0, 8000);
    const cleanEmail = jobData.contact_email ? String(jobData.contact_email).trim().slice(0, 254) : null;
    const cleanCareerUrl = jobData.career_url ? String(jobData.career_url).trim().slice(0, 1000) : null;

    if (!normalizedWhatsApp && !cleanEmail && !cleanCareerUrl) {
      return {
        success: false,
        error: 'Provide at least one candidate application channel (WhatsApp number, HR Email, or Application URL).',
      };
    }

    const payload: Job = {
      id: jobId,
      title: String(jobData.title || '').trim().slice(0, 200),
      slug,
      company_name: String(jobData.company_name || '').trim().slice(0, 200),
      company_logo_url: null,
      category_id: cat.id,
      category_name: cat.name,
      category_slug: cat.slug,
      location_id: isOnlineNoDistrict ? 'online' : loc!.id,
      location_name: isOnlineNoDistrict ? 'Online / All Districts' : loc!.name,
      location_slug: isOnlineNoDistrict ? 'online' : loc!.slug,
      location_province: isOnlineNoDistrict ? 'Online / Remote' : loc!.province,
      city: cleanCity,
      additional_districts: additionalIds,
      additional_district_names: additionalNames,
      is_all_island: isAllIsland,
      employment_type: jobData.employment_type || 'Full-Time',
      workplace_type: workplaceType,
      salary_min: jobData.salary_min ? Number(jobData.salary_min) : null,
      salary_max: jobData.salary_max ? Number(jobData.salary_max) : null,
      salary_currency: 'LKR',
      salary_visible: Boolean(jobData.salary_visible),
      description: cleanDescription,
      responsibilities: cleanResponsibilities,
      requirements: cleanRequirements,
      experience_level: String(jobData.experience_level || 'Mid Level').slice(0, 120),
      application_method: jobData.application_method || (normalizedWhatsApp ? 'whatsapp' : cleanEmail ? 'email' : 'portal'),
      career_url: cleanCareerUrl,
      whatsapp_number: normalizedWhatsApp,
      contact_email: cleanEmail,
      external_instructions: null,
      deadline: jobData.deadline ? String(jobData.deadline).slice(0, 64) : null,
      featured: false,
      status: 'pending_approval',
      views_count: 0,
      published_at: null,
      created_at: timestamp,
      updated_at: timestamp,
      referred_by_id: referrer.id,
      referrer_id: referrer.id,
      referred_by_name: referrer.full_name,
      referrer_name: referrer.full_name,
      referred_by_email: referrer.email,
      referral_commission_lkr: REFERRAL_REWARD_LKR,
      referral_status: 'pending',
      rejection_reason: null,
      poster_url: jobData.image_url || jobData.poster_url || null,
      image_url: jobData.image_url || jobData.poster_url || null,
      is_verified: false, // Only Admins can mark jobs as verified
    };

    try {
      // Compare with existing Pending and Published jobs before accepting referrer submission
      const matchCheck = await detectLikelyDuplicateSubmission(
        {
          title: payload.title,
          company_name: payload.company_name,
          location_id: payload.location_id,
          location_name: payload.location_name,
          city: payload.city,
          additional_districts: payload.additional_districts,
          workplace_type: payload.workplace_type,
          description: payload.description,
          responsibilities: payload.responsibilities,
          requirements: payload.requirements,
          whatsapp_number:
            payload.whatsapp_number ||
            (jobData.application_whatsapp ? String(jobData.application_whatsapp) : null),
          contact_email:
            payload.contact_email ||
            (jobData.application_email ? String(jobData.application_email) : null),
          career_url:
            payload.career_url ||
            (jobData.application_url ? String(jobData.application_url) : null),
        },
        jobId
      );

      if (matchCheck.isDuplicate && matchCheck.matchedSnapshot) {
        payload.status = 'pending_approval';
        payload.referral_status = 'pending';
        payload.is_flagged_duplicate = true;
        payload.duplicate_review_status = 'pending_review';
        payload.duplicate_of_job_id = matchCheck.matchedSnapshot.id;
        payload.duplicate_match_score = matchCheck.score;
        payload.duplicate_match_reasons = matchCheck.reasons;
        payload.duplicate_matched_snapshot = matchCheck.matchedSnapshot;
      }

      await setDoc(doc(db, 'jobs', jobId), payload);
      invalidatePublicCaches();
      await addActivityLog(
        referrer.username,
        matchCheck.isDuplicate
          ? `Submitted Referral Job (Flagged as Likely Duplicate ${matchCheck.score}% for Admin Review)`
          : 'Submitted Referral Job for Approval',
        'referral_job',
        `${payload.title} (${payload.company_name})`,
        jobId
      );
      return {
        success: true,
        job: payload,
        duplicateDetected: Boolean(matchCheck.isDuplicate),
        duplicateMatch: matchCheck.isDuplicate ? matchCheck : null,
      } as any;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `jobs/${jobId}`);
    }
  },

  async resolveJobDuplicateReview(
    jobId: string,
    resolution: 'confirm_duplicate' | 'mark_not_duplicate' | 'mark_not_duplicate_and_publish'
  ): Promise<{ success: boolean; job?: Job; error?: string }> {
    try {
      const existing = await this.getAdminJobById(jobId);
      if (!existing) return { success: false, error: 'Job not found.' };
      const now = new Date().toISOString();

      if (resolution === 'confirm_duplicate') {
        // Cancel/reject the new submission and keep the original job and its referrer assignment completely unchanged
        const rejectedJob: Job = {
          ...existing,
          status: 'rejected',
          referral_status: existing.referred_by_id || existing.referrer_id ? 'rejected' : null,
          is_flagged_duplicate: true,
          duplicate_review_status: 'confirmed_duplicate',
          rejection_reason:
            'Cancelled by Admin: Confirmed duplicate of an existing job listing. Original job and original referrer attribution remain unchanged.',
          featured: Boolean(existing.featured),
          salary_visible: Boolean(existing.salary_visible),
          updated_at: now,
        };
        await setDoc(doc(db, 'jobs', jobId), rejectedJob);
        invalidatePublicCaches();
        await addActivityLog(
          'admin',
          'Confirmed Duplicate Job — Cancelled New Submission & Kept Original Unchanged',
          'duplicate_review',
          `${existing.title} (${existing.company_name}) matched with ${existing.duplicate_matched_snapshot?.title || existing.duplicate_of_job_id}`,
          jobId
        );
        return { success: true, job: rejectedJob };
      }

      const publishNow = resolution === 'mark_not_duplicate_and_publish';
      const isAlreadyPaidAd =
        existing.ad_type === 'paid' &&
        existing.ad_payment_status === 'paid' &&
        existing.commission_status === 'credited';

      const clearedJob: Job = {
        ...existing,
        status: publishNow ? 'published' : existing.status === 'rejected' ? 'pending_approval' : existing.status,
        referral_status: publishNow
          ? existing.referred_by_id || existing.referrer_id
            ? 'approved'
            : existing.referral_status || null
          : existing.referred_by_id || existing.referrer_id
          ? 'pending'
          : existing.referral_status || null,
        is_flagged_duplicate: false,
        duplicate_review_status: 'cleared',
        rejection_reason: null,
        ad_type: existing.ad_type || 'free',
        ad_payment_status: existing.ad_payment_status || 'not_applicable',
        commission_status: isAlreadyPaidAd
          ? 'credited'
          : existing.ad_type === 'paid'
          ? 'pending_payment'
          : 'not_eligible',
        published_at: publishNow ? existing.published_at || now : existing.published_at || null,
        featured: Boolean(existing.featured),
        salary_visible: Boolean(existing.salary_visible),
        updated_at: now,
      };

      await setDoc(doc(db, 'jobs', jobId), clearedJob);
      invalidatePublicCaches();
      await addActivityLog(
        'admin',
        publishNow
          ? 'Marked Not a Duplicate & Published Job (Assigned to Submitter)'
          : 'Marked Not a Duplicate — Cleared Flag & Continued Normal Workflow',
        'duplicate_review',
        `${existing.title} (${existing.company_name}) assigned to ${existing.referred_by_name || existing.referrer_name || 'submitter'}`,
        jobId
      );
      return { success: true, job: clearedJob };
    } catch (error: any) {
      handleFirestoreError(error, OperationType.UPDATE, `jobs/${jobId}`);
    }
  },

  async resolveAdRequestDuplicateReview(
    requestId: string,
    resolution: 'confirm_duplicate' | 'mark_not_duplicate'
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const existing = await this.getAdminRequestById(requestId);
      if (!existing) return { success: false, error: 'Submission not found.' };
      const req = existing.request;

      if (resolution === 'confirm_duplicate') {
        await this.updateAdminRequest(requestId, {
          status: 'cancelled',
          referral_status: req.referrer_id ? 'rejected' : null,
          is_flagged_duplicate: true,
          duplicate_review_status: 'confirmed_duplicate',
          internal_notes: `${req.internal_notes ? req.internal_notes + ' | ' : ''}Cancelled by Admin: Confirmed duplicate of existing job listing (${req.duplicate_matched_snapshot?.title || req.duplicate_of_job_id}). Original job and original referrer kept unchanged.`,
        });
        await addActivityLog(
          'admin',
          'Confirmed Duplicate Ad Submission — Cancelled New & Kept Original Unchanged',
          'duplicate_review',
          `${req.job_title} (${req.employer_name})`,
          requestId
        );
        return { success: true };
      }

      await this.updateAdminRequest(requestId, {
        is_flagged_duplicate: false,
        duplicate_review_status: 'cleared',
      });
      await addActivityLog(
        'admin',
        'Marked Ad Submission Not a Duplicate — Cleared Flag',
        'duplicate_review',
        `${req.job_title} (${req.employer_name})`,
        requestId
      );
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message || 'Failed to resolve duplicate review.' };
    }
  },

  async approveReferrerJob(jobId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const existing = await this.getAdminJobById(jobId);
      if (!existing) return { success: false, error: 'Job not found' };
      const now = new Date().toISOString();
      // Publishing or approving a vacancy defaults to Free Advertisement (Rs. 0 commission).
      // Rs. 500 is ONLY credited when Admin explicitly marks Advertisement Type = Paid and Payment Status = Paid.
      const isAlreadyPaidAd = existing.ad_type === 'paid' && existing.ad_payment_status === 'paid' && existing.commission_status === 'credited';
      const updated: Job = {
        ...existing,
        status: 'published',
        referral_status: 'approved',
        is_flagged_duplicate: false,
        duplicate_review_status: existing.is_flagged_duplicate ? 'cleared' : existing.duplicate_review_status || null,
        ad_type: existing.ad_type || 'free',
        ad_payment_status: existing.ad_payment_status || 'not_applicable',
        commission_status: isAlreadyPaidAd ? 'credited' : existing.ad_type === 'paid' ? 'pending_payment' : 'not_eligible',
        commission_amount_lkr: isAlreadyPaidAd ? existing.commission_amount_lkr || 500 : 0,
        referral_commission_lkr: isAlreadyPaidAd ? existing.commission_amount_lkr || 500 : 0,
        published_at: existing.published_at || now,
        featured: Boolean(existing.featured),
        salary_visible: Boolean(existing.salary_visible),
        updated_at: now,
      };
      await setDoc(doc(db, 'jobs', jobId), updated);
      invalidatePublicCaches();
      await addActivityLog(
        'admin',
        'Approved Referrer Job (Free Ad - Rs. 0 until Paid Ad Confirmed)',
        'referral_job',
        `${existing.title} by ${existing.referred_by_name || 'Referrer'}`,
        jobId
      );
      return { success: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `jobs/${jobId}`);
    }
  },

  async rejectReferrerJob(jobId: string, reason?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const existing = await this.getAdminJobById(jobId);
      if (!existing) return { success: false, error: 'Job not found' };
      const updated: Job = {
        ...existing,
        status: 'rejected',
        referral_status: 'rejected',
        rejection_reason: reason ? reason.slice(0, 1000) : 'Did not meet verification criteria.',
        featured: Boolean(existing.featured),
        salary_visible: Boolean(existing.salary_visible),
        updated_at: new Date().toISOString(),
      };
      await setDoc(doc(db, 'jobs', jobId), updated);
      invalidatePublicCaches();
      await addActivityLog(
        'admin',
        'Rejected Referrer Job',
        'referral_job',
        `${existing.title} (${updated.rejection_reason})`,
        jobId
      );
      return { success: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `jobs/${jobId}`);
    }
  },

  // ----------------------------------------------------
  // REFERRAL LINKS, CLICK TRACKING & COMMISSION POLICY (Firestore)
  // ----------------------------------------------------
  async getReferralPolicy(): Promise<ReferralPolicySettings> {
    try {
      const data = await fetchDocWithFallback('settings', 'referral_policy', 5000);
      if (data) {
        return {
          id: 'referral_policy',
          earnings_enabled: Boolean(data.earnings_enabled),
          commission_rate_lkr: Math.max(0, Number(data.commission_rate_lkr) || 0),
          qualifying_event:
            data.qualifying_event === 'paid_package_only' ? 'paid_package_only' : 'job_approved',
          updated_at: data.updated_at || new Date().toISOString(),
          updated_by: data.updated_by || null,
        };
      }
    } catch {
      // Fallback to default disabled policy
    }
    return DEFAULT_REFERRAL_POLICY;
  },

  async saveReferralPolicy(
    policy: {
      earnings_enabled: boolean;
      commission_rate_lkr: number;
      qualifying_event: 'job_approved' | 'paid_package_only';
    },
    actorUsername = 'admin'
  ): Promise<{ success: boolean; policy?: ReferralPolicySettings; error?: string }> {
    const cleanRate = Math.max(0, Math.round(Number(policy.commission_rate_lkr) || 0));
    const payload: ReferralPolicySettings = {
      id: 'referral_policy',
      earnings_enabled: Boolean(policy.earnings_enabled),
      commission_rate_lkr: cleanRate,
      qualifying_event:
        policy.qualifying_event === 'paid_package_only' ? 'paid_package_only' : 'job_approved',
      updated_at: new Date().toISOString(),
      updated_by: actorUsername.slice(0, 120),
    };
    try {
      await setDoc(doc(db, 'settings', 'referral_policy'), payload);
      await addActivityLog(
        actorUsername,
        payload.earnings_enabled
          ? `Enabled Referral Commission Policy (Rs. ${payload.commission_rate_lkr} LKR)`
          : 'Disabled Referral Commission Policy',
        'referral_policy',
        `Qualifying Event: ${payload.qualifying_event}`,
        'referral_policy'
      );
      return { success: true, policy: payload };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/referral_policy');
    }
  },

  async createReferralLink(
    referrer: AdminUser,
    campaignName?: string,
    customCode?: string
  ): Promise<{ success: boolean; link?: ReferralLink; error?: string }> {
    if (!referrer || !referrer.id) {
      return { success: false, error: 'You must be signed in as a Referrer to create a link.' };
    }

    const cleanCampaign =
      (campaignName || '').trim().slice(0, 160) || 'Employer Job Submission Campaign';

    let code = '';
    if (customCode && customCode.trim()) {
      code = customCode
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .toUpperCase()
        .slice(0, 32);
      if (code.length < 4) {
        return {
          success: false,
          error: 'Custom referral code must be at least 4 alphanumeric characters.',
        };
      }
    } else {
      const userPrefix = (referrer.username || 'REF')
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .slice(0, 4);
      code = generateUniqueReferralCode(userPrefix || 'REF');
    }

    try {

      for (let attempt = 0; attempt < 5; attempt++) {
        const taken = await getDoc(doc(db, 'referral_codes', code));
        if (!taken.exists()) break;
        if (customCode && customCode.trim()) {
          return {
            success: false,
            error: `Referral code "${code}" is already in use. Please choose another code or leave blank to auto-generate.`,
          };
        }
        code = generateUniqueReferralCode('REF');
      }

      const now = new Date().toISOString();
      const linkId = `rlink_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const newLink: ReferralLink = {
        id: linkId,
        code,
        referrer_id: referrer.id,
        referrer_name: referrer.full_name || referrer.username,
        referrer_email: referrer.email,
        campaign_name: cleanCampaign,
        target_path: `/post-job?ref=${code}`,
        is_active: true,
        total_clicks: 0,
        unique_clicks: 0,
        submissions_count: 0,
        approved_count: 0,
        created_at: now,
        updated_at: now,
      };

      const batch = writeBatch(db);
      batch.set(doc(db, 'referral_links', linkId), newLink);
      batch.set(doc(db, 'referral_codes', code), referralCodeEntry(newLink));
      await batch.commit();
      await addActivityLog(
        referrer.username,
        'Created Referral Link',
        'referral_link',
        `${cleanCampaign} (?ref=${code})`,
        linkId
      );
      return { success: true, link: newLink };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to create referral link in Firebase.',
      };
    }
  },

  async toggleReferralLinkStatus(
    linkId: string,
    actorReferrerId: string | null,
    isActive: boolean,
    isAdminActor = false
  ): Promise<{ success: boolean; link?: ReferralLink; error?: string }> {
    try {
      const refDoc = doc(db, 'referral_links', linkId);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) {
        return { success: false, error: 'Referral link not found.' };
      }
      const existing = snap.data() as ReferralLink;
      if (!isAdminActor && existing.referrer_id !== actorReferrerId) {
        return { success: false, error: 'Unauthorized: You can only manage your own referral links.' };
      }

      const updated: ReferralLink = {
        ...existing,
        is_active: Boolean(isActive),
        created_at: existing.created_at,
        updated_at: new Date().toISOString(),
      };
      const batch = writeBatch(db);
      batch.set(refDoc, updated);
      batch.set(doc(db, 'referral_codes', updated.code.toUpperCase()), referralCodeEntry(updated));
      await batch.commit();
      return { success: true, link: updated };
    } catch (error: any) {
      return { success: false, error: error.message || 'Could not update link status.' };
    }
  },

  async validateAndRecordReferralClick(
    rawCode: string
  ): Promise<{ valid: boolean; link?: ReferralLink; error?: string }> {
    const cleanCode = String(rawCode || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .toUpperCase();
    if (!cleanCode || cleanCode.length < 3) {
      return { valid: false, error: 'Invalid referral code format.' };
    }

    try {
      const matchedLink = await findActiveReferralLink(cleanCode);
      if (!matchedLink) {
        return { valid: false, error: 'Referral link code not found or inactive.' };
      }

      // Persist validated attribution in sessionStorage as backup to React state
      try {
        sessionStorage.setItem(
          STORAGE_KEYS.ACTIVE_REFERRAL,
          JSON.stringify({
            link_id: matchedLink.id,
            code: matchedLink.code,
            campaign_name: matchedLink.campaign_name,
            referrer_id: matchedLink.referrer_id,
            referrer_name: matchedLink.referrer_name,
            referrer_email: matchedLink.referrer_email,
            recorded_at: new Date().toISOString(),
          })
        );
      } catch {
        // Ignore session storage errors
      }

      // Rate-limit duplicate click recording within the same browser session per link
      const sessionClickKey = `jobsmart_clicked_${matchedLink.id}`;
      const alreadyClickedInSession =
        typeof sessionStorage !== 'undefined' && sessionStorage.getItem(sessionClickKey) === '1';

      if (!alreadyClickedInSession) {
        const visitorHash = getOrCreateVisitorHash();
        const isUniqueVisitor = rememberOnce(`jobsmart_ref_seen_${matchedLink.id}`);

        const now = new Date();
        const isoNow = now.toISOString();
        const dateKey = isoNow.slice(0, 10); // YYYY-MM-DD
        const clickId = `rclick_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

        const clickRecord: ReferralClick = {
          id: clickId,
          referral_link_id: matchedLink.id,
          referral_code: matchedLink.code,
          referrer_id: matchedLink.referrer_id,
          visitor_hash: visitorHash,
          is_unique: isUniqueVisitor,
          date_key: dateKey,
          created_at: isoNow,
        };

        await setDoc(doc(db, 'referral_clicks', clickId), clickRecord);

        try {
          sessionStorage.setItem(sessionClickKey, '1');
        } catch {
          // Ignore
        }

        return { valid: true, link: matchedLink };
      }

      return { valid: true, link: matchedLink };
    } catch (error: any) {
      return { valid: false, error: error.message || 'Could not validate referral code.' };
    }
  },

  async resolveReferralAttribution(rawCode?: string | null): Promise<ReferralLink | null> {
    try {
      return rawCode ? await findActiveReferralLink(rawCode) : null;
    } catch {
      return null;
    }
  },

  async getReferrerDashboard(referrerId: string): Promise<{
    referrer: AdminUser | null;
    links: ReferralLink[];
    clicks: ReferralClick[];
    referredRequests: AdRequest[];
    jobs: Job[];
    payouts: ReferrerPayout[];
    policy: ReferralPolicySettings;
    stats: {
      totalLinks: number;
      activeLinks: number;
      totalClicks: number;
      uniqueClicks: number;
      conversionRate: number;
      totalSubmitted: number;
      approvedCount: number;
      pendingCount: number;
      rejectedCount: number;
      freeAdsCount: number;
      paidAdsCount: number;
      pendingCommissionsCount: number;
      pendingCommissionsLkr: number;
      totalEarnedLkr: number;
      totalPaidLkr: number;
      pendingPayoutLkr: number;
      availableBalanceLkr: number;
      ratePerReferralLkr: number;
      earningsEnabled: boolean;
    };
  }> {
    try {
      const [
        userData,
        linksDocs,
        clicksDocs,
        reqsDocs,
        jobsDocs,
        payoutsDocs,
        cats,
        policy,
      ] = await Promise.all([
        fetchDocWithFallback('admins', referrerId, 8000),
        fetchCollectionWithFallback('referral_links', { limit: 1000, timeoutMs: 12000, filters: [['referrer_id', referrerId]] }),
        fetchCollectionWithFallback('referral_clicks', { limit: 1000, timeoutMs: 12000, filters: [['referrer_id', referrerId]] }),
        fetchCollectionWithFallback('ad_requests', { limit: 1000, timeoutMs: 15000, filters: [['referrer_id', referrerId]] }),
        fetchCollectionWithFallback('jobs', { limit: 1000, timeoutMs: 15000, selectFields: ADMIN_JOB_LITE_FIELDS, filters: [['referred_by_id', referrerId]] }),
        fetchCollectionWithFallback('referrer_payouts', { limit: 1000, timeoutMs: 12000, filters: [['referrer_id', referrerId]] }),
        this.getCategories(),
        this.getReferralPolicy(),
      ]);

      const referrer = userData ? stripSensitiveUserFields(userData as AdminUser) : null;

      // Filter strictly to this Referrer's own links, clicks, employer submissions, and jobs
      const myLinks = linksDocs
        .map((d) => d.data as ReferralLink)
        .filter((l) => l.referrer_id === referrerId)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

      void syncReferralCodes(myLinks);

      const myLinkIds = new Set(myLinks.map((l) => l.id));

      const myClicks = clicksDocs
        .map((d) => d.data as ReferralClick)
        .filter((c) => c.referrer_id === referrerId || myLinkIds.has(c.referral_link_id))
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

      const myRequests = reqsDocs
        .map((d) => d.data as AdRequest)
        .filter(
          (r) =>
            r.referrer_id === referrerId ||
            (r.referral_link_id && myLinkIds.has(r.referral_link_id))
        )
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

      const myJobs = jobsDocs
        .map((d) => enrichJob(d.data, cats, SRI_LANKA_DISTRICTS))
        .filter((j) => j.referred_by_id === referrerId || j.referrer_id === referrerId)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

      const myPayouts = payoutsDocs
        .map((d) => {
          const p = d.data as ReferrerPayout;
          return {
            ...p,
            bank_branch: p.bank_branch || p.branch_name,
            bank_account_name: p.bank_account_name || p.account_holder,
            bank_account_no: p.bank_account_no || p.account_number,
          };
        })
        .filter((p) => p.referrer_id === referrerId || p.user_id === referrerId)
        .sort((a, b) => (b.requested_at || '').localeCompare(a.requested_at || ''));

      // Recompute accurate per-link stats from live clicks & attributed requests
      const enrichedLinks: ReferralLink[] = myLinks.map((link) => {
        const linkClicks = myClicks.filter((c) => c.referral_link_id === link.id);
        const linkUnique = new Set(linkClicks.map((c) => c.visitor_hash)).size;
        const linkReqs = myRequests.filter(
          (r) => r.referral_link_id === link.id || r.referral_code === link.code
        );
        const linkApproved = linkReqs.filter(
          (r) =>
            r.status === 'approved' ||
            r.status === 'completed' ||
            r.referral_status === 'approved'
        ).length;

        return {
          ...link,
          total_clicks: Math.max(link.total_clicks || 0, linkClicks.length),
          unique_clicks: Math.max(link.unique_clicks || 0, linkUnique),
          submissions_count: linkReqs.length,
          approved_count: linkApproved,
        };
      });

      const totalClicks = myClicks.length;
      const uniqueClicks = new Set(myClicks.map((c) => c.visitor_hash)).size;

      // Combine attributed employer AdRequests + direct Jobs (avoid double counting converted jobs)
      const convertedJobIds = new Set(
        myRequests.map((r) => r.published_job_id).filter(Boolean) as string[]
      );
      const standaloneJobs = myJobs.filter((j) => !convertedJobIds.has(j.id));

      const approvedReqs = myRequests.filter(
        (r) =>
          r.status === 'approved' ||
          r.status === 'completed' ||
          r.referral_status === 'approved'
      );
      const approvedReqCount = approvedReqs.length;
      const pendingReqCount = myRequests.filter(
        (r) =>
          r.status !== 'approved' &&
          r.status !== 'completed' &&
          r.status !== 'rejected' &&
          r.status !== 'cancelled' &&
          r.referral_status !== 'approved' &&
          r.referral_status !== 'rejected'
      ).length;
      const rejectedReqCount = myRequests.filter(
        (r) =>
          r.status === 'rejected' ||
          r.status === 'cancelled' ||
          r.referral_status === 'rejected'
      ).length;

      const approvedStandaloneJobsList = standaloneJobs.filter(
        (j) => j.status === 'published' || j.referral_status === 'approved'
      );
      const approvedStandaloneJobs = approvedStandaloneJobsList.length;
      const pendingStandaloneJobs = standaloneJobs.filter(
        (j) => j.status === 'pending_approval'
      ).length;
      const rejectedStandaloneJobs = standaloneJobs.filter(
        (j) => j.status === 'rejected' || j.referral_status === 'rejected'
      ).length;

      const totalSubmitted = myRequests.length + standaloneJobs.length;
      const approvedCount = approvedReqCount + approvedStandaloneJobs;
      const pendingCount = pendingReqCount + pendingStandaloneJobs;
      const rejectedCount = rejectedReqCount + rejectedStandaloneJobs;

      const conversionRate =
        uniqueClicks > 0
          ? Math.min(100, Math.round((myRequests.length / uniqueClicks) * 1000) / 10)
          : totalClicks > 0
          ? Math.min(100, Math.round((myRequests.length / totalClicks) * 1000) / 10)
          : 0;

      // Strict Paid-Ad-Only Rs. 500 Commission Rule:
      // All existing & newly published vacancies are treated as Free (Rs. 0) unless Admin marks ad_type === 'paid', ad_payment_status === 'paid', and commission_status === 'credited'.
      let paidAdsCount = 0;
      let freeAdsCount = 0;
      let pendingCommissionsCount = 0;
      let totalEarnedFromConfirmedPaidAds = 0;

      const evaluateItemForCommission = (
        adType?: 'free' | 'paid',
        payStatus?: string,
        commStatus?: string,
        commAmount?: number
      ) => {
        if (adType === 'paid' && payStatus === 'paid' && commStatus === 'credited') {
          paidAdsCount += 1;
          totalEarnedFromConfirmedPaidAds += commAmount && commAmount > 0 ? commAmount : 500;
        } else if (adType === 'paid' && commStatus !== 'reversed') {
          pendingCommissionsCount += 1;
        } else {
          freeAdsCount += 1;
        }
      };

      // Check all myJobs and non-converted myRequests
      myJobs.forEach((j) => {
        if (j.status === 'published' || j.referral_status === 'approved' || j.ad_type === 'paid') {
          evaluateItemForCommission(
            j.ad_type,
            j.ad_payment_status,
            j.commission_status,
            j.commission_amount_lkr
          );
        }
      });

      myRequests
        .filter((r) => !r.published_job_id || !myJobs.some((j) => j.id === r.published_job_id))
        .forEach((r) => {
          if (
            r.status === 'approved' ||
            r.status === 'completed' ||
            r.referral_status === 'approved' ||
            r.ad_type === 'paid'
          ) {
            evaluateItemForCommission(
              r.ad_type,
              r.ad_payment_status,
              r.commission_status,
              r.commission_amount_lkr
            );
          }
        });

      const activeRate = 500;
      const pendingCommissionsLkr = pendingCommissionsCount * activeRate;
      const totalEarnedLkr = totalEarnedFromConfirmedPaidAds;
      const totalPaidLkr = myPayouts
        .filter((p) => p.status === 'paid')
        .reduce((acc, p) => acc + (p.amount_lkr || 0), 0);
      // Reserve/lock balance for all active non-rejected, non-paid withdrawal requests
      const pendingPayoutLkr = myPayouts
        .filter(
          (p) =>
            p.status === 'pending' ||
            p.status === 'under_review' ||
            p.status === 'approved' ||
            p.status === 'processing'
        )
        .reduce((acc, p) => acc + (p.amount_lkr || 0), 0);
      const availableBalanceLkr = Math.max(0, totalEarnedLkr - totalPaidLkr - pendingPayoutLkr);

      // Strip internal Admin-only duplicate matching details before returning to Referrer Portal
      const sanitizedRequestsForReferrer: AdRequest[] = myRequests.map((r) => ({
        ...r,
        duplicate_matched_snapshot: null,
        duplicate_match_reasons: [],
        duplicate_match_score: null,
        duplicate_of_job_id: null,
      }));
      const sanitizedJobsForReferrer: Job[] = standaloneJobs.map((j) => ({
        ...j,
        duplicate_matched_snapshot: null,
        duplicate_match_reasons: [],
        duplicate_match_score: null,
        duplicate_of_job_id: null,
      }));

      return {
        referrer,
        links: enrichedLinks,
        clicks: myClicks,
        referredRequests: sanitizedRequestsForReferrer,
        jobs: sanitizedJobsForReferrer,
        payouts: myPayouts,
        policy: {
          ...policy,
          earnings_enabled: true,
          commission_rate_lkr: activeRate,
        },
        stats: {
          totalLinks: enrichedLinks.length,
          activeLinks: enrichedLinks.filter((l) => l.is_active).length,
          totalClicks,
          uniqueClicks,
          conversionRate,
          totalSubmitted,
          approvedCount,
          pendingCount,
          rejectedCount,
          freeAdsCount,
          paidAdsCount,
          pendingCommissionsCount,
          pendingCommissionsLkr,
          totalEarnedLkr,
          totalPaidLkr,
          pendingPayoutLkr,
          availableBalanceLkr,
          ratePerReferralLkr: activeRate,
          earningsEnabled: true,
        },
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `referrer_dashboard/${referrerId}`);
    }
  },

  async getAdminReferralsAnalytics(): Promise<{
    referrers: AdminUser[];
    links: ReferralLink[];
    clicks: ReferralClick[];
    referredRequests: AdRequest[];
    referredJobs: Job[];
    payouts: ReferrerPayout[];
    policy: ReferralPolicySettings;
  }> {
    try {
      const [
        usersDocs,
        linksDocs,
        clicksDocs,
        reqsDocs,
        jobsDocs,
        payoutsDocs,
        cats,
        policy,
      ] = await Promise.all([
        fetchCollectionWithFallback('admins', { limit: 1000, timeoutMs: 12000 }),
        fetchCollectionWithFallback('referral_links', { limit: 1000, timeoutMs: 12000 }),
        fetchCollectionWithFallback('referral_clicks', { limit: 1000, timeoutMs: 12000 }),
        fetchCollectionWithFallback('ad_requests', { limit: 1000, timeoutMs: 15000 }),
        fetchCollectionWithFallback('jobs', { limit: 1000, timeoutMs: 15000, selectFields: ADMIN_JOB_LITE_FIELDS }),
        fetchCollectionWithFallback('referrer_payouts', { limit: 1000, timeoutMs: 12000 }),
        this.getCategories(),
        this.getReferralPolicy(),
      ]);

      const referrers = usersDocs
        .map((d) => d.data as AdminUser)
        .filter((u) => u.role === 'referrer')
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

      const clicks = clicksDocs
        .map((d) => d.data as ReferralClick)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

      const allRequests = reqsDocs
        .map((d) => d.data as AdRequest)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

      const referredRequests = allRequests.filter(
        (r) => Boolean(r.referrer_id) || Boolean(r.referral_link_id) || Boolean(r.referral_code)
      );

      const rawLinks = linksDocs
        .map((d) => d.data as ReferralLink)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
      void syncReferralCodes(rawLinks);

      const links: ReferralLink[] = rawLinks.map((link) => {
        const linkClicks = clicks.filter((c) => c.referral_link_id === link.id);
        const linkUnique = new Set(linkClicks.map((c) => c.visitor_hash)).size;
        const linkReqs = referredRequests.filter(
          (r) => r.referral_link_id === link.id || r.referral_code === link.code
        );
        const linkApproved = linkReqs.filter(
          (r) =>
            r.status === 'approved' ||
            r.status === 'completed' ||
            r.referral_status === 'approved'
        ).length;
        return {
          ...link,
          total_clicks: Math.max(link.total_clicks || 0, linkClicks.length),
          unique_clicks: Math.max(link.unique_clicks || 0, linkUnique),
          submissions_count: linkReqs.length,
          approved_count: linkApproved,
        };
      });

      const referredJobs = jobsDocs
        .map((d) => enrichJob(d.data, cats, SRI_LANKA_DISTRICTS))
        .filter(
          (j) =>
            Boolean(j.referrer_id) ||
            Boolean(j.referred_by_id) ||
            j.status === 'pending_approval'
        )
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

      const payouts = payoutsDocs
        .map((d) => {
          const p = d.data as ReferrerPayout;
          return {
            ...p,
            bank_branch: p.bank_branch || p.branch_name,
            bank_account_name: p.bank_account_name || p.account_holder,
            bank_account_no: p.bank_account_no || p.account_number,
          };
        })
        .sort((a, b) => (b.requested_at || '').localeCompare(a.requested_at || ''));

      return {
        referrers,
        links,
        clicks,
        referredRequests,
        referredJobs,
        payouts,
        policy: {
          ...policy,
          earnings_enabled: true,
          commission_rate_lkr: 500,
        },
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admin_referrals_analytics');
    }
  },

  async updateReferrerBankDetails(
    referrerId: string,
    bankData: {
      bank_name: string;
      branch_name?: string;
      account_holder?: string;
      account_number?: string;
      bank_branch?: string;
      bank_account_name?: string;
      bank_account_no?: string;
      phone?: string;
    }
  ): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
    try {
      const refDoc = doc(db, 'admins', referrerId);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) return { success: false, error: 'Referrer profile not found.' };

      const existing = snap.data() as AdminUser;
      const branch = (bankData.bank_branch || bankData.branch_name || '').trim().slice(0, 120);
      const holder = (bankData.bank_account_name || bankData.account_holder || '').trim().slice(0, 200);
      const accNo = (bankData.bank_account_no || bankData.account_number || '').trim().slice(0, 64);

      const updated: AdminUser = {
        ...existing,
        bank_name: bankData.bank_name.trim().slice(0, 120),
        branch_name: branch,
        account_holder: holder,
        account_number: accNo,
        bank_branch: branch,
        bank_account_name: holder,
        bank_account_no: accNo,
        phone: bankData.phone ? bankData.phone.trim().slice(0, 64) : existing.phone || null,
        updated_at: new Date().toISOString(),
      };
      await saveAccountRecord(referrerId, updated);
      localStorage.setItem(STORAGE_KEYS.REFERRER_USER, JSON.stringify(stripSensitiveUserFields(updated)));
      await addActivityLog(
        updated.username,
        'Updated Referrer Bank Details',
        'referrer_bank',
        `${updated.bank_name} (${branch})`,
        referrerId
      );
      return { success: true, user: updated };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `admins/${referrerId}`);
    }
  },

  async requestReferrerPayout(
    referrerId: string,
    requestedAmountLkr?: number
  ): Promise<{ success: boolean; payout?: ReferrerPayout; error?: string }> {
    return this.requestUserWithdrawal({
      userId: referrerId,
      userRole: 'referrer',
      amountLkr: requestedAmountLkr,
    });
  },

  async getAdminReferrerPayouts(): Promise<ReferrerPayout[]> {
    try {
      const docs = await fetchCollectionWithFallback('referrer_payouts', { limit: 1000, timeoutMs: 12000 });
      return docs
        .map((d) => {
          const p = d.data as ReferrerPayout;
          return {
            ...p,
            bank_branch: p.bank_branch || p.branch_name,
            bank_account_name: p.bank_account_name || p.account_holder,
            bank_account_no: p.bank_account_no || p.account_number,
          };
        })
        .sort((a, b) => (b.requested_at || '').localeCompare(a.requested_at || ''));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'referrer_payouts');
    }
  },

  async processReferrerPayout(
    payoutId: string,
    status: WithdrawalStatus,
    paymentReference: string,
    notes?: string,
    receiptUrl?: string
  ): Promise<{ success: boolean; error?: string }> {
    return this.processAdminWithdrawalRequest({
      payoutId,
      status,
      paymentReference,
      notes,
      receiptUrl,
    });
  },

  // ----------------------------------------------------
  // ADMIN DASHBOARD & METRICS
  // ----------------------------------------------------
  async getAdminMetrics(): Promise<any> {
    try {
      const [jobsDocs, reqsDocs, logsDocs, cats, usersDocs, contactsDocs, reportsDocs, payoutsDocs] = await Promise.all([
        fetchCollectionWithFallback('jobs', { limit: 1000, timeoutMs: 15000, selectFields: JOB_ANALYTICS_FIELDS }),
        fetchCollectionWithFallback('ad_requests', { limit: 1000, timeoutMs: 15000 }),
        fetchCollectionWithFallback('activity_logs', { limit: 500, timeoutMs: 12000 }),
        this.getCategories(),
        fetchCollectionWithFallback('admins', { limit: 500, timeoutMs: 12000 }),
        fetchCollectionWithFallback('company_contacts', { limit: 1000, timeoutMs: 12000 }),
        fetchCollectionWithFallback('agent_call_reports', { limit: 1000, timeoutMs: 12000 }),
        fetchCollectionWithFallback('referrer_payouts', { limit: 1000, timeoutMs: 12000 }),
      ]);

      const allJobs = jobsDocs
        .map((d) => enrichJob(d.data, cats, SRI_LANKA_DISTRICTS))
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

      const requests = reqsDocs
        .map((d) => d.data as AdRequest)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

      const activityLogs = logsDocs
        .map((d) => d.data as ActivityLog)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

      const allUsers = usersDocs.map((d) => d.data as AdminUser);
      const allContacts = contactsDocs.map((d) => d.data as CompanyContact);
      const allReports = reportsDocs.map((d) => d.data as AgentCallReport);
      const allPayouts = payoutsDocs.map((d) => d.data as ReferrerPayout);

      const totalJobs = allJobs.length;
      const publishedJobs = allJobs.filter((j) => j.status === 'published').length;
      const draftJobs = allJobs.filter((j) => j.status === 'draft').length;
      const pendingReferralJobs = allJobs.filter((j) => j.status === 'pending_approval').length;
      const expiredJobs = allJobs.filter((j) => j.status === 'expired').length;
      const paidAdvertisements =
        allJobs.filter((j) => j.ad_type === 'paid' && j.ad_payment_status === 'paid').length +
        requests.filter((r) => !r.published_job_id && r.ad_type === 'paid' && r.ad_payment_status === 'paid').length;
      const freeAdvertisements = Math.max(0, publishedJobs - paidAdvertisements);

      const totalRequests = requests.length;
      const pendingRequests = requests.filter((r) => r.status === 'pending_review').length;
      const posterDesignRequests = requests.filter(
        (r) => !r.has_poster && r.status !== 'completed' && r.status !== 'rejected'
      ).length;
      const inProgressRequests = requests.filter((r) => r.status === 'in_progress').length;
      const completedRequests = requests.filter((r) => r.status === 'completed').length;
      const unpaidRequests = requests.filter((r) => r.payment_status === 'unpaid').length;

      // Call Centre & Finance Summary Metrics
      const activeAgents = allUsers.filter((u) => u.role === 'call_agent' && u.is_active && (u.account_status || 'active') === 'active').length;
      const totalAgents = allUsers.filter((u) => u.role === 'call_agent').length;
      const totalReferrers = allUsers.filter((u) => u.role === 'referrer').length;
      const assignedContacts = allContacts.filter((c) => c.assignment_status !== 'unassigned').length;
      const unassignedContacts = allContacts.filter((c) => c.assignment_status === 'unassigned').length;
      const callsCompleted = allReports.length;
      const confirmedConversions = allReports.filter((r) => r.conversion_status === 'confirmed').length;
      const pendingWithdrawalsCount = allPayouts.filter((p) => p.status !== 'paid' && p.status !== 'rejected').length;
      const pendingWithdrawalsLkr = allPayouts
        .filter((p) => p.status !== 'paid' && p.status !== 'rejected')
        .reduce((sum, p) => sum + (p.amount_lkr || 0), 0);
      const completedWithdrawalsLkr = allPayouts
        .filter((p) => p.status === 'paid')
        .reduce((sum, p) => sum + (p.amount_lkr || 0), 0);

      return {
        metrics: {
          totalJobs,
          publishedJobs,
          draftJobs,
          pendingReferralJobs,
          expiredJobs,
          freeAdvertisements,
          paidAdvertisements,
          totalRequests,
          pendingRequests,
          posterDesignRequests,
          inProgressRequests,
          completedRequests,
          unpaidRequests,
          activeAgents,
          totalAgents,
          totalReferrers,
          assignedContacts,
          unassignedContacts,
          callsCompleted,
          confirmedConversions,
          pendingWithdrawalsCount,
          pendingWithdrawalsLkr,
          completedWithdrawalsLkr,
        },
        recentJobs: allJobs.slice(0, 5),
        recentRequests: requests.slice(0, 5),
        recentActivity: activityLogs.slice(0, 8),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admin_metrics');
    }
  },

  // ----------------------------------------------------
  // ADMIN REQUESTS
  // ----------------------------------------------------
  async getAdminRequests(params: {
    q?: string;
    status?: string;
    payment_status?: string;
    has_poster?: string;
    page?: number;
    limit?: number;
  } = {}): Promise<{ requests: AdRequest[]; pagination: { total: number; page: number; limit: number; totalPages: number } }> {
    let all: AdRequest[] = [];
    try {
      const docs = await fetchCollectionWithFallback('ad_requests', { limit: 1000, timeoutMs: 15000 });
      all = docs
        .map((d) => d.data as AdRequest)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
      void backfillRequestLookups(all);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'ad_requests');
    }

    let filtered = [...all];

    if (params.q && params.q.trim()) {
      const term = params.q.toLowerCase().trim();
      filtered = filtered.filter(
        (r) =>
          r.reference_no.toLowerCase().includes(term) ||
          r.employer_name.toLowerCase().includes(term) ||
          r.job_title.toLowerCase().includes(term) ||
          r.phone.includes(term)
      );
    }

    if (params.status && params.status !== 'all') {
      filtered = filtered.filter((r) => r.status === params.status);
    }

    if (params.payment_status && params.payment_status !== 'all') {
      filtered = filtered.filter((r) => r.payment_status === params.payment_status);
    }

    if (params.has_poster && params.has_poster !== 'all') {
      const val = parseInt(params.has_poster, 10);
      filtered = filtered.filter((r) => (r.has_poster ? 1 : 0) === val);
    }

    const page = params.page || 1;
    const limitVal = params.limit || 25;
    const total = filtered.length;
    const totalPages = Math.ceil(total / limitVal) || 1;
    const start = (page - 1) * limitVal;
    const paginated = filtered.slice(start, start + limitVal);

    return {
      requests: paginated,
      pagination: { total, page, limit: limitVal, totalPages },
    };
  },

  async getAdminRequestById(
    id: string
  ): Promise<{ request: AdRequest; files: AdRequestFile[]; posterVersions: PosterVersion[] } | null> {
    try {
      const reqData = await fetchDocWithFallback('ad_requests', id, 8000);
      if (!reqData) return null;
      const req = reqData as AdRequest;
      return {
        request: req,
        files: req.files || [],
        posterVersions: req.poster_versions || [],
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `ad_requests/${id}`);
    }
  },

  async updateAdminRequest(id: string, data: Partial<AdRequest>): Promise<boolean> {
    try {
      const existing = await this.getAdminRequestById(id);
      if (!existing) return false;

      let nextReferralStatus = data.referral_status ?? existing.request.referral_status ?? null;
      if (existing.request.referrer_id || existing.request.referral_link_id) {
        if (data.status === 'approved' || data.status === 'completed') {
          nextReferralStatus = 'approved';
        } else if (data.status === 'rejected' || data.status === 'cancelled') {
          nextReferralStatus = 'rejected';
        } else if (!nextReferralStatus) {
          nextReferralStatus = 'pending';
        }
      }

      const updated: AdRequest = {
        ...existing.request,
        ...data,
        referral_status: nextReferralStatus,
        created_at: existing.request.created_at,
        updated_at: new Date().toISOString(),
      };
      await setDoc(doc(db, 'ad_requests', id), updated);

      // Sync approved_count on referral_links if status changed to approved/completed
      if (
        updated.referral_link_id &&
        nextReferralStatus === 'approved' &&
        existing.request.referral_status !== 'approved'
      ) {
        try {
          const linkRef = doc(db, 'referral_links', updated.referral_link_id);
          const linkSnap = await getDoc(linkRef);
          if (linkSnap.exists()) {
            const linkData = linkSnap.data() as ReferralLink;
            await setDoc(linkRef, {
              ...linkData,
              approved_count: (linkData.approved_count || 0) + 1,
              created_at: linkData.created_at,
              updated_at: new Date().toISOString(),
            });
          }
        } catch {
          // Non-fatal counter update
        }
      }

      await addActivityLog(
        'admin',
        'Updated Ad Request',
        'request',
        updated.reference_no,
        id
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `ad_requests/${id}`);
    }
  },

  async uploadCompletedPoster(requestId: string, file: File, notes: string): Promise<boolean> {
    try {
      const existing = await this.getAdminRequestById(requestId);
      if (!existing) return false;
      const fileDataUrl = await fileToViewableDataUrl(file);
      if (!fileDataUrl) {
        throw new Error('Could not process uploaded poster file. Please upload a valid JPG, PNG, WebP, or PDF (under 700KB).');
      }
      const currentVersions = existing.posterVersions || [];
      const newVersion: PosterVersion = {
        id: `ver_${Date.now()}`,
        request_id: requestId,
        version_number: currentVersions.length + 1,
        file_path: file.name,
        file_url: fileDataUrl,
        notes: notes || null,
        created_by_user_id: auth.currentUser?.uid || 'admin',
        created_by_name: auth.currentUser?.email || 'Admin',
        created_at: new Date().toISOString(),
      };
      const updatedVersions = [...currentVersions, newVersion];
      await this.updateAdminRequest(requestId, {
        poster_versions: updatedVersions,
        status: 'ready_to_publish',
      });
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `ad_requests/${requestId}`);
    }
  },

  async attachFileToAdRequest(
    requestId: string,
    file: File,
    fileType: 'poster' | 'logo' | 'supporting' = 'poster',
    replaceFileId?: string
  ): Promise<boolean> {
    try {
      const existing = await this.getAdminRequestById(requestId);
      if (!existing) return false;
      const fileDataUrl = await fileToViewableDataUrl(file);
      if (!fileDataUrl) {
        throw new Error('Could not process the selected file. Please choose a valid image (JPG, PNG, WebP) or PDF under 700KB.');
      }

      const now = new Date().toISOString();
      const currentFiles = Array.isArray(existing.files) ? [...existing.files] : [];

      if (replaceFileId) {
        const idx = currentFiles.findIndex((f) => f.id === replaceFileId);
        if (idx !== -1) {
          currentFiles[idx] = {
            ...currentFiles[idx],
            original_filename: file.name.slice(0, 200),
            storage_filename: file.name.slice(0, 200),
            mime_type: file.type || 'image/jpeg',
            file_size: file.size,
            file_url: fileDataUrl,
          };
        } else {
          currentFiles.unshift({
            id: `file_${Date.now()}_${fileType}`,
            request_id: requestId,
            file_type: fileType,
            original_filename: file.name.slice(0, 200),
            storage_filename: file.name.slice(0, 200),
            mime_type: file.type || 'image/jpeg',
            file_size: file.size,
            file_url: fileDataUrl,
            created_at: now,
          });
        }
      } else {
        currentFiles.unshift({
          id: `file_${Date.now()}_${fileType}`,
          request_id: requestId,
          file_type: fileType,
          original_filename: file.name.slice(0, 200),
          storage_filename: file.name.slice(0, 200),
          mime_type: file.type || 'image/jpeg',
          file_size: file.size,
          file_url: fileDataUrl,
          created_at: now,
        });
      }

      await this.updateAdminRequest(requestId, {
        has_poster: fileType === 'poster' ? 1 : existing.request.has_poster,
        poster_url: null, // Stored inside files[].file_url to avoid duplicating base64 in Firestore
        files: currentFiles,
      });
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `ad_requests/${requestId}`);
    }
  },

  async convertRequestToJob(requestId: string): Promise<{ success: boolean; slug?: string; error?: string }> {
    try {
      const existing = await this.getAdminRequestById(requestId);
      if (!existing) return { success: false, error: 'Request not found' };
      const req = existing.request;

      const visualPosters = getRequestVisualPosters(req);
      const primaryPosterUrl =
        visualPosters.find((p) => p.type === 'poster' || p.type === 'completed_poster')?.url ||
        (isRealUploadedDataUrl(req.poster_url) ? req.poster_url : null);
      const logoUrl =
        visualPosters.find((p) => p.type === 'logo')?.url || null;

      const isOnlineReq =
        req.workplace_type === 'Remote' &&
        (!req.location || req.location.toLowerCase().includes('online'));
      const locMatch = isOnlineReq
        ? null
        : SRI_LANKA_DISTRICTS.find(
            (l) => l.name.toLowerCase() === (req.location || '').toLowerCase() || l.id === req.location
          ) || SRI_LANKA_DISTRICTS[0];
      const cats = await this.getCategories();
      const catMatch = cats.find((c) => c.id === req.category_id) || cats[0] || INITIAL_CATEGORIES[0];

      const policy = await this.getReferralPolicy();
      const commissionLkr =
        req.referrer_id && policy.earnings_enabled ? policy.commission_rate_lkr : 0;

      const saved = await this.saveAdminJob(null, {
        title: req.job_title,
        company_name: req.employer_name,
        company_logo_url: logoUrl,
        poster_url: primaryPosterUrl,
        image_url: primaryPosterUrl,
        is_verified: false,
        category_id: catMatch.id,
        location_id: isOnlineReq ? 'online' : locMatch!.id,
        city: req.city || null,
        additional_districts: req.additional_districts || [],
        is_all_island: Boolean(req.is_all_island),
        employment_type: req.employment_type || 'Full-Time',
        workplace_type: req.workplace_type || 'On-site',
        salary_min: null,
        salary_max: null,
        salary_currency: 'LKR',
        salary_visible: false,
        description: req.job_description,
        responsibilities: req.responsibilities || '',
        requirements: req.requirements || '',
        experience_level: req.experience_required || 'Mid Level',
        application_method: req.application_url ? 'portal' : req.poster_whatsapp ? 'whatsapp' : 'email',
        career_url: req.application_url || '',
        whatsapp_number: req.poster_whatsapp || req.phone || '',
        contact_email: req.poster_email || req.email || '',
        deadline: req.application_deadline || '',
        featured: req.package_type === 'featured_2400' || (!req.package_type && true),
        status: 'published',
        referred_by_id: req.referrer_id || null,
        referred_by_name: req.referrer_name || null,
        referred_by_email: req.referrer_email || null,
        referral_link_id: req.referral_link_id || null,
        referral_code: req.referral_code || null,
        referral_campaign_name: req.referral_campaign_name || null,
        referral_commission_lkr: commissionLkr,
        referral_status: req.referrer_id ? 'approved' : null,
        _forceClearDuplicate: true,
      });

      if (saved.success && saved.job) {
        await this.updateAdminRequest(requestId, {
          status: 'completed',
          referral_status: req.referrer_id ? 'approved' : null,
          referral_commission_lkr: commissionLkr,
          published_job_id: saved.job.id,
          is_flagged_duplicate: false,
          duplicate_review_status: req.is_flagged_duplicate ? 'cleared' : req.duplicate_review_status || null,
        });
        return { success: true, slug: saved.job.slug };
      }
      return { success: false, error: saved.error || 'Failed to publish job' };
    } catch (error: any) {
      return { success: false, error: error.message || 'Failed to convert request to job' };
    }
  },

  // ----------------------------------------------------
  // ADMIN CONTACT INQUIRIES
  // ----------------------------------------------------
  async getAdminContactMessages(): Promise<ContactMessage[]> {
    try {
      const docs = await fetchCollectionWithFallback('contact_messages', { limit: 1000, timeoutMs: 12000 });
      return docs
        .map((d) => d.data as ContactMessage)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'contact_messages');
    }
  },

  async updateAdminContactMessage(id: string, status: string): Promise<boolean> {
    try {
      const docRef = doc(db, 'contact_messages', id);
      const snap = await getDoc(docRef);
      if (!snap.exists()) return false;
      const existing = snap.data() as ContactMessage;
      await setDoc(docRef, {
        ...existing,
        status: status as any,
      });
      await addActivityLog(
        'admin',
        `Marked Inquiry ${status}`,
        'contact_message',
        existing.subject,
        id
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `contact_messages/${id}`);
    }
  },

  // ----------------------------------------------------
  // USER & ROLE MANAGEMENT (Super Admin & Admin Scoped)
  // ----------------------------------------------------
  async getCustomRoles(): Promise<CustomRole[]> {
    try {
      let docs: Array<{ id: string; data: any }> = [];
      try {
        const snap = await withTimeout(
          getDocs(query(collection(db, 'custom_roles'), limit(100))),
          6000,
          'Fetch custom_roles'
        );
        docs = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
      } catch (sdkErr) {
        console.warn('[Firestore] Custom roles SDK read failed/timed out, trying REST fallback:', sdkErr);
        docs = await restRunQuery('custom_roles', { limit: 100, timeoutMs: 5000 }).catch(() => []);
      }
      const roleMap = new Map<string, CustomRole>();
      DEFAULT_CUSTOM_ROLES.forEach((r) => roleMap.set(r.id, r));
      docs.forEach(({ data }) => {
        const r = data as CustomRole;
        if (r && r.id) {
          roleMap.set(r.id, r);
        }
      });
      return Array.from(roleMap.values());
    } catch (error) {
      console.warn('Fallback to DEFAULT_CUSTOM_ROLES:', error);
      return DEFAULT_CUSTOM_ROLES;
    }
  },

  async saveCustomRole(
    id: string | null,
    data: {
      name: string;
      slug?: string;
      portal: 'admin' | 'referrer' | 'staff001';
      description?: string;
      permissions: AdminPermissionKey[];
    }
  ): Promise<{ success: boolean; role?: CustomRole; error?: string }> {
    const cleanName = String(data.name || '').trim().slice(0, 120);
    if (!cleanName) {
      return { success: false, error: 'Role name is required.' };
    }

    const roles = await this.getCustomRoles();
    const existing = id ? roles.find((r) => r.id === id) : null;

    const cleanSlug = existing?.is_system
      ? existing.slug
      : (
          data.slug?.trim() ||
          cleanName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/(^_|_$)/g, '')
        ).slice(0, 80);

    if (!cleanSlug) {
      return { success: false, error: 'Valid role identifier is required.' };
    }

    const roleId = existing ? existing.id : `role_${cleanSlug}_${Date.now().toString().slice(-4)}`;
    const now = new Date().toISOString();

    const validPerms = Array.from(
      new Set(
        (data.permissions || []).filter((k) =>
          ALL_ADMIN_PERMISSIONS.some((p) => p.key === k)
        )
      )
    );
    if (data.portal === 'admin' && !validPerms.includes('dashboard')) {
      validPerms.unshift('dashboard');
    }

    const payload: CustomRole = {
      id: roleId,
      name: cleanName,
      slug: cleanSlug,
      portal: data.portal === 'referrer' ? 'referrer' : data.portal === 'staff001' ? 'staff001' : 'admin',
      description: String(data.description || '').trim().slice(0, 400),
      permissions: existing?.slug === 'super_admin'
        ? ALL_ADMIN_PERMISSIONS.map((p) => p.key)
        : validPerms,
      is_system: Boolean(existing?.is_system),
      created_at: existing?.created_at || now,
      updated_at: now,
    };

    try {
      await setDoc(doc(db, 'custom_roles', roleId), payload);

      // Sync role_name, portal_access, and permissions to accounts assigned to this role
      const usersSnap = await getDocs(collection(db, 'admins'));
      const matchingUsers = usersSnap.docs
        .map((d) => d.data() as AdminUser)
        .filter((u) => u.role === payload.slug || (existing && u.role === existing.slug));

      if (matchingUsers.length > 0) {
        await Promise.all(
          matchingUsers.map((u) =>
            saveAccountRecord(u.id, {
              ...u,
              role: payload.slug,
              role_name: payload.name,
              portal_access: payload.portal,
              permissions: payload.permissions,
              updated_at: now,
            }).catch(() => undefined)
          )
        );
      }

      await addActivityLog(
        'super_admin',
        id ? `Updated Role "${payload.name}"` : `Created New Role "${payload.name}"`,
        'role',
        `Portal: /${payload.portal} · Permissions: ${payload.permissions.join(', ') || 'referrer_crm'}`,
        roleId
      );
      return { success: true, role: payload };
    } catch (error) {
      handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.CREATE, `custom_roles/${roleId}`);
    }
  },

  async deleteCustomRole(roleId: string): Promise<{ success: boolean; error?: string }> {
    const roles = await this.getCustomRoles();
    const target = roles.find((r) => r.id === roleId);
    if (!target) return { success: false, error: 'Role not found.' };
    if (target.is_system) {
      return { success: false, error: 'System roles (Super Admin, Admin, Referrer) cannot be deleted, but you can rename or adjust custom roles.' };
    }
    try {
      await deleteDoc(doc(db, 'custom_roles', roleId));
      await addActivityLog('super_admin', `Deleted Custom Role "${target.name}"`, 'role', target.slug, roleId);
      return { success: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `custom_roles/${roleId}`);
    }
  },

  async updateUserRoleAndAccess(
    userId: string,
    data: {
      role: string;
      role_name?: string;
      portal_access: 'admin' | 'referrer' | 'staff001';
      permissions: AdminPermissionKey[];
    }
  ): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
    try {
      const userRef = doc(db, 'admins', userId);
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        return { success: false, error: 'User account not found.' };
      }
      const existing = snap.data() as AdminUser;
      const roles = await this.getCustomRoles();
      const matchedRole = roles.find((r) => r.slug === data.role || r.id === data.role);

      const cleanPerms = Array.from(
        new Set(
          (data.permissions || []).filter((k) =>
            ALL_ADMIN_PERMISSIONS.some((p) => p.key === k)
          )
        )
      );

      const updated: AdminUser = {
        ...existing,
        role: matchedRole ? matchedRole.slug : String(data.role || 'admin').slice(0, 80),
        role_name: matchedRole ? matchedRole.name : String(data.role_name || data.role || 'Admin').slice(0, 120),
        portal_access: data.portal_access === 'referrer' ? 'referrer' : data.portal_access === 'staff001' ? 'staff001' : 'admin',
        permissions:
          data.role === 'super_admin'
            ? ALL_ADMIN_PERMISSIONS.map((p) => p.key)
            : cleanPerms,
        updated_at: new Date().toISOString(),
      };

      await saveAccountRecord(userId, updated);
      await addActivityLog(
        'super_admin',
        `Updated Role & Permissions for ${updated.full_name}`,
        'user_access',
        `Role: ${updated.role_name || updated.role} · Modules: ${(updated.permissions || []).join(', ')}`,
        userId
      );
      return { success: true, user: updated };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `admins/${userId}`);
    }
  },

  async getAdminUsers(): Promise<AdminUser[]> {
    try {
      const docs = await fetchCollectionWithFallback('admins', { limit: 500, timeoutMs: 10000 });
      return docs
        .map((d) => stripSensitiveUserFields(d.data as AdminUser))
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admins');
    }
  },

  async createAdminUser(userData: any): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
    return this.saveUserAccount('super_admin', null, userData);
  },

  async saveUserAccount(
    actorRole: 'super_admin' | 'admin' | string,
    id: string | null,
    userData: Partial<AdminUser> & { password?: string }
  ): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
    const targetRole = String(userData.role || 'referrer').slice(0, 80);

    // Role Enforcement: Regular Admin can ONLY create/edit Referrer accounts
    if (actorRole !== 'super_admin' && targetRole !== 'referrer') {
      return {
        success: false,
        error: 'Only Super Admins can create or edit Admin / Custom Role accounts. Admins can manage Referrer accounts.',
      };
    }

    const roles = await this.getCustomRoles();
    const matchedRole = roles.find((r) => r.slug === targetRole || r.id === targetRole);

    let userId = id || '';
    let existing: AdminUser | null = null;
    if (id) {
      const snap = await getDoc(doc(db, 'admins', id));
      if (snap.exists()) existing = snap.data() as AdminUser;
    }

    const newPassword = String(userData.password || '').trim();
    const loginEmail = sanitizeInput(userData.email || '', 254).toLowerCase();
    if (!id) {
      if (newPassword.length < 8) {
        return { success: false, error: 'Please specify a password of at least 8 characters for the new login.' };
      }
      if (!loginEmail.includes('@')) {
        return { success: false, error: 'A valid email address is required for the new login.' };
      }
    } else if (existing && loginEmail && loginEmail !== existing.email.toLowerCase()) {
      return { success: false, error: 'The login email can only be changed in the Firebase console.' };
    }

    const effectivePerms =
      Array.isArray(userData.permissions) && userData.permissions.length > 0
        ? userData.permissions
        : matchedRole
        ? matchedRole.permissions
        : existing?.permissions || [];

    const now = new Date().toISOString();
    const record: AdminUser = {
      id: userId,
      username: sanitizeInput(userData.username || existing?.username || '', 120)
        .toLowerCase(),
      email: sanitizeInput(userData.email || existing?.email || '', 254)
        .toLowerCase(),
      full_name: sanitizeInput(userData.full_name || existing?.full_name || '', 200),
      role: matchedRole ? matchedRole.slug : targetRole,
      role_name: matchedRole ? matchedRole.name : userData.role_name || existing?.role_name || targetRole,
      portal_access: matchedRole
        ? matchedRole.portal
        : userData.portal_access || (targetRole === 'referrer' ? 'referrer' : 'admin'),
      permissions: effectivePerms,
      must_change_password: false,
      is_active: userData.is_active !== undefined ? Boolean(userData.is_active) : existing?.is_active ?? true,
      phone: userData.phone !== undefined ? sanitizeInput(userData.phone || '', 64) : existing?.phone || null,
      bank_name: userData.bank_name !== undefined ? userData.bank_name : existing?.bank_name || null,
      branch_name: userData.branch_name !== undefined ? userData.branch_name : existing?.branch_name || null,
      account_holder:
        userData.account_holder !== undefined ? userData.account_holder : existing?.account_holder || null,
      account_number:
        userData.account_number !== undefined ? userData.account_number : existing?.account_number || null,
      total_referrals_approved: existing?.total_referrals_approved ?? 0,
      total_earned_lkr: existing?.total_earned_lkr ?? 0,
      total_paid_lkr: existing?.total_paid_lkr ?? 0,
      created_at: existing?.created_at || now,
      updated_at: now,
    };

    try {
      if (!id) {
        try {
          userId = await createLoginForAccount(record.email, newPassword);
        } catch (error: any) {
          return { success: false, error: authErrorMessage(error) };
        }
        record.id = userId;
      }
      await saveAccountRecord(userId, record);
      if (id && newPassword) {
        // Another person's password cannot be set from the browser: send them a reset link instead
        await sendPasswordResetEmail(auth, record.email);
      }
      await addActivityLog(
        String(actorRole),
        id ? `Updated ${record.role_name || targetRole} Account` : `Created ${record.role_name || targetRole} Account`,
        'user',
        `${record.full_name} (@${record.username})`,
        userId
      );
      return { success: true, user: stripSensitiveUserFields(record) };
    } catch (error) {
      handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.CREATE, `admins/${userId}`);
    }
  },

  async toggleAdminUserStatus(userId: string, isActive: boolean): Promise<boolean> {
    try {
      const docRef = doc(db, 'admins', userId);
      const snap = await getDoc(docRef);
      if (!snap.exists()) return false;
      const existing = snap.data() as AdminUser;
      await saveAccountRecord(userId, {
        ...existing,
        is_active: Boolean(isActive),
        updated_at: new Date().toISOString(),
      });
      await addActivityLog(
        'admin',
        isActive ? 'Activated User Account' : 'Deactivated User Account',
        'user',
        existing.email,
        userId
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `admins/${userId}`);
    }
  },

  // ----------------------------------------------------
  // ADMIN ACTIVITY LOGS
  // ----------------------------------------------------
  async getAdminActivityLogs(
    page = 1,
    limitVal = 25
  ): Promise<{ logs: ActivityLog[]; total: number; totalPages: number }> {
    try {
      const docs = await fetchCollectionWithFallback('activity_logs', { limit: 1000, timeoutMs: 12000 });
      const all = docs
        .map((d) => d.data as ActivityLog)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
      const total = all.length;
      const totalPages = Math.ceil(total / limitVal) || 1;
      const start = (page - 1) * limitVal;
      return {
        logs: all.slice(start, start + limitVal),
        total,
        totalPages,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'activity_logs');
    }
  },

  // ----------------------------------------------------
  // PUBLIC CONTACT SUBMISSION (Anti-DDoS & SQLi/XSS Sanitized)
  // ----------------------------------------------------
  async submitContact(data: {
    full_name: string;
    email: string;
    phone?: string;
    subject: string;
    message: string;
  }): Promise<{ success: boolean; message: string }> {
    const rate = checkClientRateLimit('public_contact_submit', 5, 60 * 1000);
    if (!rate.allowed) {
      throw new Error(`Too many messages submitted. Please wait ${rate.retryAfterSec} seconds.`);
    }

    const combinedRaw = `${data.full_name} ${data.email} ${data.subject} ${data.message}`;
    const inj = detectMaliciousInjection(combinedRaw);
    if (inj.malicious) {
      await addActivityLog('security_waf', `Blocked Contact Form Injection (${inj.reason})`, 'security_alert');
      throw new Error('Security Firewall: Your submission contained disallowed script or SQL injection patterns.');
    }

    const id = 'msg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const payload: Record<string, any> = {
      id,
      full_name: sanitizeInput(data.full_name || '', 200),
      email: sanitizeInput(data.email || '', 254),
      subject: sanitizeInput(data.subject || '', 300),
      message: sanitizeInput(data.message || '', 5000),
      status: 'unread',
      created_at: new Date().toISOString(),
    };
    if (data.phone && data.phone.trim()) {
      payload.phone = sanitizeInput(data.phone, 64);
    }

    try {
      await setDoc(doc(db, 'contact_messages', id), payload);
      return {
        success: true,
        message: 'Thank you for reaching out. We will get back to you shortly.',
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `contact_messages/${id}`);
    }
  },

  // ----------------------------------------------------
  // PUBLIC AD REQUEST SUBMISSION (Submit Job Offer — Anti-DDoS & SQLi/XSS Sanitized)
  // ----------------------------------------------------
  async submitAdRequest(
    formData: FormData
  ): Promise<{ success: boolean; reference_no?: string; request?: AdRequest; error?: string }> {
    const rate = checkClientRateLimit('public_ad_request_submit', 6, 60 * 1000);
    if (!rate.allowed) {
      return {
        success: false,
        error: `Too many submissions detected. Please wait ${rate.retryAfterSec} seconds before submitting again.`,
      };
    }

    const rawCheckFields = [
      formData.get('employer_name'),
      formData.get('job_title'),
      formData.get('job_description'),
      formData.get('requirements'),
      formData.get('responsibilities'),
    ]
      .map((v) => String(v || ''))
      .join(' ');

    const inj = detectMaliciousInjection(rawCheckFields);
    if (inj.malicious) {
      await addActivityLog('security_waf', `Blocked Job Submission Injection (${inj.reason})`, 'security_alert');
      return {
        success: false,
        error: 'Security Firewall: Disallowed script or SQL injection patterns detected in submission.',
      };
    }
    const ref = generateSecureJobReference();
    const id = 'req_' + crypto.randomUUID().replace(/-/g, '');
    const now = new Date().toISOString();

    const rawPkgType = String(formData.get('package_type') || 'social_1000') as EmployerPackageType;
    const pkg = getEmployerPackage(rawPkgType);

    const uploadedFiles: AdRequestFile[] = [];
    let hasUploadedPosterFile = false;

    const singleFileKeys: Array<{ key: string; type: AdRequestFile['file_type'] }> = [
      { key: 'poster_file', type: 'poster' },
      { key: 'logo_file', type: 'logo' },
      { key: 'company_logo', type: 'logo' },
      { key: 'supporting_file', type: 'supporting' },
    ];

    for (const item of singleFileKeys) {
      const f = formData.get(item.key);
      if (f instanceof File && f.size > 0) {
        const dataUrl = await fileToViewableDataUrl(f);
        if (item.type === 'poster' && dataUrl) {
          hasUploadedPosterFile = true;
        }
        uploadedFiles.push({
          id: `file_${Date.now()}_${item.key}`,
          request_id: id,
          file_type: item.type,
          original_filename: f.name.slice(0, 200),
          storage_filename: f.name.slice(0, 200),
          mime_type: f.type || 'application/octet-stream',
          file_size: f.size,
          file_url: dataUrl,
          created_at: now,
        });
      }
    }

    const multiSupporting = formData.getAll('supporting_files');
    for (let idx = 0; idx < multiSupporting.length; idx++) {
      const sf = multiSupporting[idx];
      if (sf instanceof File && sf.size > 0) {
        const dataUrl = await fileToViewableDataUrl(sf);
        uploadedFiles.push({
          id: `file_${Date.now()}_supp_${idx}`,
          request_id: id,
          file_type: 'supporting',
          original_filename: sf.name.slice(0, 200),
          storage_filename: sf.name.slice(0, 200),
          mime_type: sf.type || 'application/octet-stream',
          file_size: sf.size,
          file_url: dataUrl,
          created_at: now,
        });
      }
    }

    const catId = (formData.get('category_id') as string) || null;
    const cats = await this.getCategories();
    const catObj = cats.find((c) => c.id === catId);

    const hasPosterVal =
      formData.get('has_poster') === 'true' ||
      formData.get('has_poster') === '1' ||
      hasUploadedPosterFile
        ? 1
        : 0;

    // Resolve Referral Link Attribution from FormData (validated against Firestore referral_links)
    let rawReferralCode = String(formData.get('referral_code') || '').trim();
    let rawReferralLinkId = String(formData.get('referral_link_id') || '').trim();
    if (!rawReferralCode && !rawReferralLinkId && typeof sessionStorage !== 'undefined') {
      try {
        const storedRef = sessionStorage.getItem(STORAGE_KEYS.ACTIVE_REFERRAL);
        if (storedRef) {
          const parsedRef = JSON.parse(storedRef);
          rawReferralCode = String(parsedRef.code || '').trim();
          rawReferralLinkId = String(parsedRef.link_id || '').trim();
        }
      } catch {
        // Ignore session storage parse error
      }
    }

    const validatedLink =
      rawReferralCode || rawReferralLinkId
        ? await this.resolveReferralAttribution(rawReferralCode)
        : null;

    const policy = validatedLink ? await this.getReferralPolicy() : DEFAULT_REFERRAL_POLICY;

    const rawWorkplace = String(formData.get('workplace_type') || 'On-site');
    const workplaceType: 'On-site' | 'Remote' | 'Hybrid' =
      rawWorkplace === 'Remote' || rawWorkplace === 'Hybrid' ? rawWorkplace : 'On-site';
    const rawLocation = String(formData.get('location') || '').trim();
    const resolvedLocation =
      rawLocation || (workplaceType === 'Remote' ? 'Online / All Districts' : 'Colombo');
    const cleanCity = formData.get('city')
      ? String(formData.get('city')).trim().slice(0, 120)
      : null;
    const isAllIsland =
      formData.get('is_all_island') === 'true' || formData.get('is_all_island') === '1';
    let additionalDistricts: string[] = [];
    const rawAddDistricts = formData.get('additional_districts');
    if (rawAddDistricts) {
      try {
        const parsed = JSON.parse(String(rawAddDistricts));
        if (Array.isArray(parsed)) {
          additionalDistricts = parsed.map((d) => String(d)).filter(Boolean);
        }
      } catch {
        additionalDistricts = String(rawAddDistricts)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }
    }

    const newRequest: AdRequest = {
      id,
      reference_no: ref,
      package_type: pkg.id,
      package_name: pkg.name.slice(0, 120),
      package_price_lkr: pkg.priceLkr,
      poster_url: null, // Stored once in files[].file_url to keep Firestore document lightweight
      employer_name: String(formData.get('employer_name') || 'Employer').trim().slice(0, 200),
      contact_person: String(formData.get('contact_person') || '').trim().slice(0, 200),
      email: String(formData.get('email') || '').trim().slice(0, 254),
      phone: String(formData.get('phone') || '').trim().slice(0, 64),
      job_title: String(formData.get('job_title') || 'Vacancy').trim().slice(0, 200),
      category_id: catId,
      category_name: catObj?.name || 'General',
      location: resolvedLocation.slice(0, 120),
      city: cleanCity,
      additional_districts: additionalDistricts,
      is_all_island: isAllIsland,
      workplace_type: workplaceType,
      employment_type: String(formData.get('employment_type') || 'Full-Time').slice(0, 64),
      salary_info: formData.get('salary_info') ? String(formData.get('salary_info')).slice(0, 200) : null,
      job_description: String(formData.get('job_description') || '').slice(0, 10000),
      responsibilities: formData.get('responsibilities')
        ? String(formData.get('responsibilities')).slice(0, 8000)
        : null,
      requirements: formData.get('requirements') ? String(formData.get('requirements')).slice(0, 8000) : null,
      experience_required: formData.get('experience_required')
        ? String(formData.get('experience_required')).slice(0, 200)
        : null,
      application_deadline: formData.get('application_deadline')
        ? String(formData.get('application_deadline')).slice(0, 64)
        : null,
      preferred_publish_date: formData.get('preferred_publish_date')
        ? String(formData.get('preferred_publish_date')).slice(0, 64)
        : null,
      application_url: formData.get('application_url')
        ? String(formData.get('application_url')).slice(0, 1000)
        : null,
      poster_whatsapp: formData.get('poster_whatsapp')
        ? String(formData.get('poster_whatsapp')).slice(0, 64)
        : null,
      poster_email: formData.get('poster_email') ? String(formData.get('poster_email')).slice(0, 254) : null,
      brand_colors: formData.get('brand_colors') ? String(formData.get('brand_colors')).slice(0, 200) : null,
      design_instructions: formData.get('design_instructions')
        ? String(formData.get('design_instructions')).slice(0, 4000)
        : null,
      additional_instructions: formData.get('additional_instructions')
        ? String(formData.get('additional_instructions')).slice(0, 4000)
        : null,
      terms_accepted: 1,
      status: pkg.priceLkr === 0 ? 'pending_review' : 'awaiting_payment',
      payment_status: pkg.priceLkr === 0 ? 'waived' : 'unpaid',
      payment_reference: null,
      payment_notes: `Selected Package: ${pkg.shortLabel} (${pkg.priceDisplay})`,
      assigned_to_user_id: null,
      internal_notes: validatedLink
        ? `Referred via Partner Link: ${validatedLink.campaign_name} (Code: ${validatedLink.code} · Referrer: ${validatedLink.referrer_name})`
        : null,
      has_poster: hasPosterVal,
      files: uploadedFiles,
      poster_versions: [],
      referral_link_id: validatedLink ? validatedLink.id : null,
      referral_code: validatedLink ? validatedLink.code : null,
      referral_campaign_name: validatedLink ? validatedLink.campaign_name : null,
      referrer_id: validatedLink ? validatedLink.referrer_id : null,
      referrer_name: validatedLink ? validatedLink.referrer_name : null,
      referrer_email: null,
      referral_status: validatedLink ? 'pending' : null,
      referral_commission_lkr:
        validatedLink && policy.earnings_enabled ? policy.commission_rate_lkr : 0,
      created_at: now,
      updated_at: now,
    };

    try {
      // Run normalized & similarity-based duplicate detection against existing Pending and Published jobs
      const dupCheck = await detectLikelyDuplicateSubmission(
        {
          title: newRequest.job_title,
          company_name: newRequest.employer_name,
          location_id: newRequest.location,
          location_name: newRequest.location,
          city: newRequest.city,
          additional_districts: newRequest.additional_districts,
          workplace_type: newRequest.workplace_type,
          description: newRequest.job_description,
          responsibilities: newRequest.responsibilities,
          requirements: newRequest.requirements,
          whatsapp_number: newRequest.poster_whatsapp || newRequest.phone,
          contact_email: newRequest.poster_email || newRequest.email,
          career_url: newRequest.application_url,
        },
        null,
        id
      );

      if (dupCheck.isDuplicate && dupCheck.matchedSnapshot) {
        newRequest.is_flagged_duplicate = true;
        newRequest.duplicate_review_status = 'pending_review';
        newRequest.duplicate_of_job_id = dupCheck.matchedSnapshot.id;
        newRequest.duplicate_match_score = dupCheck.score;
        newRequest.duplicate_match_reasons = dupCheck.reasons;
        newRequest.duplicate_matched_snapshot = dupCheck.matchedSnapshot;
      }

      const lookupIds = await requestLookupIds(ref, [
        newRequest.phone,
        newRequest.poster_whatsapp,
        newRequest.email,
      ]);
      const batch = writeBatch(db);
      batch.set(doc(db, 'ad_requests', id), newRequest);
      lookupIds.forEach((lookupId) =>
        batch.set(doc(db, 'request_lookup', lookupId), { request_id: id, created_at: now })
      );
      await batch.commit();

      knownRequestIds.set(normalizeJobReference(ref), id);
      saveSubmittedRefToLocal(ref, newRequest.phone, newRequest.email, id);
      return { success: true, reference_no: ref, request: newRequest };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `ad_requests/${id}`);
    }
  },

  // ----------------------------------------------------
  // UPGRADE EMPLOYER AD REQUEST PACKAGE (Free -> Rs. 1,000 or Rs. 2,400)
  // ----------------------------------------------------
  async upgradeAdRequestPackage(
    requestIdOrRef: string,
    targetPackageType: 'social_1000' | 'featured_2400',
    requestCustomPoster = true
  ): Promise<{ success: boolean; request?: AdRequest; error?: string }> {
    try {
      const pkg = getEmployerPackage(targetPackageType);
      let targetDoc: AdRequest | null = null;

      // Try by document ID first
      if (requestIdOrRef.startsWith('req_')) {
        const docData = await fetchDocWithFallback('ad_requests', requestIdOrRef, 7000);
        if (docData) {
          targetDoc = docData as AdRequest;
        }
      }

      // Otherwise use the reference saved on this device
      if (!targetDoc) {
        targetDoc = await findRequestByReference(requestIdOrRef);
      }

      if (!targetDoc) {
        return { success: false, error: 'Could not find the submitted job request to upgrade.' };
      }

      const changes: Partial<AdRequest> = {
        package_type: pkg.id,
        package_name: pkg.name.slice(0, 120),
        package_price_lkr: pkg.priceLkr,
        has_poster: requestCustomPoster ? 0 : targetDoc.has_poster,
        status: targetDoc.status === 'completed' ? 'completed' : 'awaiting_payment',
        payment_status: targetDoc.payment_status === 'paid' ? 'paid' : 'unpaid',
        payment_notes: `Upgraded to ${pkg.shortLabel} (${pkg.priceDisplay})`,
        updated_at: new Date().toISOString(),
      };

      await updateDoc(doc(db, 'ad_requests', targetDoc.id), changes as Record<string, any>);
      const updated: AdRequest = { ...targetDoc, ...changes };
      saveSubmittedRefToLocal(updated.reference_no, updated.phone, updated.email, updated.id);
      return { success: true, request: updated };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `ad_requests/${requestIdOrRef}`);
    }
  },

  // ----------------------------------------------------
  // PUBLIC TRACK AD REQUEST (Single & Multi-Submission Employer Lookup)
  // ----------------------------------------------------
  async trackRequest(ref: string, contact?: string): Promise<AdRequest | null> {
    try {
      return await findRequestByReference(ref, contact);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'ad_requests');
    }
  },

  async trackEmployerRequests(reference?: string, contact?: string): Promise<AdRequest[]> {
    try {
      if (reference?.trim()) {
        const found = await findRequestByReference(reference, contact);
        return found ? [found] : [];
      }
      const results = await Promise.all(
        getSavedEmployerRefs().map((r) => findRequestByReference(r.ref).catch(() => null))
      );
      return (results.filter(Boolean) as AdRequest[]).sort((a, b) =>
        (b.created_at || '').localeCompare(a.created_at || '')
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'ad_requests');
    }
  },

  // ------------------------------------------------------------------
  // FIRST-PARTY REAL-TIME DEDUPLICATED WEB ANALYTICS & QR CAMPAIGNS
  // ------------------------------------------------------------------
  async recordWebsiteVisit(currentPath = '/'): Promise<void> {
    if (typeof window === 'undefined') return;
    // Never track admin portal internal navigation as public visits
    if (currentPath.startsWith('/editme') || currentPath.startsWith('/admin')) return;

    try {
      const visitorHash = getOrCreateVisitorHash();
      const { dateKey, weekKey, monthKey, isoNow } = getAnalyticsDateKeys();
      const sourceInfo = detectTrafficSourceChannel();

      // 1. If visitor arrived via a QR Code parameter (?qr=CODE), record the QR scan
      const params = new URLSearchParams(window.location.search || '');
      const liveQrParam = (params.get('qr') || params.get('qrcode') || '').trim().toUpperCase();
      if (liveQrParam) {
        await this.recordQrScan(liveQrParam, currentPath);
      }

      // 2. If visitor arrived via a Referral Link (?ref=CODE) on any page, validate and record click
      const liveRefParam = (params.get('ref') || params.get('referral') || '').trim().toUpperCase();
      if (liveRefParam) {
        await this.validateAndRecordReferralClick(liveRefParam);
      }

      // 3. Throttle visit event recording to once per session per source/day so page refreshes don't spam events
      const sessionVisitKey = `jobsmart_visit_${dateKey}_${sourceInfo.channel}`;
      if (sessionStorage.getItem(sessionVisitKey) === '1') {
        return;
      }

      const alreadyVisitedToday = !rememberOnce(`jobsmart_visited_${dateKey}`);
      const alreadyVisitedEver = !rememberOnce('jobsmart_visited');

      const eventId = `ev_visit_${dateKey.replace(/-/g, '')}_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 6)}`;

      const eventRecord: AnalyticsEvent = {
        id: eventId,
        event_type: 'visit',
        visitor_hash: visitorHash,
        is_unique_daily: !alreadyVisitedToday,
        is_unique_entity: !alreadyVisitedEver,
        date_key: dateKey,
        week_key: weekKey,
        month_key: monthKey,
        source_channel: sourceInfo.channel,
        referrer_host: sourceInfo.referrerHost.slice(0, 250),
        path: currentPath.slice(0, 500),
        qr_code: sourceInfo.qrCode || null,
        referral_code: sourceInfo.refCode || null,
        created_at: isoNow,
      };

      await setDoc(doc(db, 'analytics_events', eventId), eventRecord);
      sessionStorage.setItem(sessionVisitKey, '1');
    } catch (err) {
      console.warn('Analytics visit tracking skipped:', err);
    }
  },

  async recordQrScan(rawCode: string, currentPath = '/'): Promise<void> {
    const cleanCode = String(rawCode || '').trim().toUpperCase();
    if (!cleanCode) return;

    try {
      const sessionScanKey = `jobsmart_qr_scanned_${cleanCode}`;
      if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(sessionScanKey) === '1') {
        return;
      }

      const visitorHash = getOrCreateVisitorHash();
      const { dateKey, weekKey, monthKey, isoNow } = getAnalyticsDateKeys();

      const qrSnap = await getDocs(
        query(
          collection(db, 'qr_campaigns'),
          where('code', '==', cleanCode),
          where('is_active', '==', true),
          limit(1)
        )
      );
      const matchedQr = qrSnap.empty ? undefined : (qrSnap.docs[0].data() as QrCampaign);
      const isUniqueVisitorScan = rememberOnce(`jobsmart_qr_${cleanCode}`);
      const isUniqueTodayScan = rememberOnce(`jobsmart_qr_${cleanCode}_${dateKey}`);

      const eventId = `ev_qr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const scanEvent: AnalyticsEvent = {
        id: eventId,
        event_type: 'qr_scan',
        visitor_hash: visitorHash,
        is_unique_daily: isUniqueTodayScan,
        is_unique_entity: isUniqueVisitorScan,
        date_key: dateKey,
        week_key: weekKey,
        month_key: monthKey,
        source_channel: 'qr_code',
        path: currentPath.slice(0, 500),
        qr_id: matchedQr?.id || null,
        qr_code: cleanCode,
        job_id: matchedQr?.job_id || null,
        job_title: matchedQr?.job_title || null,
        created_at: isoNow,
      };
      await setDoc(doc(db, 'analytics_events', eventId), scanEvent);

      if (matchedQr) {
        const uniqueStep = isUniqueVisitorScan ? 1 : 0;
        await updateDoc(doc(db, 'qr_campaigns', matchedQr.id), {
          total_scans: increment(1),
          unique_scans: increment(uniqueStep),
        });
        if (matchedQr.job_id) {
          await updateDoc(doc(db, 'jobs', matchedQr.job_id), {
            qr_scans_count: increment(1),
            unique_qr_scans_count: increment(uniqueStep),
          });
        }
      }

      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(sessionScanKey, '1');
      }
    } catch (err) {
      console.warn('QR scan tracking skipped:', err);
    }
  },

  async recordSearchTerm(
    rawQuery: string,
    categorySlug?: string,
    locationSlug?: string
  ): Promise<void> {
    if (typeof window === 'undefined') return;
    const parts: string[] = [];
    const cleanQ = String(rawQuery || '').trim().toLowerCase();
    if (cleanQ.length >= 2) parts.push(cleanQ);
    if (categorySlug && categorySlug !== 'all' && !cleanQ) {
      parts.push(`category:${categorySlug.toLowerCase()}`);
    }
    if (locationSlug && locationSlug !== 'all' && !cleanQ) {
      parts.push(`district:${locationSlug.toLowerCase()}`);
    }
    const normalizedTerm = parts.join(' · ').slice(0, 160);
    if (!normalizedTerm || normalizedTerm.length < 2) return;

    try {
      const visitorHash = getOrCreateVisitorHash();
      const { dateKey, weekKey, monthKey, isoNow } = getAnalyticsDateKeys();
      const dedupKey = `${dateKey}:${normalizedTerm}`;

      // Deduplicate identical search term by the same user on the same day
      const rawStored = localStorage.getItem(STORAGE_KEYS.SEARCHED_TERMS);
      const searchedSet: string[] = rawStored ? JSON.parse(rawStored) : [];
      if (searchedSet.includes(dedupKey)) {
        return;
      }

      const sourceInfo = detectTrafficSourceChannel();
      const eventId = `ev_search_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const searchEvent: AnalyticsEvent = {
        id: eventId,
        event_type: 'search',
        visitor_hash: visitorHash,
        is_unique_daily: true,
        is_unique_entity: true,
        date_key: dateKey,
        week_key: weekKey,
        month_key: monthKey,
        source_channel: sourceInfo.channel,
        search_term: normalizedTerm,
        path: window.location.pathname.slice(0, 500),
        created_at: isoNow,
      };

      await setDoc(doc(db, 'analytics_events', eventId), searchEvent);
      searchedSet.unshift(dedupKey);
      localStorage.setItem(STORAGE_KEYS.SEARCHED_TERMS, JSON.stringify(searchedSet.slice(0, 100)));
    } catch (err) {
      console.warn('Search term tracking skipped:', err);
    }
  },

  async recordJobView(job: Job): Promise<void> {
    if (typeof window === 'undefined' || !job || !job.id) return;
    try {
      const visitorHash = getOrCreateVisitorHash();
      const { dateKey, weekKey, monthKey, isoNow } = getAnalyticsDateKeys();

      // Strict per-user deduplication: same user viewing the same job repeatedly does NOT inflate unique views
      const rawViewed = localStorage.getItem(STORAGE_KEYS.VIEWED_JOBS);
      const viewedMap: Record<string, string> = rawViewed ? JSON.parse(rawViewed) : {};
      if (viewedMap[job.id]) {
        return;
      }

      const sourceInfo = detectTrafficSourceChannel();
      const eventId = `ev_jview_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const viewEvent: AnalyticsEvent = {
        id: eventId,
        event_type: 'job_view',
        visitor_hash: visitorHash,
        is_unique_daily: true,
        is_unique_entity: true,
        date_key: dateKey,
        week_key: weekKey,
        month_key: monthKey,
        source_channel: sourceInfo.channel,
        job_id: job.id,
        job_title: job.title.slice(0, 200),
        job_company: job.company_name.slice(0, 200),
        qr_code: sourceInfo.qrCode || null,
        referral_code: sourceInfo.refCode || null,
        path: `/jobs/${job.slug}`.slice(0, 500),
        created_at: isoNow,
      };
      await setDoc(doc(db, 'analytics_events', eventId), viewEvent);

      await updateDoc(doc(db, 'jobs', job.id), {
        views_count: increment(1),
        unique_views_count: increment(1),
        referral_visits_count: increment(sourceInfo.channel === 'referral_link' ? 1 : 0),
      });

      viewedMap[job.id] = isoNow;
      localStorage.setItem(STORAGE_KEYS.VIEWED_JOBS, JSON.stringify(viewedMap));
    } catch (err) {
      console.warn('Job view tracking skipped:', err);
    }
  },

  async recordJobApplyClick(
    job: Job,
    applyChannel: 'whatsapp' | 'email' | 'portal'
  ): Promise<void> {
    if (typeof window === 'undefined' || !job || !job.id) return;
    try {
      const visitorHash = getOrCreateVisitorHash();
      const { dateKey, weekKey, monthKey, isoNow } = getAnalyticsDateKeys();

      // Strict per-user deduplication per job for accurate CTR %
      const rawApplied = localStorage.getItem(STORAGE_KEYS.APPLIED_JOBS);
      const appliedMap: Record<string, string> = rawApplied ? JSON.parse(rawApplied) : {};
      if (appliedMap[job.id]) {
        return;
      }

      const sourceInfo = detectTrafficSourceChannel();
      const eventId = `ev_japply_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const applyEvent: AnalyticsEvent = {
        id: eventId,
        event_type: 'job_apply_click',
        visitor_hash: visitorHash,
        is_unique_daily: true,
        is_unique_entity: true,
        date_key: dateKey,
        week_key: weekKey,
        month_key: monthKey,
        source_channel: sourceInfo.channel,
        job_id: job.id,
        job_title: job.title.slice(0, 200),
        job_company: job.company_name.slice(0, 200),
        apply_channel: applyChannel,
        qr_code: sourceInfo.qrCode || null,
        referral_code: sourceInfo.refCode || null,
        path: `/jobs/${job.slug}`.slice(0, 500),
        created_at: isoNow,
      };
      await setDoc(doc(db, 'analytics_events', eventId), applyEvent);

      await updateDoc(doc(db, 'jobs', job.id), {
        apply_clicks_count: increment(1),
        unique_apply_clicks_count: increment(1),
      });

      appliedMap[job.id] = isoNow;
      localStorage.setItem(STORAGE_KEYS.APPLIED_JOBS, JSON.stringify(appliedMap));
    } catch (err) {
      console.warn('Job apply click tracking skipped:', err);
    }
  },

  async toggleJobAnalyticsSharing(
    jobId: string,
    target: 'submitter' | 'referrer' | 'both',
    enabled: boolean
  ): Promise<{ success: boolean; job?: Job; error?: string }> {
    try {
      const jobRef = doc(db, 'jobs', jobId);
      const snap = await getDoc(jobRef);
      if (!snap.exists()) {
        return { success: false, error: 'Job vacancy not found.' };
      }

      const currentJob = snap.data() as Job;
      const nowIso = new Date().toISOString();

      const nextShareSubmitter =
        target === 'submitter' || target === 'both'
          ? Boolean(enabled)
          : Boolean(currentJob.share_analytics_with_submitter);
      const nextShareReferrer =
        target === 'referrer' || target === 'both'
          ? Boolean(enabled)
          : Boolean(currentJob.share_analytics_with_referrer);

      const updatedJob: Job = {
        ...currentJob,
        share_analytics_with_submitter: nextShareSubmitter,
        share_analytics_with_referrer: nextShareReferrer,
        featured: Boolean(currentJob.featured),
        salary_visible: Boolean(currentJob.salary_visible),
        created_at: currentJob.created_at,
        updated_at: nowIso,
      };

      await setDoc(jobRef, updatedJob);

      // Sync sharing flags to any linked Employer AdRequest so /track can also inspect them directly
      const reqsSnap = await getDocs(
        query(collection(db, 'ad_requests'), where('published_job_id', '==', jobId))
      );
      if (!reqsSnap.empty) {
        await Promise.all(
          reqsSnap.docs.map((reqDoc) => {
            const reqData = reqDoc.data() as AdRequest;
            return setDoc(doc(db, 'ad_requests', reqDoc.id), {
              ...reqData,
              share_analytics_with_submitter: nextShareSubmitter,
              share_analytics_with_referrer: nextShareReferrer,
              created_at: reqData.created_at,
              updated_at: nowIso,
            });
          })
        );
      }

      await addActivityLog(
        'admin',
        `${enabled ? 'Enabled' : 'Disabled'} Job Analytics Sharing (${target})`,
        'job_analytics_share',
        `${currentJob.title} (${currentJob.company_name})`,
        jobId
      );

      return { success: true, job: updatedJob };
    } catch (error: any) {
      return {
        success: false,
        error: error?.message || 'Failed to update job analytics visibility.',
      };
    }
  },

  async getSharedJobAnalyticsMap(
    forRole: 'submitter' | 'referrer'
  ): Promise<
    Record<
      string,
      {
        job_id: string;
        title: string;
        slug: string;
        unique_views: number;
        unique_apply_clicks: number;
        ctr_percent: number;
        qr_scans: number;
        referral_visits: number;
      }
    >
  > {
    try {
      const jobDocs = await fetchCollectionWithFallback('jobs', {
        limit: 1000,
        timeoutMs: 12000,
        selectFields: JOB_ANALYTICS_FIELDS,
        filters:
          forRole === 'referrer' && auth.currentUser
            ? [['referred_by_id', auth.currentUser.uid]]
            : [['status', 'published']],
      });
      const map: Record<string, any> = {};
      jobDocs.forEach((d) => {
        const j = d.data as Job;
        const isAllowed =
          forRole === 'submitter'
            ? Boolean(j.share_analytics_with_submitter)
            : Boolean(j.share_analytics_with_referrer);
        if (isAllowed) {
          const uViews = j.unique_views_count ?? j.views_count ?? 0;
          const uClicks = j.unique_apply_clicks_count ?? j.apply_clicks_count ?? 0;
          const ctr = uViews > 0 ? Math.min(100, Math.round((uClicks / uViews) * 1000) / 10) : 0;
          map[j.id] = {
            job_id: j.id,
            title: j.title,
            slug: j.slug,
            unique_views: uViews,
            unique_apply_clicks: uClicks,
            ctr_percent: ctr,
            qr_scans: j.unique_qr_scans_count ?? j.qr_scans_count ?? 0,
            referral_visits: j.referral_visits_count ?? 0,
          };
        }
      });
      return map;
    } catch {
      return {};
    }
  },

  async getQrCampaigns(): Promise<QrCampaign[]> {
    try {
      const docs = await fetchCollectionWithFallback('qr_campaigns', { limit: 1000, timeoutMs: 10000 });
      return docs
        .map((d) => d.data as QrCampaign)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'qr_campaigns');
    }
  },

  async createQrCampaign(data: {
    title: string;
    target_type: 'homepage' | 'job' | 'custom';
    job_id?: string;
    custom_path?: string;
    custom_code?: string;
    created_by?: string;
  }): Promise<{ success: boolean; campaign?: QrCampaign; error?: string }> {
    const cleanTitle = String(data.title || '').trim().slice(0, 200);
    if (!cleanTitle) {
      return { success: false, error: 'Please provide a campaign title for this QR code.' };
    }

    try {
      const existingQrs = await this.getQrCampaigns();
      let code = data.custom_code
        ? data.custom_code.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 24)
        : generateUniqueReferralCode('QR');
      if (existingQrs.some((q) => q.code.toUpperCase() === code)) {
        code = generateUniqueReferralCode('QR');
      }

      let targetPath = `/?qr=${code}`;
      let jobId: string | null = null;
      let jobTitle: string | null = null;

      if (data.target_type === 'job') {
        if (!data.job_id) {
          return { success: false, error: 'Please select a job vacancy for this QR code.' };
        }
        const job = await this.getAdminJobById(data.job_id);
        if (!job) {
          return { success: false, error: 'Selected job vacancy was not found.' };
        }
        jobId = job.id;
        jobTitle = `${job.title} (${job.company_name})`.slice(0, 200);
        targetPath = `/jobs/${job.slug}?qr=${code}`;
      } else if (data.target_type === 'custom') {
        let rawPath = String(data.custom_path || '/').trim();
        if (!rawPath.startsWith('/')) rawPath = `/${rawPath}`;
        const sep = rawPath.includes('?') ? '&' : '?';
        targetPath = `${rawPath}${sep}qr=${code}`.slice(0, 500);
      }

      const nowIso = new Date().toISOString();
      const id = `qr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const campaign: QrCampaign = {
        id,
        code,
        title: cleanTitle,
        target_type: data.target_type,
        target_path: targetPath,
        total_scans: 0,
        unique_scans: 0,
        is_active: true,
        created_by: String(data.created_by || 'admin').slice(0, 120),
        created_at: nowIso,
        updated_at: nowIso,
      };
      if (jobId) campaign.job_id = jobId;
      if (jobTitle) campaign.job_title = jobTitle;

      await setDoc(doc(db, 'qr_campaigns', id), campaign);
      await addActivityLog(
        campaign.created_by,
        `Generated Trackable QR Code (${campaign.code})`,
        'qr_campaign',
        `${campaign.title} -> ${campaign.target_path}`,
        id
      );

      return { success: true, campaign };
    } catch (error: any) {
      return {
        success: false,
        error: error?.message || 'Failed to create QR code campaign.',
      };
    }
  },

  async deleteQrCampaign(id: string): Promise<boolean> {
    try {
      await deleteDoc(doc(db, 'qr_campaigns', id));
      await addActivityLog('admin', 'Deleted QR Campaign', 'qr_campaign', id, id);
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `qr_campaigns/${id}`);
    }
  },

  async getWebAnalyticsDashboard(period: 'today' | '7d' | '30d' | 'all' = '30d'): Promise<{
    kpis: {
      todayUniqueVisitors: number;
      todayTotalVisits: number;
      weeklyUniqueVisitors: number;
      monthlyUniqueVisitors: number;
      allTimeUniqueVisitors: number;
      periodUniqueVisitors: number;
      periodTotalVisits: number;
      periodUniqueJobViews: number;
      periodUniqueApplyClicks: number;
      overallCtrPercent: number;
      totalQrScans: number;
      uniqueQrScans: number;
      totalReferralClicks: number;
      uniqueReferralClicks: number;
    };
    dailySeries: Array<{
      dateKey: string;
      label: string;
      uniqueVisitors: number;
      totalVisits: number;
      jobViews: number;
      applyClicks: number;
    }>;
    trafficSources: Array<{
      channel: string;
      label: string;
      uniqueVisitors: number;
      totalVisits: number;
      percentage: number;
    }>;
    searchTerms: Array<{
      term: string;
      uniqueSearchers: number;
      totalSearches: number;
      lastSearchedAt: string;
    }>;
    jobPerformance: Array<{
      id: string;
      title: string;
      slug: string;
      company_name: string;
      category_name: string;
      location_name: string;
      status: string;
      referrer_name: string | null;
      unique_views: number;
      total_views: number;
      unique_apply_clicks: number;
      total_apply_clicks: number;
      ctr_percent: number;
      qr_scans: number;
      referral_visits: number;
      share_analytics_with_submitter: boolean;
      share_analytics_with_referrer: boolean;
    }>;
    qrCampaigns: QrCampaign[];
  }> {
    try {
      const [eventsDocs, qrDocs, refClicksDocs, jobsDocs, cats] = await Promise.all([
        fetchCollectionWithFallback('analytics_events', { limit: 1000, timeoutMs: 15000 }),
        fetchCollectionWithFallback('qr_campaigns', { limit: 500, timeoutMs: 10000 }),
        fetchCollectionWithFallback('referral_clicks', { limit: 1000, timeoutMs: 12000 }),
        fetchCollectionWithFallback('jobs', { limit: 1000, timeoutMs: 15000, selectFields: JOB_ANALYTICS_FIELDS }),
        this.getCategories(),
      ]);

      const allEvents = eventsDocs.map((d) => d.data as AnalyticsEvent);
      const qrCampaigns = qrDocs
        .map((d) => d.data as QrCampaign)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
      const refClicks = refClicksDocs.map((d) => d.data as ReferralClick);
      const allJobs = jobsDocs.map((d) =>
        enrichJob(d.data, cats, SRI_LANKA_DISTRICTS)
      );

      const { dateKey: todayKey, weekKey: currentWeekKey, monthKey: currentMonthKey } =
        getAnalyticsDateKeys();

      // Date cutoff for period filter
      const cutoffDate = new Date();
      if (period === 'today') {
        cutoffDate.setHours(0, 0, 0, 0);
      } else if (period === '7d') {
        cutoffDate.setDate(cutoffDate.getDate() - 6);
        cutoffDate.setHours(0, 0, 0, 0);
      } else if (period === '30d') {
        cutoffDate.setDate(cutoffDate.getDate() - 29);
        cutoffDate.setHours(0, 0, 0, 0);
      } else {
        cutoffDate.setFullYear(2020, 0, 1);
      }
      const cutoffDateKey = getAnalyticsDateKeys(cutoffDate).dateKey;

      const isEventInPeriod = (ev: AnalyticsEvent) =>
        period === 'all' ? true : (ev.date_key || '') >= cutoffDateKey;

      const visitEvents = allEvents.filter((e) => e.event_type === 'visit');
      const jobViewEvents = allEvents.filter((e) => e.event_type === 'job_view');
      const jobApplyEvents = allEvents.filter((e) => e.event_type === 'job_apply_click');
      const searchEvents = allEvents.filter((e) => e.event_type === 'search');

      // Global Today / Weekly / Monthly / All-Time Unique Visitors (strictly distinct visitor_hash)
      const todayUniqueSet = new Set(
        visitEvents.filter((e) => e.date_key === todayKey).map((e) => e.visitor_hash)
      );
      const todayTotalVisits = visitEvents.filter((e) => e.date_key === todayKey).length;

      // Last 7 days unique visitors
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
      const sevenDayKey = getAnalyticsDateKeys(sevenDaysAgo).dateKey;
      const weeklyUniqueSet = new Set(
        visitEvents
          .filter((e) => e.date_key >= sevenDayKey || e.week_key === currentWeekKey)
          .map((e) => e.visitor_hash)
      );

      // Last 30 days / current month unique visitors
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
      const thirtyDayKey = getAnalyticsDateKeys(thirtyDaysAgo).dateKey;
      const monthlyUniqueSet = new Set(
        visitEvents
          .filter((e) => e.date_key >= thirtyDayKey || e.month_key === currentMonthKey)
          .map((e) => e.visitor_hash)
      );

      const allTimeUniqueSet = new Set(visitEvents.map((e) => e.visitor_hash));

      // Period-filtered events
      const periodVisits = visitEvents.filter(isEventInPeriod);
      const periodUniqueVisitorSet = new Set(periodVisits.map((e) => e.visitor_hash));
      const periodJobViews = jobViewEvents.filter(isEventInPeriod);
      const periodApplyClicks = jobApplyEvents.filter(isEventInPeriod);

      // Total & Unique Job Views across all jobs (combining stored counters and event logs)
      const totalStoredUniqueJobViews = allJobs.reduce(
        (sum, j) => sum + (j.unique_views_count ?? j.views_count ?? 0),
        0
      );
      const totalStoredUniqueApplies = allJobs.reduce(
        (sum, j) => sum + (j.unique_apply_clicks_count ?? j.apply_clicks_count ?? 0),
        0
      );

      const effectivePeriodJobViews =
        period === 'all'
          ? Math.max(periodJobViews.length, totalStoredUniqueJobViews)
          : periodJobViews.length;
      const effectivePeriodApplyClicks =
        period === 'all'
          ? Math.max(periodApplyClicks.length, totalStoredUniqueApplies)
          : periodApplyClicks.length;

      const overallCtrPercent =
        effectivePeriodJobViews > 0
          ? Math.min(
              100,
              Math.round((effectivePeriodApplyClicks / effectivePeriodJobViews) * 1000) / 10
            )
          : 0;

      // QR Scans & Referral Clicks
      const totalQrScans = qrCampaigns.reduce((s, q) => s + (q.total_scans || 0), 0);
      const uniqueQrScans = qrCampaigns.reduce((s, q) => s + (q.unique_scans || 0), 0);

      const periodRefClicks = refClicks.filter((c) =>
        period === 'all' ? true : (c.date_key || '') >= cutoffDateKey
      );
      const uniqueReferralClicks = new Set(periodRefClicks.map((c) => c.visitor_hash)).size;

      // Daily Series (Last 14 Days)
      const dailySeries: Array<{
        dateKey: string;
        label: string;
        uniqueVisitors: number;
        totalVisits: number;
        jobViews: number;
        applyClicks: number;
      }> = [];

      for (let i = 13; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const { dateKey } = getAnalyticsDateKeys(d);
        const label = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
        const dayVisits = visitEvents.filter((e) => e.date_key === dateKey);
        const dayUnique = new Set(dayVisits.map((e) => e.visitor_hash)).size;
        const dayJViews = jobViewEvents.filter((e) => e.date_key === dateKey).length;
        const dayApplies = jobApplyEvents.filter((e) => e.date_key === dateKey).length;

        dailySeries.push({
          dateKey,
          label,
          uniqueVisitors: dayUnique,
          totalVisits: dayVisits.length,
          jobViews: dayJViews,
          applyClicks: dayApplies,
        });
      }

      // Traffic Sources Breakdown
      const sourceLabels: Record<string, string> = {
        google: 'Google Search (Organic & Ads)',
        whatsapp: 'WhatsApp Communities & Direct Shares',
        facebook: 'Facebook Page & Groups',
        instagram: 'Instagram',
        linkedin: 'LinkedIn',
        tiktok: 'TikTok',
        youtube: 'YouTube',
        social_other: 'Other Social Media (X / Telegram)',
        referral_link: 'Partner Referral Links (?ref=)',
        qr_code: 'QR Code Scans (?qr=)',
        direct: 'Direct URL / Bookmark',
        other_web: 'External Websites & Referrers',
      };

      const sourceOrder = [
        'google',
        'whatsapp',
        'facebook',
        'referral_link',
        'qr_code',
        'linkedin',
        'instagram',
        'tiktok',
        'youtube',
        'social_other',
        'direct',
        'other_web',
      ];

      const totalPeriodVisitsCount = periodVisits.length || 1;
      const trafficSources = sourceOrder.map((ch) => {
        const matching = periodVisits.filter((e) => e.source_channel === ch);
        const uniqueSet = new Set(matching.map((e) => e.visitor_hash));
        const pct =
          periodVisits.length > 0
            ? Math.round((matching.length / totalPeriodVisitsCount) * 1000) / 10
            : 0;
        return {
          channel: ch,
          label: sourceLabels[ch] || ch,
          uniqueVisitors: uniqueSet.size,
          totalVisits: matching.length,
          percentage: pct,
        };
      });

      // Search Terms Aggregation (Filtered by selected period)
      const periodSearches = searchEvents.filter(isEventInPeriod);
      const searchMap = new Map<
        string,
        { uniqueVisitors: Set<string>; total: number; lastAt: string }
      >();
      periodSearches.forEach((ev) => {
        const term = (ev.search_term || '').trim().toLowerCase();
        if (!term) return;
        const entry = searchMap.get(term) || {
          uniqueVisitors: new Set<string>(),
          total: 0,
          lastAt: ev.created_at,
        };
        entry.uniqueVisitors.add(ev.visitor_hash);
        entry.total += 1;
        if (ev.created_at > entry.lastAt) entry.lastAt = ev.created_at;
        searchMap.set(term, entry);
      });

      const searchTerms = Array.from(searchMap.entries())
        .map(([term, info]) => ({
          term,
          uniqueSearchers: info.uniqueVisitors.size,
          totalSearches: info.total,
          lastSearchedAt: info.lastAt,
        }))
        .sort((a, b) => b.uniqueSearchers - a.uniqueSearchers || b.totalSearches - a.totalSearches)
        .slice(0, 50);

      // Per-Job Performance & CTR Table
      const jobPerformance = allJobs
        .map((j) => {
          // Period-specific job events if period !== 'all', otherwise full stored counters
          const jPeriodViews = periodJobViews.filter((e) => e.job_id === j.id);
          const jPeriodApplies = periodApplyClicks.filter((e) => e.job_id === j.id);

          const uniqueViews =
            period === 'all'
              ? Math.max(
                  j.unique_views_count ?? j.views_count ?? 0,
                  new Set(jPeriodViews.map((e) => e.visitor_hash)).size
                )
              : new Set(jPeriodViews.map((e) => e.visitor_hash)).size;

          const totalViews =
            period === 'all'
              ? Math.max(j.views_count ?? 0, jPeriodViews.length)
              : jPeriodViews.length;

          const uniqueApplies =
            period === 'all'
              ? Math.max(
                  j.unique_apply_clicks_count ?? j.apply_clicks_count ?? 0,
                  new Set(jPeriodApplies.map((e) => e.visitor_hash)).size
                )
              : new Set(jPeriodApplies.map((e) => e.visitor_hash)).size;

          const totalApplies =
            period === 'all'
              ? Math.max(j.apply_clicks_count ?? 0, jPeriodApplies.length)
              : jPeriodApplies.length;

          const ctr =
            uniqueViews > 0
              ? Math.min(100, Math.round((uniqueApplies / uniqueViews) * 1000) / 10)
              : 0;

          return {
            id: j.id,
            title: j.title,
            slug: j.slug,
            company_name: j.company_name,
            category_name: j.category_name || 'General',
            location_name: j.location_name || 'Colombo',
            status: j.status,
            referrer_name: j.referrer_name || j.referred_by_name || null,
            unique_views: uniqueViews,
            total_views: totalViews,
            unique_apply_clicks: uniqueApplies,
            total_apply_clicks: totalApplies,
            ctr_percent: ctr,
            qr_scans: j.unique_qr_scans_count ?? j.qr_scans_count ?? 0,
            referral_visits: j.referral_visits_count ?? 0,
            share_analytics_with_submitter: Boolean(j.share_analytics_with_submitter),
            share_analytics_with_referrer: Boolean(j.share_analytics_with_referrer),
          };
        })
        .sort(
          (a, b) =>
            b.unique_views - a.unique_views ||
            b.unique_apply_clicks - a.unique_apply_clicks ||
            a.title.localeCompare(b.title)
        );

      return {
        kpis: {
          todayUniqueVisitors: todayUniqueSet.size,
          todayTotalVisits,
          weeklyUniqueVisitors: weeklyUniqueSet.size,
          monthlyUniqueVisitors: monthlyUniqueSet.size,
          allTimeUniqueVisitors: allTimeUniqueSet.size,
          periodUniqueVisitors: periodUniqueVisitorSet.size,
          periodTotalVisits: periodVisits.length,
          periodUniqueJobViews: effectivePeriodJobViews,
          periodUniqueApplyClicks: effectivePeriodApplyClicks,
          overallCtrPercent,
          totalQrScans,
          uniqueQrScans,
          totalReferralClicks: periodRefClicks.length,
          uniqueReferralClicks,
        },
        dailySeries,
        trafficSources,
        searchTerms,
        jobPerformance,
        qrCampaigns,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'analytics_events');
    }
  },

  // ------------------------------------------------------------------
  // PUBLIC & ADMIN BLOG POSTS (/blog, /blog/:slug, and Admin Blog Manager)
  // ------------------------------------------------------------------
  async getPublishedBlogPosts(params?: { q?: string; category?: string }): Promise<BlogPost[]> {
    try {
      let docs: Array<{ id: string; data: any }> = [];
      try {
        const snap = await withTimeout(
          getDocs(query(collection(db, 'blog_posts'), where('status', '==', 'published'), limit(200))),
          7000,
          'Fetch published blog posts'
        );
        docs = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
      } catch (sdkErr) {
        console.warn('[Firestore] Blog posts SDK query failed/timed out, using REST fallback:', sdkErr);
        docs = await restRunQuery('blog_posts', {
          whereField: 'status',
          whereValue: 'published',
          limit: 200,
          timeoutMs: 7000,
        });
      }

      let posts = docs
        .map((d) => d.data as BlogPost)
        .filter((p) => p.status === 'published')
        .sort((a, b) => (b.published_at || b.created_at || '').localeCompare(a.published_at || a.created_at || ''));

      if (params?.category && params.category !== 'all') {
        posts = posts.filter((p) => p.category.toLowerCase() === params.category!.toLowerCase());
      }
      if (params?.q && params.q.trim()) {
        const term = params.q.toLowerCase().trim();
        posts = posts.filter(
          (p) =>
            p.title.toLowerCase().includes(term) ||
            p.excerpt.toLowerCase().includes(term) ||
            p.content.toLowerCase().includes(term) ||
            p.category.toLowerCase().includes(term)
        );
      }
      return posts;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'blog_posts');
    }
  },

  async getBlogPostBySlug(
    slug: string
  ): Promise<{ post: BlogPost; relatedPosts: BlogPost[] } | null> {
    try {
      const publishedPosts = await this.getPublishedBlogPosts();
      const matched = publishedPosts.find((p) => p.slug === slug || p.id === slug);
      if (!matched) return null;

      // Increment view counter once per session per post
      try {
        const viewKey = `jobsmart_blog_viewed_${matched.id}`;
        if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(viewKey) !== '1') {
          await updateDoc(doc(db, 'blog_posts', matched.id), { views_count: increment(1) });
          matched.views_count = (matched.views_count || 0) + 1;
          sessionStorage.setItem(viewKey, '1');
        }
      } catch {
        // Non-fatal view increment
      }

      const relatedPosts = publishedPosts.filter((p) => p.id !== matched.id).slice(0, 3);
      return { post: matched, relatedPosts };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `blog_posts/${slug}`);
    }
  },

  async getAdminBlogPosts(params?: { q?: string; status?: string }): Promise<BlogPost[]> {
    try {
      const docs = await fetchCollectionWithFallback('blog_posts', { limit: 500, timeoutMs: 12000 });
      let posts = docs
        .map((d) => d.data as BlogPost)
        .sort((a, b) => (b.updated_at || b.created_at || '').localeCompare(a.updated_at || a.created_at || ''));

      if (params?.status && params.status !== 'all') {
        posts = posts.filter((p) => p.status === params.status);
      }
      if (params?.q && params.q.trim()) {
        const term = params.q.toLowerCase().trim();
        posts = posts.filter(
          (p) =>
            p.title.toLowerCase().includes(term) ||
            p.excerpt.toLowerCase().includes(term) ||
            p.category.toLowerCase().includes(term) ||
            p.author_name.toLowerCase().includes(term)
        );
      }
      return posts;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'blog_posts');
    }
  },

  async syncDraftBlogsFromFirebaseJobs(forceRefreshDrafts = true): Promise<{
    success: boolean;
    seededCount: number;
    updatedCount: number;
    totalLiveJobsUsed: number;
    posts: BlogPost[];
  }> {
    const res = await ensureTop10DraftBlogsSeeded(forceRefreshDrafts);
    const posts = await this.getAdminBlogPosts();
    return {
      success: true,
      seededCount: res.seededCount,
      updatedCount: res.updatedCount,
      totalLiveJobsUsed: res.totalLiveJobsUsed,
      posts,
    };
  },

  async getSuperAdminFirebaseSystemStatus(forceServerRead = false): Promise<{
    success: boolean;
    credentials: typeof firebaseConfig;
    syncedAt: string;
    counts: {
      jobsTotal: number;
      jobsPublished: number;
      jobsVerified: number;
      jobsPendingOrDraft: number;
      jobsExpiredOrArchived: number;
      accountsTotal: number;
      superAdminsCount: number;
      adminsCount: number;
      referrersCount: number;
      referralLinksTotal: number;
      referralLinksActive: number;
      referralClicksTotal: number;
      referrerPayoutsTotal: number;
      adRequestsTotal: number;
      blogPostsTotal: number;
      blogPostsPublished: number;
      blogPostsDraft: number;
    };
    accounts: Array<{
      id: string;
      username: string;
      email: string;
      full_name: string;
      role: string;
      portal_access?: string;
      is_active: boolean;
    }>;
    referralSummary: {
      links: Array<{
        id: string;
        code: string;
        referrer_username: string;
        campaign_name: string;
        status: string;
      }>;
      totalClicks: number;
      totalPayouts: number;
    };
    recentJobs: Array<{
      id: string;
      title: string;
      company_name: string;
      location_name: string;
      category_name: string;
      status: string;
      is_verified: boolean;
    }>;
  }> {
    if (forceServerRead) {
      await ensureTop10DraftBlogsSeeded(true);
    } else {
      await ensureTop10DraftBlogsSeeded(false);
    }

    const fetchCollection = async (colName: string) => {
      const colRef = collection(db, colName);
      if (forceServerRead) {
        try {
          return await getDocsFromServer(colRef);
        } catch {
          return await getDocs(colRef);
        }
      }
      return await getDocs(colRef);
    };

    const [
      jobsSnap,
      adminsSnap,
      linksSnap,
      clicksSnap,
      payoutsSnap,
      requestsSnap,
      blogsSnap,
      cats,
    ] = await Promise.all([
      fetchCollection('jobs'),
      fetchCollection('admins'),
      fetchCollection('referral_links'),
      fetchCollection('referral_clicks'),
      fetchCollection('referrer_payouts'),
      fetchCollection('ad_requests'),
      fetchCollection('blog_posts'),
      this.getCategories(),
    ]);

    const allJobs = jobsSnap.docs.map((d) =>
      enrichJob({ ...d.data(), id: d.id }, cats, SRI_LANKA_DISTRICTS)
    );
    const publishedJobs = allJobs.filter(
      (j) => j.status === 'published' && !isJobDeadlineExpired(j.deadline)
    );
    const verifiedJobs = allJobs.filter((j) => Boolean(j.is_verified));
    const pendingOrDraftJobs = allJobs.filter(
      (j) => j.status === 'pending_approval' || j.status === 'draft'
    );
    const expiredOrArchivedJobs = allJobs.filter(
      (j) =>
        j.status === 'expired' ||
        j.status === 'archived' ||
        (j.status === 'published' && isJobDeadlineExpired(j.deadline))
    );

    const allAccounts = adminsSnap.docs.map((d) => ({ ...d.data(), id: d.id } as AdminUser));
    const superAdmins = allAccounts.filter((u) => u.role === 'super_admin');
    const admins = allAccounts.filter((u) => u.role !== 'super_admin' && u.role !== 'referrer');
    const referrers = allAccounts.filter((u) => u.role === 'referrer');

    const allLinks = linksSnap.docs.map((d) => ({ ...d.data(), id: d.id } as ReferralLink));
    const activeLinks = allLinks.filter((l) => Boolean(l.is_active));

    const allBlogs = blogsSnap.docs.map((d) => ({ ...d.data(), id: d.id } as BlogPost));
    const publishedBlogs = allBlogs.filter((b) => b.status === 'published');
    const draftBlogs = allBlogs.filter((b) => b.status === 'draft');

    return {
      success: true,
      credentials: firebaseConfig,
      syncedAt: new Date().toISOString(),
      counts: {
        jobsTotal: allJobs.length,
        jobsPublished: publishedJobs.length,
        jobsVerified: verifiedJobs.length,
        jobsPendingOrDraft: pendingOrDraftJobs.length,
        jobsExpiredOrArchived: expiredOrArchivedJobs.length,
        accountsTotal: allAccounts.length,
        superAdminsCount: superAdmins.length,
        adminsCount: admins.length,
        referrersCount: referrers.length,
        referralLinksTotal: allLinks.length,
        referralLinksActive: activeLinks.length,
        referralClicksTotal: clicksSnap.size,
        referrerPayoutsTotal: payoutsSnap.size,
        adRequestsTotal: requestsSnap.size,
        blogPostsTotal: allBlogs.length,
        blogPostsPublished: publishedBlogs.length,
        blogPostsDraft: draftBlogs.length,
      },
      accounts: allAccounts.map((u) => ({
        id: u.id,
        username: u.username,
        email: u.email,
        full_name: u.full_name,
        role: u.role,
        portal_access: u.portal_access,
        is_active: Boolean(u.is_active),
      })),
      referralSummary: {
        links: allLinks.slice(0, 15).map((l) => ({
          id: l.id,
          code: l.code,
          referrer_username: l.referrer_name,
          campaign_name: l.campaign_name,
          status: l.is_active ? 'active' : 'inactive',
        })),
        totalClicks: clicksSnap.size,
        totalPayouts: payoutsSnap.size,
      },
      recentJobs: allJobs
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
        .slice(0, 12)
        .map((j) => ({
          id: j.id,
          title: j.title,
          company_name: j.company_name,
          location_name: j.location_name || 'Colombo',
          category_name: j.category_name || 'General',
          status: j.status,
          is_verified: Boolean(j.is_verified),
        })),
    };
  },

  async saveAdminBlogPost(
    id: string | null,
    data: Partial<BlogPost>
  ): Promise<{ success: boolean; post?: BlogPost; error?: string }> {
    const cleanTitle = sanitizeInput(String(data.title || '').trim(), 220);
    const cleanExcerpt = sanitizeInput(String(data.excerpt || '').trim(), 600);
    const rawContentInput = String(data.content || '').trim().slice(0, 50000);
    const cleanContent = isLikelyHtmlContent(rawContentInput)
      ? sanitizeBlogHtml(rawContentInput)
      : rawContentInput;
    const cleanCategory = sanitizeInput(String(data.category || 'Career Advice').trim(), 120);
    const cleanAuthor = sanitizeInput(
      String(data.author_name || 'JobSmart.lk Editorial Team').trim(),
      160
    );
    const cleanAuthorRole = sanitizeInput(
      String(data.author_role || 'Career & Recruitment Insights').trim(),
      160
    );

    if (!cleanTitle) {
      return { success: false, error: 'Blog post title is required.' };
    }
    if (!cleanContent) {
      return { success: false, error: 'Blog post content is required.' };
    }

    const inj = detectMaliciousInjection(`${cleanTitle} ${cleanExcerpt}`);
    if (inj.malicious) {
      return {
        success: false,
        error: 'Security Firewall: Disallowed script or injection pattern detected.',
      };
    }

    try {
      const nowIso = new Date().toISOString();
      const postId = id || `blog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      let existingPost: BlogPost | null = null;
      if (id) {
        const snap = await getDoc(doc(db, 'blog_posts', id));
        if (snap.exists()) existingPost = snap.data() as BlogPost;
      }

      const rawSlug =
        (data.slug && data.slug.trim()) ||
        existingPost?.slug ||
        `${cleanTitle
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '')
          .slice(0, 180)}-${Date.now().toString().slice(-4)}`;

      const cleanSlug = rawSlug
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/(^-|-$)/g, '')
        .slice(0, 240);

      const plainBody = extractPlainTextFromHtml(cleanContent);
      const wordCount = plainBody.split(/\s+/).filter(Boolean).length;
      const estimatedReadMinutes = Math.max(
        1,
        Number(data.read_time_minutes) || Math.ceil(wordCount / 180)
      );

      const nextStatus: 'draft' | 'published' =
        data.status === 'published' ? 'published' : 'draft';

      const summaryExcerpt =
        cleanExcerpt ||
        plainBody
          .replace(/[#*_>`~-]/g, '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 220) + '...';

      const payload: BlogPost = {
        id: postId,
        title: cleanTitle,
        slug: cleanSlug,
        excerpt: summaryExcerpt,
        content: cleanContent,
        category: cleanCategory,
        cover_image_url:
          data.cover_image_url !== undefined
            ? data.cover_image_url
            : existingPost?.cover_image_url || null,
        author_name: cleanAuthor,
        author_role: cleanAuthorRole,
        read_time_minutes: estimatedReadMinutes,
        status: nextStatus,
        views_count: existingPost?.views_count ?? 0,
        published_at:
          nextStatus === 'published'
            ? existingPost?.published_at || nowIso
            : existingPost?.published_at || null,
        created_at: existingPost?.created_at || nowIso,
        updated_at: nowIso,
      };

      await setDoc(doc(db, 'blog_posts', postId), payload);
      await addActivityLog(
        'admin',
        id
          ? `Updated Blog Post (${nextStatus.toUpperCase()})`
          : `Created Blog Post (${nextStatus.toUpperCase()})`,
        'blog_post',
        payload.title,
        postId
      );
      return { success: true, post: payload };
    } catch (error: any) {
      handleFirestoreError(
        error,
        id ? OperationType.UPDATE : OperationType.CREATE,
        `blog_posts/${id || 'new'}`
      );
    }
  },

  async deleteAdminBlogPost(id: string): Promise<boolean> {
    try {
      const snap = await getDoc(doc(db, 'blog_posts', id));
      const existing = snap.exists() ? (snap.data() as BlogPost) : null;
      await deleteDoc(doc(db, 'blog_posts', id));
      await addActivityLog(
        'admin',
        'Deleted Blog Post',
        'blog_post',
        existing?.title || id,
        id
      );
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `blog_posts/${id}`);
    }
  },

  // ============================================================================
  // CALL CENTRE AGENT PORTAL (/staff001), COMPANY CONTACTS, ELIGIBILITY & FINANCE
  // ============================================================================
  async getCallCentrePolicy(): Promise<CallCentrePolicySettings> {
    try {
      const snap = await getDoc(doc(db, 'settings', 'call_centre_policy'));
      if (snap.exists()) {
        return {
          ...DEFAULT_CALL_CENTRE_POLICY,
          ...(snap.data() as CallCentrePolicySettings),
        };
      }
      return DEFAULT_CALL_CENTRE_POLICY;
    } catch {
      return DEFAULT_CALL_CENTRE_POLICY;
    }
  },

  async saveCallCentrePolicy(
    policyData: Partial<CallCentrePolicySettings>,
    adminUsername = 'super_admin'
  ): Promise<{ success: boolean; policy?: CallCentrePolicySettings; error?: string }> {
    try {
      const existing = await this.getCallCentrePolicy();
      const updated: CallCentrePolicySettings = {
        ...existing,
        required_conversions: Math.max(1, Number(policyData.required_conversions ?? existing.required_conversions ?? 30)),
        required_service_days: Math.max(1, Number(policyData.required_service_days ?? existing.required_service_days ?? 30)),
        min_withdrawal_lkr: Math.max(100, Number(policyData.min_withdrawal_lkr ?? existing.min_withdrawal_lkr ?? 500)),
        referrer_paid_ad_commission_lkr: Math.max(0, Number(policyData.referrer_paid_ad_commission_lkr ?? existing.referrer_paid_ad_commission_lkr ?? 500)),
        updated_at: new Date().toISOString(),
        updated_by: adminUsername,
      };
      await setDoc(doc(db, 'settings', 'call_centre_policy'), updated);
      await addActivityLog(
        adminUsername,
        'Updated Call Centre & Commission Policy Settings',
        'call_centre_policy',
        `Conversions: ${updated.required_conversions}, Service Days: ${updated.required_service_days}, Min Withdrawal: Rs. ${updated.min_withdrawal_lkr}, Referrer Paid Ad Commission: Rs. ${updated.referrer_paid_ad_commission_lkr}`,
        'call_centre_policy'
      );
      return { success: true, policy: updated };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to save Call Centre policy.' };
    }
  },

  async recordFinancialTransaction(tx: Omit<FinancialTransaction, 'id' | 'created_at'>): Promise<FinancialTransaction> {
    const txId = `ftx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const payload: FinancialTransaction = {
      ...tx,
      id: txId,
      created_at: new Date().toISOString(),
    };
    await setDoc(doc(db, 'financial_transactions', txId), payload);
    return payload;
  },

  async getFinancialTransactions(): Promise<FinancialTransaction[]> {
    try {
      const snap = await getDocs(collection(db, 'financial_transactions'));
      return snap.docs
        .map((d) => d.data() as FinancialTransaction)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    } catch {
      return [];
    }
  },

  async callAgentLogin(
    usernameOrEmail: string,
    password: string
  ): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
    const cleanInput = sanitizeInput(usernameOrEmail).toLowerCase().trim();
    if (!cleanInput || !password) {
      return { success: false, error: 'Please enter both your agent username or email and password.' };
    }
    const lockKey = `staff001_${cleanInput}`;
    const lockout = checkLoginLockout('admin', lockKey);
    if (lockout.locked) {
      return {
        success: false,
        error: `Account temporarily locked due to failed attempts. Please wait ${Math.ceil(lockout.remainingSec / 60)} minutes.`,
      };
    }
    let uid: string;
    try {
      uid = (await signInWithEmailAndPassword(auth, staffLoginEmail(cleanInput), password)).user.uid;
    } catch {
      recordFailedLoginAttempt('admin', lockKey);
      return { success: false, error: 'Invalid Call Centre Agent username or password.' };
    }
    try {
      const record = await loadAccountProfile(uid);
      const status = record?.account_status || (record?.is_active ? 'active' : 'deactivated');
      if (!record || !isCallAgentUser(record) || !record.is_active || status !== 'active') {
        await signOut(auth);
        return { success: false, error: 'This account is not an active Call Centre Agent account.' };
      }
      clearLoginAttempts('admin', lockKey);
      const now = new Date().toISOString();
      const user: AdminUser = { ...record, last_login: now, updated_at: now };
      await saveAccountRecord(uid, user);
      localStorage.setItem(STORAGE_KEYS.CALL_AGENT_USER, JSON.stringify(user));
      await addActivityLog(
        user.username,
        'Call Centre Agent Login (/staff001)',
        'call_agent_auth',
        `${user.full_name} (${user.agent_code || user.username})`,
        uid
      );
      return { success: true, user };
    } catch (error: any) {
      await signOut(auth).catch(() => undefined);
      return { success: false, error: authErrorMessage(error) };
    }
  },

  async getCallAgentMe(): Promise<{ user: AdminUser | null }> {
    try {
      const fbUser = await currentFirebaseUser();
      const record = fbUser ? await loadAccountProfile(fbUser.uid) : null;
      const status = record?.account_status || (record?.is_active ? 'active' : 'deactivated');
      if (!record || !isCallAgentUser(record) || !record.is_active || status !== 'active') {
        localStorage.removeItem(STORAGE_KEYS.CALL_AGENT_USER);
        return { user: null };
      }
      localStorage.setItem(STORAGE_KEYS.CALL_AGENT_USER, JSON.stringify(record));
      return { user: record };
    } catch {
      return { user: null };
    }
  },

  async callAgentLogout(): Promise<void> {
    localStorage.removeItem(STORAGE_KEYS.CALL_AGENT_USER);
    await signOut(auth).catch(() => undefined);
  },

  async changeCallAgentPassword(
    agentId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!newPassword || newPassword.trim().length < 8) {
      return { success: false, error: 'New password must be at least 8 characters.' };
    }
    if (auth.currentUser?.uid !== agentId) {
      return { success: false, error: 'Please sign in again to change your password.' };
    }
    return this.changePassword(currentPassword, newPassword.trim());
  },

  async updateCallAgentBankDetails(
    agentId: string,
    bankData: {
      bank_name: string;
      bank_branch: string;
      bank_account_name: string;
      bank_account_no: string;
      phone?: string;
    }
  ): Promise<{ success: boolean; user?: AdminUser; error?: string }> {
    try {
      const refDoc = doc(db, 'admins', agentId);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) return { success: false, error: 'Agent profile not found.' };
      const existing = snap.data() as AdminUser;
      const bank_name = sanitizeInput(bankData.bank_name).trim().slice(0, 120);
      const bank_branch = sanitizeInput(bankData.bank_branch).trim().slice(0, 120);
      const bank_account_name = sanitizeInput(bankData.bank_account_name).trim().slice(0, 200);
      const bank_account_no = sanitizeInput(bankData.bank_account_no).trim().slice(0, 64);

      if (!bank_name || !bank_branch || !bank_account_name || !bank_account_no) {
        return { success: false, error: 'All bank account fields are required.' };
      }

      const updated: AdminUser = {
        ...existing,
        bank_name,
        branch_name: bank_branch,
        account_holder: bank_account_name,
        account_number: bank_account_no,
        bank_branch,
        bank_account_name,
        bank_account_no,
        phone: bankData.phone ? sanitizeInput(bankData.phone).trim().slice(0, 64) : existing.phone || null,
        updated_at: new Date().toISOString(),
      };
      await saveAccountRecord(agentId, updated);
      const safeUser = stripSensitiveUserFields(updated);
      localStorage.setItem(STORAGE_KEYS.CALL_AGENT_USER, JSON.stringify(safeUser));
      await addActivityLog(
        updated.username,
        'Updated Call Centre Agent Bank Details',
        'call_agent_bank',
        `${bank_name} (${bank_branch})`,
        agentId
      );
      return { success: true, user: safeUser };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to save bank details.' };
    }
  },

  async getCallCentreAgents(): Promise<AdminUser[]> {
    try {
      const adminDocs = await fetchCollectionWithFallback('admins', { limit: 500, timeoutMs: 10000 });
      return adminDocs
        .map((d) => stripSensitiveUserFields(d.data as AdminUser))
        .filter((u) => u.role === 'call_agent' || u.portal_access === 'staff001')
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'call_centre_agents');
    }
  },

  async saveCallCentreAgent(
    agentData: {
      id?: string;
      username: string;
      full_name: string;
      email?: string;
      password?: string;
      phone?: string;
      agent_code?: string;
      account_status?: 'active' | 'deactivated' | 'suspended';
    }
  ): Promise<{ success: boolean; agent?: AdminUser; error?: string }> {
    const cleanUsername = sanitizeInput(agentData.username).toLowerCase().trim();
    const cleanName = sanitizeInput(agentData.full_name).trim();
    if (!cleanUsername || !cleanName) {
      return { success: false, error: 'Username and Full Name are required.' };
    }

    try {
      const allSnap = await getDocs(collection(db, 'admins'));
      const allUsers = allSnap.docs.map((d) => d.data() as AdminUser);
      const duplicate = allUsers.find(
        (u) => u.id !== agentData.id && (u.username || '').toLowerCase() === cleanUsername
      );
      if (duplicate) {
        return { success: false, error: `Username "${cleanUsername}" is already in use.` };
      }

      const now = new Date().toISOString();
      const existing = agentData.id ? allUsers.find((u) => u.id === agentData.id) : undefined;
      if (!existing && (!agentData.password || agentData.password.trim().length < 8)) {
        return { success: false, error: 'Password of at least 8 characters is required for new Call Centre Agents.' };
      }

      const agentsCount = allUsers.filter((u) => u.role === 'call_agent').length;
      const generatedCode =
        agentData.agent_code?.trim() ||
        existing?.agent_code ||
        `CCA-${String(agentsCount + 1).padStart(3, '0')}`;

      const nextStatus = agentData.account_status || existing?.account_status || 'active';
      const email = (existing?.email || agentData.email || staffLoginEmail(cleanUsername)).trim().toLowerCase();
      let agentId = existing?.id || '';
      if (!existing) {
        try {
          agentId = await createLoginForAccount(email, agentData.password!.trim());
        } catch (error: any) {
          return { success: false, error: authErrorMessage(error) };
        }
      } else if (agentData.password?.trim()) {
        await sendPasswordResetEmail(auth, email);
      }

      const payload: AdminUser = {
        id: agentId,
        username: cleanUsername,
        email,
        full_name: cleanName,
        role: 'call_agent',
        portal_access: 'staff001',
        permissions: [],
        is_active: nextStatus === 'active',
        account_status: nextStatus,
        agent_code: generatedCode,
        phone: agentData.phone !== undefined ? agentData.phone.trim() || null : existing?.phone || null,
        first_assigned_at: existing?.first_assigned_at || null,
        eligibility_status: existing?.eligibility_status || 'not_eligible',
        eligibility_confirmed_by_admin: Boolean(existing?.eligibility_confirmed_by_admin),
        eligibility_confirmed_at: existing?.eligibility_confirmed_at || null,
        approved_earnings_lkr: Number(existing?.approved_earnings_lkr || 0),
        bank_name: existing?.bank_name || null,
        branch_name: existing?.branch_name || null,
        account_holder: existing?.account_holder || null,
        account_number: existing?.account_number || null,
        bank_branch: existing?.bank_branch || null,
        bank_account_name: existing?.bank_account_name || null,
        bank_account_no: existing?.bank_account_no || null,
        last_login: existing?.last_login || null,
        created_at: existing?.created_at || now,
        updated_at: now,
      };

      await saveAccountRecord(agentId, payload);
      await addActivityLog(
        'super_admin',
        existing ? 'Updated Call Centre Agent Account' : 'Created Call Centre Agent Account',
        'call_agent',
        `${payload.full_name} (${payload.agent_code} · @${payload.username})`,
        agentId
      );
      return { success: true, agent: stripSensitiveUserFields(payload) };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to save Call Centre Agent.' };
    }
  },

  async setCallCentreAgentStatus(
    agentId: string,
    status: 'active' | 'deactivated' | 'suspended'
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const refDoc = doc(db, 'admins', agentId);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) return { success: false, error: 'Agent not found.' };
      const existing = snap.data() as AdminUser;
      const updated: AdminUser = {
        ...existing,
        account_status: status,
        is_active: status === 'active',
        updated_at: new Date().toISOString(),
      };
      await saveAccountRecord(agentId, updated);
      await addActivityLog(
        'super_admin',
        `Set Call Centre Agent Status to ${status.toUpperCase()}`,
        'call_agent',
        `${existing.full_name} (${existing.agent_code || existing.username})`,
        agentId
      );
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to update agent status.' };
    }
  },

  async deleteCallCentreAgent(agentId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const refDoc = doc(db, 'admins', agentId);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) return { success: false, error: 'Agent not found.' };
      const existing = snap.data() as AdminUser;
      await deleteDoc(refDoc);
      await addActivityLog(
        'super_admin',
        'Deleted Call Centre Agent Account',
        'call_agent',
        `${existing.full_name} (${existing.agent_code || existing.username})`,
        agentId
      );
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to delete agent.' };
    }
  },

  // ----------------------------------------------------------------------------
  // COMPANY CONTACT MANAGEMENT & AUTO-DISTRIBUTION
  // ----------------------------------------------------------------------------
  async getCompanyContacts(): Promise<CompanyContact[]> {
    try {
      const docs = await fetchCollectionWithFallback('company_contacts', { limit: 1000, timeoutMs: 12000 });
      return docs
        .map((d) => d.data as CompanyContact)
        .sort((a, b) => (b.date_added || '').localeCompare(a.date_added || ''));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'company_contacts');
    }
  },

  async saveCompanyContact(
    contactData: Partial<CompanyContact> & {
      company_name: string;
      contact_number: string;
      vacancy_title: string;
    }
  ): Promise<{ success: boolean; contact?: CompanyContact; error?: string }> {
    const company_name = sanitizeInput(contactData.company_name).trim();
    const contact_number = sanitizeInput(contactData.contact_number).trim();
    const vacancy_title = sanitizeInput(contactData.vacancy_title).trim();

    if (!company_name || !contact_number || !vacancy_title) {
      return { success: false, error: 'Company Name, Contact Number, and Vacancy Title are required.' };
    }

    try {
      const now = new Date().toISOString();
      const isEdit = Boolean(contactData.id);
      const contactId = contactData.id || `cc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      let existing: CompanyContact | null = null;
      if (isEdit && contactData.id) {
        const snap = await getDoc(doc(db, 'company_contacts', contactData.id));
        if (snap.exists()) existing = snap.data() as CompanyContact;
      }

      const assignedId =
        contactData.assigned_agent_id !== undefined
          ? contactData.assigned_agent_id
          : existing?.assigned_agent_id || null;
      const assignedName =
        contactData.assigned_agent_name !== undefined
          ? contactData.assigned_agent_name
          : existing?.assigned_agent_name || null;

      const assignment_status = assignedId
        ? existing?.assignment_status && existing.assignment_status !== 'unassigned'
          ? existing.assignment_status
          : 'assigned'
        : 'unassigned';

      const payload: CompanyContact = {
        id: contactId,
        company_name,
        employer_contact_person: contactData.employer_contact_person?.trim() || existing?.employer_contact_person || null,
        contact_number,
        email_address: contactData.email_address?.trim() || existing?.email_address || null,
        vacancy_title,
        related_vacancy_url: contactData.related_vacancy_url?.trim() || existing?.related_vacancy_url || null,
        related_job_id: contactData.related_job_id || existing?.related_job_id || null,
        referrer_id: contactData.referrer_id || existing?.referrer_id || null,
        referrer_name: contactData.referrer_name?.trim() || existing?.referrer_name || null,
        contact_source: contactData.contact_source || existing?.contact_source || 'Manual Entry',
        admin_notes: contactData.admin_notes?.trim() || existing?.admin_notes || null,
        assignment_status,
        assigned_agent_id: assignedId,
        assigned_agent_name: assignedName,
        assigned_at: assignedId ? existing?.assigned_at || now : null,
        assignment_history: existing?.assignment_history || [],
        latest_call_status: existing?.latest_call_status || null,
        latest_call_outcome: existing?.latest_call_outcome || null,
        latest_q1_answer: existing?.latest_q1_answer || null,
        latest_q2_answer: existing?.latest_q2_answer || null,
        conversion_confirmed_by_admin: Boolean(existing?.conversion_confirmed_by_admin),
        conversion_confirmed_at: existing?.conversion_confirmed_at || null,
        date_added: existing?.date_added || now,
        updated_at: now,
      };

      await setDoc(doc(db, 'company_contacts', contactId), payload);

      // If assigned to an agent who doesn't have first_assigned_at yet, record their service period start date
      if (assignedId) {
        const agentRef = doc(db, 'admins', assignedId);
        const agentSnap = await getDoc(agentRef);
        if (agentSnap.exists()) {
          const agent = agentSnap.data() as AdminUser;
          if (!agent.first_assigned_at) {
            await setDoc(agentRef, {
              ...agent,
              first_assigned_at: now,
              updated_at: now,
            });
          }
        }
      }

      await addActivityLog(
        'admin',
        isEdit ? 'Updated Company Contact' : 'Added Company Contact',
        'company_contact',
        `${company_name} — ${vacancy_title} (${contact_number})`,
        contactId
      );
      return { success: true, contact: payload };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to save company contact.' };
    }
  },

  async deleteCompanyContact(contactId: string): Promise<{ success: boolean; error?: string }> {
    try {
      await deleteDoc(doc(db, 'company_contacts', contactId));
      await addActivityLog('admin', 'Deleted Company Contact', 'company_contact', contactId, contactId);
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to delete contact.' };
    }
  },

  async syncCompanyContactsFromVacancies(): Promise<{
    success: boolean;
    addedCount: number;
    error?: string;
  }> {
    try {
      const [jobsSnap, reqsSnap, contactsSnap] = await Promise.all([
        getDocs(collection(db, 'jobs')),
        getDocs(collection(db, 'ad_requests')),
        getDocs(collection(db, 'company_contacts')),
      ]);

      const existingContacts = contactsSnap.docs.map((d) => d.data() as CompanyContact);
      const existingKeys = new Set(
        existingContacts.map(
          (c) =>
            `${(c.company_name || '').toLowerCase().trim()}_${(c.contact_number || '').replace(/\s+/g, '')}_${(c.vacancy_title || '').toLowerCase().trim()}`
        )
      );

      const now = new Date().toISOString();
      let addedCount = 0;

      for (const jobDoc of jobsSnap.docs) {
        const j = jobDoc.data() as Job;
        const phone = (j.contact_phone || j.whatsapp_number || '').trim();
        if (!phone || !j.company_name || !j.title) continue;
        const key = `${j.company_name.toLowerCase().trim()}_${phone.replace(/\s+/g, '')}_${j.title.toLowerCase().trim()}`;
        if (existingKeys.has(key)) continue;
        existingKeys.add(key);

        const contactId = `cc_job_${j.id}`;
        const contact: CompanyContact = {
          id: contactId,
          company_name: j.company_name,
          employer_contact_person: null,
          contact_number: phone,
          email_address: j.contact_email || null,
          vacancy_title: j.title,
          related_vacancy_url: j.slug ? `https://jobsmart.lk/jobs/${j.slug}` : null,
          related_job_id: j.id,
          referrer_id: j.referred_by_id || j.referrer_id || null,
          referrer_name: j.referred_by_name || null,
          contact_source: j.referred_by_id || j.referrer_id ? 'Referrer Submission' : 'Approved Job Vacancy',
          admin_notes: `Synced from Vacancy #${j.job_code || j.id.slice(0, 6)}`,
          assignment_status: 'unassigned',
          assigned_agent_id: null,
          assigned_agent_name: null,
          assigned_at: null,
          assignment_history: [],
          latest_call_status: null,
          latest_call_outcome: null,
          latest_q1_answer: null,
          latest_q2_answer: null,
          conversion_confirmed_by_admin: false,
          conversion_confirmed_at: null,
          date_added: now,
          updated_at: now,
        };
        await setDoc(doc(db, 'company_contacts', contactId), contact);
        addedCount++;
      }

      for (const reqDoc of reqsSnap.docs) {
        const r = reqDoc.data() as AdRequest;
        const phone = (r.phone || r.whatsapp || '').trim();
        if (!phone || !r.company_name || !r.job_title) continue;
        const key = `${r.company_name.toLowerCase().trim()}_${phone.replace(/\s+/g, '')}_${r.job_title.toLowerCase().trim()}`;
        if (existingKeys.has(key)) continue;
        existingKeys.add(key);

        const contactId = `cc_req_${r.id}`;
        const contact: CompanyContact = {
          id: contactId,
          company_name: r.company_name,
          employer_contact_person: r.contact_person || null,
          contact_number: phone,
          email_address: r.email || null,
          vacancy_title: r.job_title,
          related_vacancy_url: null,
          related_job_id: r.published_job_id || null,
          referrer_id: r.referrer_id || null,
          referrer_name: r.referrer_name || null,
          contact_source: r.referrer_id ? 'Referrer Submission' : 'Employer Ad Request',
          admin_notes: r.reference_code ? `Ad Request Ref: ${r.reference_code}` : null,
          assignment_status: 'unassigned',
          assigned_agent_id: null,
          assigned_agent_name: null,
          assigned_at: null,
          assignment_history: [],
          latest_call_status: null,
          latest_call_outcome: null,
          latest_q1_answer: null,
          latest_q2_answer: null,
          conversion_confirmed_by_admin: false,
          conversion_confirmed_at: null,
          date_added: now,
          updated_at: now,
        };
        await setDoc(doc(db, 'company_contacts', contactId), contact);
        addedCount++;
      }

      if (addedCount > 0) {
        await addActivityLog(
          'admin',
          `Synced ${addedCount} Company Contacts from Vacancies & Requests`,
          'company_contact',
          `Added ${addedCount} new employer contacts`,
          null
        );
      }

      return { success: true, addedCount };
    } catch (error: any) {
      return { success: false, addedCount: 0, error: error?.message || 'Failed to sync contacts.' };
    }
  },

  async assignContactsToAgent(
    contactIds: string[],
    agentId: string | null,
    adminUsername = 'admin'
  ): Promise<{ success: boolean; count: number; error?: string }> {
    if (!contactIds.length) {
      return { success: false, count: 0, error: 'Please select at least one company contact.' };
    }
    try {
      const now = new Date().toISOString();
      let agent: AdminUser | null = null;
      if (agentId) {
        const aSnap = await getDoc(doc(db, 'admins', agentId));
        if (!aSnap.exists()) return { success: false, count: 0, error: 'Selected Call Centre Agent not found.' };
        agent = aSnap.data() as AdminUser;
        if (!agent.first_assigned_at) {
          await saveAccountRecord(agentId, {
            ...agent,
            first_assigned_at: now,
            updated_at: now,
          });
        }
      }

      let updatedCount = 0;
      for (const cid of contactIds) {
        const cRef = doc(db, 'company_contacts', cid);
        const cSnap = await getDoc(cRef);
        if (!cSnap.exists()) continue;
        const existing = cSnap.data() as CompanyContact;
        const history = Array.isArray(existing.assignment_history) ? [...existing.assignment_history] : [];
        if (agent) {
          history.push({
            agent_id: agent.id,
            agent_name: agent.full_name,
            assigned_at: now,
            assigned_by: adminUsername,
          });
        }

        const updated: CompanyContact = {
          ...existing,
          assigned_agent_id: agent ? agent.id : null,
          assigned_agent_name: agent ? agent.full_name : null,
          assigned_at: agent ? now : null,
          assignment_status: agent
            ? existing.assignment_status === 'unassigned'
              ? 'assigned'
              : existing.assignment_status
            : 'unassigned',
          assignment_history: history,
          updated_at: now,
        };
        await setDoc(cRef, updated);
        updatedCount++;
      }

      await addActivityLog(
        adminUsername,
        agent
          ? `Assigned ${updatedCount} Company Contacts to ${agent.full_name}`
          : `Unassigned ${updatedCount} Company Contacts`,
        'company_contact',
        agent ? `Agent: ${agent.full_name} (${agent.agent_code || agent.username})` : 'Unassigned',
        agent?.id || null
      );
      return { success: true, count: updatedCount };
    } catch (error: any) {
      return { success: false, count: 0, error: error?.message || 'Failed to assign contacts.' };
    }
  },

  async autoDistributeCompanyContacts(
    adminUsername = 'super_admin'
  ): Promise<{ success: boolean; distributedCount: number; activeAgentsCount: number; error?: string }> {
    try {
      const [agents, contacts] = await Promise.all([
        this.getCallCentreAgents(),
        this.getCompanyContacts(),
      ]);

      const activeAgents = agents.filter(
        (a) => a.is_active && (a.account_status || 'active') === 'active'
      );
      if (activeAgents.length === 0) {
        return {
          success: false,
          distributedCount: 0,
          activeAgentsCount: 0,
          error: 'No active Call Centre Agents found. Please create or activate at least one agent first.',
        };
      }

      const unassignedContacts = contacts.filter((c) => !c.assigned_agent_id || c.assignment_status === 'unassigned');
      if (unassignedContacts.length === 0) {
        return {
          success: false,
          distributedCount: 0,
          activeAgentsCount: activeAgents.length,
          error: 'All company contacts are already assigned.',
        };
      }

      // Compute current workload per active agent for balanced random distribution
      const loadMap = new Map<string, number>();
      activeAgents.forEach((a) => loadMap.set(a.id, 0));
      contacts.forEach((c) => {
        if (c.assigned_agent_id && loadMap.has(c.assigned_agent_id)) {
          loadMap.set(c.assigned_agent_id, (loadMap.get(c.assigned_agent_id) || 0) + 1);
        }
      });

      // Shuffle unassigned contacts so distribution is randomized while balancing counts
      const shuffled = [...unassignedContacts].sort(() => Math.random() - 0.5);
      const now = new Date().toISOString();
      const agentsTouched = new Set<string>();

      for (const contact of shuffled) {
        // Pick active agent with lowest current load (random tie-break)
        const sortedAgents = [...activeAgents].sort((a, b) => {
          const diff = (loadMap.get(a.id) || 0) - (loadMap.get(b.id) || 0);
          return diff !== 0 ? diff : Math.random() - 0.5;
        });
        const chosen = sortedAgents[0];
        loadMap.set(chosen.id, (loadMap.get(chosen.id) || 0) + 1);
        agentsTouched.add(chosen.id);

        const history = Array.isArray(contact.assignment_history) ? [...contact.assignment_history] : [];
        history.push({
          agent_id: chosen.id,
          agent_name: chosen.full_name,
          assigned_at: now,
          assigned_by: `${adminUsername} (Auto-Distribution)`,
        });

        const updated: CompanyContact = {
          ...contact,
          assigned_agent_id: chosen.id,
          assigned_agent_name: chosen.full_name,
          assigned_at: now,
          assignment_status: 'assigned',
          assignment_history: history,
          updated_at: now,
        };
        await setDoc(doc(db, 'company_contacts', contact.id), updated);
      }

      // Ensure first_assigned_at is set on any newly assigned agent
      for (const agentId of agentsTouched) {
        const agent = activeAgents.find((a) => a.id === agentId);
        if (agent && !agent.first_assigned_at) {
          await saveAccountRecord(agent.id, {
            ...agent,
            first_assigned_at: now,
            updated_at: now,
          });
        }
      }

      await addActivityLog(
        adminUsername,
        `Auto-Distributed ${shuffled.length} Company Contacts Across ${activeAgents.length} Active Agents`,
        'company_contact',
        `Distributed ${shuffled.length} contacts evenly`,
        null
      );

      return {
        success: true,
        distributedCount: shuffled.length,
        activeAgentsCount: activeAgents.length,
      };
    } catch (error: any) {
      return {
        success: false,
        distributedCount: 0,
        activeAgentsCount: 0,
        error: error?.message || 'Failed to auto-distribute company contacts.',
      };
    }
  },

  // ----------------------------------------------------------------------------
  // CALL REPORTS, MANDATORY QUESTIONS & ADMIN CONVERSION CONFIRMATION
  // ----------------------------------------------------------------------------
  async submitAgentCallReport(
    reportInput: {
      agent_id: string;
      contact_id: string;
      call_date_time?: string;
      call_status: 'Completed' | 'No Answer' | 'Busy / Line Engaged' | 'Invalid Number' | 'Follow-up Scheduled';
      call_duration?: string;
      call_outcome: CallOutcomeOption;
      mandatory_q1_accepted_paid_ad: MandatoryQuestion1Option;
      mandatory_q2_willing_to_publish_paid_ad: MandatoryQuestion2Option;
      agent_comments: string;
      follow_up_date?: string | null;
    }
  ): Promise<{ success: boolean; report?: AgentCallReport; error?: string }> {
    try {
      const [agentSnap, contactSnap] = await Promise.all([
        getDoc(doc(db, 'admins', reportInput.agent_id)),
        getDoc(doc(db, 'company_contacts', reportInput.contact_id)),
      ]);

      if (!agentSnap.exists()) return { success: false, error: 'Call Centre Agent account not found.' };
      if (!contactSnap.exists()) return { success: false, error: 'Assigned company contact not found.' };

      const agent = agentSnap.data() as AdminUser;
      const contact = contactSnap.data() as CompanyContact;

      if (contact.assigned_agent_id !== agent.id) {
        return { success: false, error: 'You can only submit call reports for companies assigned to your account.' };
      }

      if (!reportInput.mandatory_q1_accepted_paid_ad || !reportInput.mandatory_q2_willing_to_publish_paid_ad) {
        return { success: false, error: 'Both mandatory employer paid advertisement questions must be answered.' };
      }

      const now = new Date().toISOString();
      const reportId = `cr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      const isPotentialConversion =
        reportInput.mandatory_q1_accepted_paid_ad === 'Yes' ||
        reportInput.mandatory_q2_willing_to_publish_paid_ad === 'Yes' ||
        reportInput.call_outcome === 'Employer Agreed to Paid Advertisement' ||
        reportInput.call_outcome === 'Payment Pending';

      const payload: AgentCallReport = {
        id: reportId,
        contact_id: contact.id,
        company_name: contact.company_name,
        contact_number: contact.contact_number,
        vacancy_title: contact.vacancy_title,
        related_vacancy_url: contact.related_vacancy_url || null,
        agent_id: agent.id,
        agent_name: agent.full_name,
        agent_code: agent.agent_code || agent.username,
        call_date_time: reportInput.call_date_time || now,
        call_status: reportInput.call_status,
        call_duration: reportInput.call_duration ? sanitizeInput(reportInput.call_duration).trim().slice(0, 40) : null,
        call_outcome: reportInput.call_outcome,
        mandatory_q1_accepted_paid_ad: reportInput.mandatory_q1_accepted_paid_ad,
        mandatory_q2_willing_to_publish_paid_ad: reportInput.mandatory_q2_willing_to_publish_paid_ad,
        agent_comments: sanitizeInput(reportInput.agent_comments || '').trim().slice(0, 2000),
        follow_up_date: reportInput.follow_up_date || null,
        admin_feedback: null,
        // Agents can NEVER automatically mark a conversion as confirmed; Admin must verify payment
        conversion_status: isPotentialConversion ? 'pending_admin_verification' : 'not_converted',
        confirmed_by_admin: null,
        confirmed_at: null,
        created_at: now,
        updated_at: now,
      };

      await setDoc(doc(db, 'agent_call_reports', reportId), payload);

      // Update company contact status based on report (keeping conversion unconfirmed until Admin verifies)
      let nextAssignmentStatus: CompanyContact['assignment_status'] = 'called';
      if (
        reportInput.call_outcome === 'Follow-up Needed' ||
        reportInput.call_outcome === 'Call Back Later' ||
        reportInput.mandatory_q2_willing_to_publish_paid_ad === 'Follow-up Required'
      ) {
        nextAssignmentStatus = 'follow_up';
      } else if (
        reportInput.call_outcome === 'Not Interested' ||
        reportInput.call_outcome === 'Wrong Number' ||
        reportInput.call_outcome === 'Vacancy Already Closed'
      ) {
        nextAssignmentStatus = 'not_interested';
      } else if (contact.conversion_confirmed_by_admin) {
        nextAssignmentStatus = 'converted_paid_ad';
      }

      const updatedContact: CompanyContact = {
        ...contact,
        assignment_status: nextAssignmentStatus,
        latest_call_status: reportInput.call_status,
        latest_call_outcome: reportInput.call_outcome,
        latest_q1_answer: reportInput.mandatory_q1_accepted_paid_ad,
        latest_q2_answer: reportInput.mandatory_q2_willing_to_publish_paid_ad,
        updated_at: now,
      };
      await setDoc(doc(db, 'company_contacts', contact.id), updatedContact);

      await addActivityLog(
        agent.username,
        `Submitted Call Report (${reportInput.call_outcome})`,
        'agent_call_report',
        `${contact.company_name} — Q1: ${reportInput.mandatory_q1_accepted_paid_ad} | Q2: ${reportInput.mandatory_q2_willing_to_publish_paid_ad}`,
        reportId
      );

      return { success: true, report: payload };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to submit call report.' };
    }
  },

  async getAgentCallReports(agentId?: string): Promise<AgentCallReport[]> {
    try {
      const docs = await fetchCollectionWithFallback('agent_call_reports', {
        limit: 1000,
        timeoutMs: 12000,
        filters: agentId ? [['agent_id', agentId]] : [],
      });
      const list = docs
        .map((d) => d.data as AgentCallReport)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
      if (agentId) {
        return list.filter((r) => r.agent_id === agentId);
      }
      return list;
    } catch {
      return [];
    }
  },

  async reviewCallReportAndConversion(params: {
    reportId: string;
    conversionStatus: 'confirmed' | 'rejected' | 'pending_admin_verification' | 'not_converted';
    adminFeedback?: string;
    adminUsername?: string;
  }): Promise<{ success: boolean; error?: string }> {
    try {
      const repRef = doc(db, 'agent_call_reports', params.reportId);
      const repSnap = await getDoc(repRef);
      if (!repSnap.exists()) return { success: false, error: 'Call report not found.' };

      const existing = repSnap.data() as AgentCallReport;
      const now = new Date().toISOString();
      const isConfirmed = params.conversionStatus === 'confirmed';

      const updatedReport: AgentCallReport = {
        ...existing,
        conversion_status: params.conversionStatus,
        admin_feedback:
          params.adminFeedback !== undefined
            ? sanitizeInput(params.adminFeedback).trim().slice(0, 1000) || null
            : existing.admin_feedback,
        confirmed_by_admin: isConfirmed ? params.adminUsername || 'super_admin' : null,
        confirmed_at: isConfirmed ? now : null,
        updated_at: now,
      };
      await setDoc(repRef, updatedReport);

      // Sync conversion confirmation to the CompanyContact record
      const contactRef = doc(db, 'company_contacts', existing.contact_id);
      const contactSnap = await getDoc(contactRef);
      if (contactSnap.exists()) {
        const contact = contactSnap.data() as CompanyContact;
        await setDoc(contactRef, {
          ...contact,
          conversion_confirmed_by_admin: isConfirmed,
          conversion_confirmed_at: isConfirmed ? now : null,
          assignment_status: isConfirmed ? 'converted_paid_ad' : contact.assignment_status === 'converted_paid_ad' ? 'called' : contact.assignment_status,
          updated_at: now,
        });
      }

      await addActivityLog(
        params.adminUsername || 'super_admin',
        isConfirmed
          ? `Confirmed Paid Ad Conversion for Agent ${existing.agent_name}`
          : `Updated Call Report Conversion Status (${params.conversionStatus})`,
        'agent_call_report',
        `${existing.company_name} — ${existing.vacancy_title}`,
        existing.id
      );

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to update call report conversion status.' };
    }
  },

  async getCallAgentDashboard(agentId: string): Promise<{
    agent: AdminUser | null;
    assignedContacts: CompanyContact[];
    callReports: AgentCallReport[];
    withdrawals: ReferrerPayout[];
    policy: CallCentrePolicySettings;
    stats: {
      totalAssignedCompanies: number;
      totalCallsMade: number;
      pendingCalls: number;
      followUpCalls: number;
      successfulPaidConversions: number;
      pendingConversionVerifications: number;
      failedOrNotInterestedCalls: number;
      monthlyCallsCount: number;
      monthlyConversionsCount: number;
      requiredConversions: number;
      remainingConversions: number;
      requiredServiceDays: number;
      completedServiceDays: number;
      servicePeriodCompleted: boolean;
      conditionsMetForEligibility: boolean;
      paymentEligibilityStatus: 'Not Eligible' | 'Eligible (Pending Admin Confirmation)' | 'Eligible';
      approvedEarningsLkr: number;
      totalWithdrawnLkr: number;
      lockedWithdrawalLkr: number;
      currentAvailableBalanceLkr: number;
    };
  }> {
    try {
      const [agentData, contactsDocs, reportsDocs, payoutsDocs, policy] = await Promise.all([
        fetchDocWithFallback('admins', agentId, 8000),
        fetchCollectionWithFallback('company_contacts', { limit: 1000, timeoutMs: 12000, filters: [['assigned_agent_id', agentId]] }),
        fetchCollectionWithFallback('agent_call_reports', { limit: 1000, timeoutMs: 12000, filters: [['agent_id', agentId]] }),
        fetchCollectionWithFallback('referrer_payouts', { limit: 1000, timeoutMs: 12000, filters: [['referrer_id', agentId]] }),
        this.getCallCentrePolicy(),
      ]);

      const agent = agentData ? (agentData as AdminUser) : null;
      const myContacts = contactsDocs
        .map((d) => d.data as CompanyContact)
        .filter((c) => c.assigned_agent_id === agentId)
        .sort((a, b) => (b.assigned_at || b.date_added || '').localeCompare(a.assigned_at || a.date_added || ''));

      const myReports = reportsDocs
        .map((d) => d.data as AgentCallReport)
        .filter((r) => r.agent_id === agentId)
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

      const myWithdrawals = payoutsDocs
        .map((d) => d.data as ReferrerPayout)
        .filter((p) => p.user_id === agentId || p.referrer_id === agentId)
        .sort((a, b) => (b.requested_at || '').localeCompare(a.requested_at || ''));

      const totalAssignedCompanies = myContacts.length;
      const totalCallsMade = myReports.length;
      const calledContactIds = new Set(myReports.map((r) => r.contact_id));
      const pendingCalls = myContacts.filter((c) => !calledContactIds.has(c.id)).length;
      const followUpCalls = myContacts.filter((c) => c.assignment_status === 'follow_up').length;

      // Count unique company contacts or confirmed call reports verified by Admin as Paid Ad Conversions
      const confirmedContactIds = new Set<string>();
      myContacts.forEach((c) => {
        if (c.conversion_confirmed_by_admin) confirmedContactIds.add(c.id);
      });
      myReports.forEach((r) => {
        if (r.conversion_status === 'confirmed') confirmedContactIds.add(r.contact_id);
      });
      const successfulPaidConversions = confirmedContactIds.size;

      const pendingConversionVerifications = myReports.filter(
        (r) => r.conversion_status === 'pending_admin_verification'
      ).length;

      const failedOrNotInterestedCalls = myContacts.filter(
        (c) => c.assignment_status === 'not_interested'
      ).length;

      const now = new Date();
      const currentMonthPrefix = now.toISOString().slice(0, 7);
      const monthlyCallsCount = myReports.filter((r) => (r.created_at || '').startsWith(currentMonthPrefix)).length;
      const monthlyConversionsCount = myReports.filter(
        (r) => r.conversion_status === 'confirmed' && (r.confirmed_at || r.created_at || '').startsWith(currentMonthPrefix)
      ).length;

      // Calculate 1-month (configurable days) service period from first_assigned_at or earliest contact assignment
      const earliestAssignedIso =
        agent?.first_assigned_at ||
        myContacts
          .map((c) => c.assigned_at || c.date_added)
          .filter(Boolean)
          .sort()[0] ||
        null;

      let completedServiceDays = 0;
      if (earliestAssignedIso) {
        const startMs = new Date(earliestAssignedIso).getTime();
        if (!Number.isNaN(startMs)) {
          completedServiceDays = Math.max(0, Math.floor((Date.now() - startMs) / (1000 * 60 * 60 * 24)));
        }
      }

      const requiredConversions = policy.required_conversions || 30;
      const requiredServiceDays = policy.required_service_days || 30;
      const remainingConversions = Math.max(0, requiredConversions - successfulPaidConversions);
      const servicePeriodCompleted = completedServiceDays >= requiredServiceDays;
      const conditionsMetForEligibility =
        successfulPaidConversions >= requiredConversions && servicePeriodCompleted;

      const adminConfirmedEligibility = Boolean(agent?.eligibility_confirmed_by_admin);

      let paymentEligibilityStatus: 'Not Eligible' | 'Eligible (Pending Admin Confirmation)' | 'Eligible' =
        'Not Eligible';
      if (adminConfirmedEligibility) {
        paymentEligibilityStatus = 'Eligible';
      } else if (conditionsMetForEligibility) {
        paymentEligibilityStatus = 'Eligible (Pending Admin Confirmation)';
      }

      // CRITICAL RULE: Agent's balance must remain Rs. 0 until Super Admin confirms payment eligibility conditions are satisfied
      const approvedEarningsLkr = adminConfirmedEligibility ? Math.max(0, Number(agent?.approved_earnings_lkr || 0)) : 0;

      const totalWithdrawnLkr = myWithdrawals
        .filter((p) => p.status === 'paid')
        .reduce((sum, p) => sum + (p.amount_lkr || 0), 0);

      const lockedWithdrawalLkr = myWithdrawals
        .filter(
          (p) =>
            p.status === 'pending' ||
            p.status === 'under_review' ||
            p.status === 'approved' ||
            p.status === 'processing'
        )
        .reduce((sum, p) => sum + (p.amount_lkr || 0), 0);

      const currentAvailableBalanceLkr = adminConfirmedEligibility
        ? Math.max(0, approvedEarningsLkr - totalWithdrawnLkr - lockedWithdrawalLkr)
        : 0;

      return {
        agent: agent ? stripSensitiveUserFields(agent) : null,
        assignedContacts: myContacts,
        callReports: myReports,
        withdrawals: myWithdrawals,
        policy,
        stats: {
          totalAssignedCompanies,
          totalCallsMade,
          pendingCalls,
          followUpCalls,
          successfulPaidConversions,
          pendingConversionVerifications,
          failedOrNotInterestedCalls,
          monthlyCallsCount,
          monthlyConversionsCount,
          requiredConversions,
          remainingConversions,
          requiredServiceDays,
          completedServiceDays,
          servicePeriodCompleted,
          conditionsMetForEligibility,
          paymentEligibilityStatus,
          approvedEarningsLkr,
          totalWithdrawnLkr,
          lockedWithdrawalLkr,
          currentAvailableBalanceLkr,
        },
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `call_agent_dashboard/${agentId}`);
    }
  },

  async approveAgentEligibilityAndCreditEarnings(params: {
    agentId: string;
    approveEligibility: boolean;
    addPerformanceEarningsLkr?: number;
    reason: string;
    adminUsername?: string;
  }): Promise<{ success: boolean; error?: string }> {
    const cleanReason = sanitizeInput(params.reason || '').trim();
    if (!cleanReason) {
      return { success: false, error: 'A mandatory audit reason/note is required for eligibility and earnings updates.' };
    }
    try {
      const refDoc = doc(db, 'admins', params.agentId);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) return { success: false, error: 'Call Centre Agent not found.' };
      const existing = snap.data() as AdminUser;
      const now = new Date().toISOString();
      const addedAmount = Math.max(0, Number(params.addPerformanceEarningsLkr || 0));
      const nextEarnings = params.approveEligibility
        ? Number(existing.approved_earnings_lkr || 0) + addedAmount
        : 0;

      const updated: AdminUser = {
        ...existing,
        eligibility_status: params.approveEligibility ? 'eligible' : 'not_eligible',
        eligibility_confirmed_by_admin: params.approveEligibility,
        eligibility_confirmed_at: params.approveEligibility ? existing.eligibility_confirmed_at || now : null,
        approved_earnings_lkr: nextEarnings,
        updated_at: now,
      };
      await saveAccountRecord(params.agentId, updated);

      if (addedAmount > 0 && params.approveEligibility) {
        await this.recordFinancialTransaction({
          user_id: existing.id,
          user_name: existing.full_name,
          user_role: 'call_agent',
          type: 'agent_salary_credit',
          amount_lkr: addedAmount,
          related_entity_id: existing.id,
          reason: cleanReason,
          created_by: params.adminUsername || 'super_admin',
        });
      }

      await addActivityLog(
        params.adminUsername || 'super_admin',
        params.approveEligibility
          ? `Approved Agent Eligibility & Credited Rs. ${addedAmount.toLocaleString()} (${existing.full_name})`
          : `Revoked Agent Eligibility (${existing.full_name})`,
        'call_agent_finance',
        `Reason: ${cleanReason} | Total Approved Earnings: Rs. ${nextEarnings.toLocaleString()}`,
        existing.id
      );

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to update agent eligibility and earnings.' };
    }
  },

  async adjustAgentBalance(params: {
    agentId: string;
    newApprovedEarningsLkr: number;
    reason: string;
    adminUsername?: string;
  }): Promise<{ success: boolean; error?: string }> {
    const cleanReason = sanitizeInput(params.reason || '').trim();
    if (!cleanReason) {
      return { success: false, error: 'Mandatory reason is required for any manual balance adjustment.' };
    }
    try {
      const refDoc = doc(db, 'admins', params.agentId);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) return { success: false, error: 'Agent not found.' };
      const existing = snap.data() as AdminUser;
      const prev = Number(existing.approved_earnings_lkr || 0);
      const next = Math.max(0, Number(params.newApprovedEarningsLkr || 0));
      const delta = next - prev;
      const now = new Date().toISOString();

      await saveAccountRecord(params.agentId, {
        ...existing,
        approved_earnings_lkr: next,
        updated_at: now,
      });

      await this.recordFinancialTransaction({
        user_id: existing.id,
        user_name: existing.full_name,
        user_role: 'call_agent',
        type: 'agent_balance_adjustment',
        amount_lkr: delta,
        related_entity_id: existing.id,
        reason: `${cleanReason} (Adjusted from Rs. ${prev} to Rs. ${next})`,
        created_by: params.adminUsername || 'super_admin',
      });

      await addActivityLog(
        params.adminUsername || 'super_admin',
        `Adjusted Call Centre Agent Balance (${existing.full_name})`,
        'call_agent_finance',
        `From Rs. ${prev} to Rs. ${next} — Reason: ${cleanReason}`,
        existing.id
      );
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to adjust agent balance.' };
    }
  },

  // ----------------------------------------------------------------------------
  // PAID ADVERTISEMENT & REFERRER RS. 500 COMMISSION CONFIRMATION / REVERSAL
  // ----------------------------------------------------------------------------
  async updateVacancyPaidAdAndCommission(params: {
    entityType: 'job' | 'ad_request';
    entityId: string;
    adType: 'free' | 'paid';
    adPaymentStatus: 'not_applicable' | 'pending' | 'paid' | 'refunded';
    action: 'update_type' | 'confirm_paid_and_credit_500' | 'reverse_commission';
    reason?: string;
    adminUsername?: string;
  }): Promise<{ success: boolean; error?: string }> {
    try {
      const policy = await this.getCallCentrePolicy();
      const commissionRate = policy.referrer_paid_ad_commission_lkr || 500;
      const now = new Date().toISOString();
      const adminUser = params.adminUsername || 'super_admin';

      if (params.action === 'reverse_commission' && (!params.reason || !params.reason.trim())) {
        return { success: false, error: 'A mandatory reason is required to reverse a credited referrer commission.' };
      }

      const collectionName = params.entityType === 'job' ? 'jobs' : 'ad_requests';
      const refDoc = doc(db, collectionName, params.entityId);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) return { success: false, error: 'Vacancy record not found.' };

      const record = snap.data() as any;
      const referrerId = record.referred_by_id || record.referrer_id || null;
      const referrerName = record.referred_by_name || record.referrer_name || 'Referrer';
      const title = record.title || record.job_title || 'Vacancy';

      let nextAdType: 'free' | 'paid' = params.adType;
      let nextPaymentStatus = params.adPaymentStatus;
      let nextCommissionStatus: 'not_eligible' | 'pending_payment' | 'credited' | 'reversed' =
        record.commission_status || 'not_eligible';
      let nextCommissionAmount = Number(record.commission_amount_lkr || 0);
      let nextTxId = record.commission_tx_id || null;

      // Check linked record across both jobs and ad_requests to guarantee idempotency
      let linkedAdRequestDoc: { id: string; data: any } | null = null;
      if (params.entityType === 'job') {
        const reqsSnap = await getDocs(
          query(collection(db, 'ad_requests'), where('published_job_id', '==', params.entityId))
        );
        if (!reqsSnap.empty) {
          const d = reqsSnap.docs[0];
          linkedAdRequestDoc = { id: d.id, data: d.data() };
        }
      }

      if (
        params.action === 'confirm_paid_and_credit_500' &&
        (record.commission_status === 'credited' ||
          linkedAdRequestDoc?.data?.commission_status === 'credited')
      ) {
        return {
          success: false,
          error: 'Commission has already been credited once for this Paid Advertisement.',
        };
      }

      if (params.action === 'confirm_paid_and_credit_500') {
        nextAdType = 'paid';
        nextPaymentStatus = 'paid';
        if (referrerId) {
          nextCommissionStatus = 'credited';
          nextCommissionAmount = commissionRate;
          const ftx = await this.recordFinancialTransaction({
            user_id: referrerId,
            user_name: referrerName,
            user_role: 'referrer',
            type: 'referrer_commission_credit',
            amount_lkr: commissionRate,
            related_entity_id: params.entityId,
            reason: params.reason?.trim() || `Confirmed Paid Advertisement: ${title}`,
            created_by: adminUser,
          });
          nextTxId = ftx.id;
        } else {
          nextCommissionStatus = 'not_eligible';
          nextCommissionAmount = 0;
        }
      } else if (params.action === 'reverse_commission') {
        nextAdType = params.adType;
        nextPaymentStatus = params.adPaymentStatus === 'paid' ? 'refunded' : params.adPaymentStatus;
        nextCommissionStatus = 'reversed';
        const prevAmount = nextCommissionAmount || commissionRate;
        nextCommissionAmount = 0;

        if (referrerId) {
          await this.recordFinancialTransaction({
            user_id: referrerId,
            user_name: referrerName,
            user_role: 'referrer',
            type: 'referrer_commission_reversal',
            amount_lkr: -prevAmount,
            related_entity_id: params.entityId,
            reason: params.reason!.trim(),
            created_by: adminUser,
          });
        }
      } else {
        // update_type
        if (nextAdType === 'free') {
          nextPaymentStatus = 'not_applicable';
          nextCommissionStatus = 'not_eligible';
          nextCommissionAmount = 0;
        } else if (nextAdType === 'paid' && nextCommissionStatus !== 'credited') {
          nextCommissionStatus = 'pending_payment';
          nextCommissionAmount = 0;
        }
      }

      const updatedRecord = {
        ...record,
        ad_type: nextAdType,
        ad_payment_status: nextPaymentStatus,
        commission_status: nextCommissionStatus,
        commission_amount_lkr: nextCommissionAmount,
        referral_commission_lkr: nextCommissionAmount,
        commission_tx_id: nextTxId,
        commission_approved_by: nextCommissionStatus === 'credited' ? adminUser : record.commission_approved_by || null,
        commission_approved_at: nextCommissionStatus === 'credited' ? now : record.commission_approved_at || null,
        commission_reversal_reason:
          params.action === 'reverse_commission' ? params.reason?.trim() || null : record.commission_reversal_reason || null,
        updated_at: now,
      };

      await setDoc(refDoc, updatedRecord);

      // Bidirectional sync between ad_requests and published jobs
      if (params.entityType === 'ad_request' && record.published_job_id) {
        const jobRef = doc(db, 'jobs', record.published_job_id);
        const jobSnap = await getDoc(jobRef);
        if (jobSnap.exists()) {
          await setDoc(jobRef, {
            ...jobSnap.data(),
            ad_type: nextAdType,
            ad_payment_status: nextPaymentStatus,
            commission_status: nextCommissionStatus,
            commission_amount_lkr: nextCommissionAmount,
            referral_commission_lkr: nextCommissionAmount,
            commission_tx_id: nextTxId,
            updated_at: now,
          });
        }
      } else if (params.entityType === 'job' && linkedAdRequestDoc) {
        const syncedReqPaymentStatus =
          nextAdType === 'free'
            ? 'waived'
            : nextPaymentStatus === 'paid'
            ? 'paid'
            : nextPaymentStatus === 'refunded'
            ? 'refunded'
            : linkedAdRequestDoc.data.payment_status === 'pending_verification'
            ? 'pending_verification'
            : 'unpaid';
        await setDoc(doc(db, 'ad_requests', linkedAdRequestDoc.id), {
          ...linkedAdRequestDoc.data,
          ad_type: nextAdType,
          ad_payment_status: nextPaymentStatus,
          payment_status: syncedReqPaymentStatus,
          commission_status: nextCommissionStatus,
          commission_amount_lkr: nextCommissionAmount,
          referral_commission_lkr: nextCommissionAmount,
          commission_tx_id: nextTxId,
          updated_at: now,
        });
      }

      invalidatePublicCaches();
      await addActivityLog(
        adminUser,
        params.action === 'confirm_paid_and_credit_500'
          ? `Confirmed Paid Ad & Credited Rs. ${nextCommissionAmount} Commission`
          : params.action === 'reverse_commission'
          ? `Reversed Paid Ad Commission (${title})`
          : `Updated Vacancy Ad Type to ${nextAdType.toUpperCase()} (${nextPaymentStatus})`,
        'finance_commission',
        `${title} · Referrer: ${referrerName}${params.reason ? ` · Note: ${params.reason}` : ''}`,
        params.entityId
      );

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to update Paid Advertisement & Commission status.' };
    }
  },

  // ----------------------------------------------------------------------------
  // UNIFIED BALANCE-LOCKING WITHDRAWAL REQUEST & PROCESSING SYSTEM
  // ----------------------------------------------------------------------------
  async requestUserWithdrawal(params: {
    userId: string;
    userRole: 'referrer' | 'call_agent';
    amountLkr?: number;
  }): Promise<{ success: boolean; payout?: ReferrerPayout; error?: string }> {
    try {
      const policy = await this.getCallCentrePolicy();
      const minWithdrawal = policy.min_withdrawal_lkr || 500;

      let user: AdminUser | null = null;
      let availableBalanceLkr = 0;

      if (params.userRole === 'referrer') {
        const dash = await this.getReferrerDashboard(params.userId);
        user = dash.referrer;
        availableBalanceLkr = dash.stats.availableBalanceLkr;
      } else {
        const dash = await this.getCallAgentDashboard(params.userId);
        user = dash.agent;
        if (dash.stats.paymentEligibilityStatus !== 'Eligible') {
          return {
            success: false,
            error:
              'You are not yet eligible for withdrawal. You must complete 30 confirmed Paid Ad conversions and 1 full month of service, confirmed by the Super Admin.',
          };
        }
        availableBalanceLkr = dash.stats.currentAvailableBalanceLkr;
      }

      if (!user) {
        return { success: false, error: 'User account not found.' };
      }

      const branch = user.bank_branch || user.branch_name || '';
      const holder = user.bank_account_name || user.account_holder || '';
      const accNo = user.bank_account_no || user.account_number || '';

      if (!user.bank_name || !branch || !holder || !accNo) {
        return {
          success: false,
          error: 'Please complete and save your Bank Account Details before submitting a withdrawal request.',
        };
      }

      const requestedAmount =
        params.amountLkr !== undefined ? Math.floor(Number(params.amountLkr)) : availableBalanceLkr;

      if (!requestedAmount || requestedAmount < minWithdrawal) {
        return {
          success: false,
          error: `Minimum withdrawal request amount is Rs. ${minWithdrawal.toLocaleString()}.`,
        };
      }

      if (requestedAmount > availableBalanceLkr) {
        return {
          success: false,
          error: `Requested amount (Rs. ${requestedAmount.toLocaleString()}) exceeds your available unlocked balance (Rs. ${availableBalanceLkr.toLocaleString()}).`,
        };
      }

      const payoutId = `wd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();

      const payout: ReferrerPayout = {
        id: payoutId,
        referrer_id: user.id,
        referrer_name: user.full_name,
        referrer_email: user.email,
        user_id: user.id,
        user_name: user.full_name,
        user_role: params.userRole,
        amount_lkr: requestedAmount,
        jobs_count: Math.max(1, Math.floor(requestedAmount / 500)),
        bank_name: user.bank_name,
        branch_name: branch,
        account_holder: holder,
        account_number: accNo,
        bank_branch: branch,
        bank_account_name: holder,
        bank_account_no: accNo,
        status: 'pending',
        balance_locked: true,
        payment_reference: null,
        receipt_url: null,
        admin_notes: null,
        notes: null,
        requested_at: now,
        processed_at: null,
        processed_by: null,
      };

      await setDoc(doc(db, 'referrer_payouts', payoutId), payout);
      await this.recordFinancialTransaction({
        user_id: user.id,
        user_name: user.full_name,
        user_role: params.userRole,
        type: 'withdrawal_locked',
        amount_lkr: -requestedAmount,
        related_entity_id: payoutId,
        reason: `Withdrawal Request Submitted & Balance Locked (${user.bank_name} - ${accNo})`,
        created_by: user.username,
      });

      await addActivityLog(
        user.username,
        `Submitted Withdrawal Request (Rs. ${requestedAmount.toLocaleString()})`,
        'withdrawal',
        `${params.userRole.toUpperCase()} · ${user.full_name} · ${user.bank_name} (${branch})`,
        payoutId
      );

      return { success: true, payout };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to submit withdrawal request.' };
    }
  },

  async processAdminWithdrawalRequest(params: {
    payoutId: string;
    status: WithdrawalStatus;
    paymentReference?: string;
    notes?: string;
    receiptUrl?: string;
    adminUsername?: string;
  }): Promise<{ success: boolean; error?: string }> {
    try {
      const refDoc = doc(db, 'referrer_payouts', params.payoutId);
      const snap = await getDoc(refDoc);
      if (!snap.exists()) return { success: false, error: 'Withdrawal request not found.' };

      const existing = snap.data() as ReferrerPayout;
      const now = new Date().toISOString();
      const adminUser = params.adminUsername || 'super_admin';

      const updated: ReferrerPayout = {
        ...existing,
        status: params.status,
        balance_locked: params.status !== 'rejected' && params.status !== 'paid',
        payment_reference:
          params.paymentReference !== undefined
            ? params.paymentReference.trim().slice(0, 200) || null
            : existing.payment_reference,
        receipt_url:
          params.receiptUrl !== undefined ? params.receiptUrl.trim() || null : existing.receipt_url || null,
        notes: params.notes !== undefined ? params.notes.trim().slice(0, 1000) || null : existing.notes,
        admin_notes: params.notes !== undefined ? params.notes.trim().slice(0, 1000) || null : existing.admin_notes || null,
        processed_at: params.status === 'paid' || params.status === 'rejected' ? now : existing.processed_at,
        processed_by: adminUser,
      };

      await setDoc(refDoc, updated);

      if (params.status === 'paid' && existing.status !== 'paid') {
        await this.recordFinancialTransaction({
          user_id: existing.user_id || existing.referrer_id,
          user_name: existing.user_name || existing.referrer_name,
          user_role: existing.user_role || 'referrer',
          type: 'withdrawal_paid',
          amount_lkr: -existing.amount_lkr,
          related_entity_id: existing.id,
          reason: `Withdrawal Marked PAID (Ref: ${updated.payment_reference || 'N/A'})`,
          created_by: adminUser,
        });
      } else if (params.status === 'rejected' && existing.status !== 'rejected') {
        await this.recordFinancialTransaction({
          user_id: existing.user_id || existing.referrer_id,
          user_name: existing.user_name || existing.referrer_name,
          user_role: existing.user_role || 'referrer',
          type: 'withdrawal_rejected_unlocked',
          amount_lkr: existing.amount_lkr,
          related_entity_id: existing.id,
          reason: `Withdrawal Rejected & Locked Balance Released (${updated.notes || 'Admin review'})`,
          created_by: adminUser,
        });
      }

      await addActivityLog(
        adminUser,
        `Updated Withdrawal Status to ${params.status.toUpperCase()}`,
        'withdrawal',
        `${existing.user_name || existing.referrer_name} · Rs. ${existing.amount_lkr.toLocaleString()} (${updated.payment_reference || 'No ref'})`,
        params.payoutId
      );

      return { success: true };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to update withdrawal request.' };
    }
  },

  // ----------------------------------------------------
  // SUPER ADMIN INFRASTRUCTURE & CLOUD STORAGE TERMINALS
  // ----------------------------------------------------
  async getInfrastructureTerminalsSettings(): Promise<InfrastructureTerminalsSettings> {
    const defaultSettings: InfrastructureTerminalsSettings = {
      id: 'infrastructure_terminals',
      primary_firebase_override: {
        projectId: firebaseConfig.projectId,
        appId: firebaseConfig.appId,
        apiKey: firebaseConfig.apiKey,
        authDomain: firebaseConfig.authDomain,
        firestoreDatabaseId: firebaseConfig.firestoreDatabaseId || '(default)',
        storageBucket: firebaseConfig.storageBucket || '',
        messagingSenderId: firebaseConfig.messagingSenderId || '',
        updated_at: new Date().toISOString(),
        updated_by: 'super_admin',
      },
      active_image_storage_terminal_id: null,
      terminals: [],
      updated_at: new Date().toISOString(),
    };

    try {
      const data = await fetchDocWithFallback('settings', 'infrastructure_terminals', 6000);
      if (data) {
        return {
          id: 'infrastructure_terminals',
          primary_firebase_override: data.primary_firebase_override || defaultSettings.primary_firebase_override,
          active_image_storage_terminal_id: data.active_image_storage_terminal_id || null,
          terminals: Array.isArray(data.terminals) ? data.terminals : [],
          updated_at: data.updated_at || new Date().toISOString(),
        };
      }
    } catch {
      // Fallback to default settings
    }
    return defaultSettings;
  },

  async savePrimaryFirebaseOverride(
    config: PrimaryFirebaseEditableConfig,
    actorUsername = 'super_admin'
  ): Promise<{ success: boolean; settings?: InfrastructureTerminalsSettings; error?: string }> {
    try {
      const current = await this.getInfrastructureTerminalsSettings();
      const now = new Date().toISOString();
      const updatedOverride: PrimaryFirebaseEditableConfig = {
        projectId: String(config.projectId || firebaseConfig.projectId).trim().slice(0, 160),
        appId: String(config.appId || firebaseConfig.appId).trim().slice(0, 160),
        apiKey: String(config.apiKey || firebaseConfig.apiKey).trim().slice(0, 200),
        authDomain: String(config.authDomain || firebaseConfig.authDomain).trim().slice(0, 200),
        firestoreDatabaseId: String(config.firestoreDatabaseId || firebaseConfig.firestoreDatabaseId || '(default)').trim().slice(0, 160),
        storageBucket: String(config.storageBucket || firebaseConfig.storageBucket || '').trim().slice(0, 200),
        messagingSenderId: String(config.messagingSenderId || firebaseConfig.messagingSenderId || '').trim().slice(0, 120),
        updated_at: now,
        updated_by: actorUsername,
      };

      const payload: InfrastructureTerminalsSettings = {
        ...current,
        id: 'infrastructure_terminals',
        primary_firebase_override: updatedOverride,
        updated_at: now,
      };

      await setDoc(doc(db, 'settings', 'infrastructure_terminals'), payload);
      await addActivityLog(
        actorUsername,
        'Updated Primary Firebase Terminal Configuration',
        'security',
        `Project: ${updatedOverride.projectId} · DB: ${updatedOverride.firestoreDatabaseId}`,
        'infrastructure_terminals'
      );
      return { success: true, settings: payload };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to save Firebase configuration.' };
    }
  },

  async saveExternalInfrastructureTerminal(
    terminalData: Partial<ExternalInfrastructureTerminal>,
    actorUsername = 'super_admin'
  ): Promise<{ success: boolean; settings?: InfrastructureTerminalsSettings; error?: string }> {
    const cleanName = String(terminalData.name || '').trim().slice(0, 120);
    if (!cleanName) {
      return { success: false, error: 'Terminal name is required.' };
    }

    try {
      const current = await this.getInfrastructureTerminalsSettings();
      const now = new Date().toISOString();
      const existingIdx = terminalData.id
        ? current.terminals.findIndex((t) => t.id === terminalData.id)
        : -1;

      const preset: InfrastructureProviderPreset =
        terminalData.provider_preset === 'aws_s3' ||
        terminalData.provider_preset === 'cloudflare_r2' ||
        terminalData.provider_preset === 'secondary_firebase' ||
        terminalData.provider_preset === 'custom'
          ? terminalData.provider_preset
          : 'aws_s3';

      const termId =
        existingIdx >= 0 && terminalData.id
          ? terminalData.id
          : `term_${preset}_${Date.now().toString().slice(-6)}`;

      const record: ExternalInfrastructureTerminal = {
        id: termId,
        name: cleanName,
        provider_preset: preset,
        purpose:
          terminalData.purpose === 'database_replica' || terminalData.purpose === 'hybrid'
            ? terminalData.purpose
            : 'image_storage',
        status:
          terminalData.status === 'active' || terminalData.status === 'disabled'
            ? terminalData.status
            : 'standby',
        endpoint_url: String(terminalData.endpoint_url || '').trim().slice(0, 300),
        region: String(terminalData.region || 'ap-south-1').trim().slice(0, 80),
        bucket_or_project_id: String(terminalData.bucket_or_project_id || '').trim().slice(0, 160),
        access_key_id: String(terminalData.access_key_id || '').trim().slice(0, 200),
        secret_access_key: String(terminalData.secret_access_key || '').trim().slice(0, 300),
        public_cdn_url: String(terminalData.public_cdn_url || '').trim().slice(0, 300),
        notes: String(terminalData.notes || '').trim().slice(0, 500),
        created_at: existingIdx >= 0 ? current.terminals[existingIdx].created_at : now,
        updated_at: now,
      };

      const nextTerminals = [...current.terminals];
      if (existingIdx >= 0) {
        nextTerminals[existingIdx] = record;
      } else {
        nextTerminals.push(record);
      }

      let activeImgId = current.active_image_storage_terminal_id || null;
      if (record.status === 'active' && (record.purpose === 'image_storage' || record.purpose === 'hybrid')) {
        activeImgId = record.id;
      } else if (activeImgId === record.id && record.status !== 'active') {
        activeImgId = null;
      }

      const payload: InfrastructureTerminalsSettings = {
        ...current,
        id: 'infrastructure_terminals',
        active_image_storage_terminal_id: activeImgId,
        terminals: nextTerminals,
        updated_at: now,
      };

      await setDoc(doc(db, 'settings', 'infrastructure_terminals'), payload);
      await addActivityLog(
        actorUsername,
        existingIdx >= 0
          ? `Updated External Terminal "${record.name}"`
          : `Added External Terminal "${record.name}"`,
        'security',
        `Provider: ${record.provider_preset.toUpperCase()} · Status: ${record.status.toUpperCase()}`,
        record.id
      );

      return { success: true, settings: payload };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to save external terminal.' };
    }
  },

  async deleteExternalInfrastructureTerminal(
    terminalId: string,
    actorUsername = 'super_admin'
  ): Promise<{ success: boolean; settings?: InfrastructureTerminalsSettings; error?: string }> {
    try {
      const current = await this.getInfrastructureTerminalsSettings();
      const target = current.terminals.find((t) => t.id === terminalId);
      const nextTerminals = current.terminals.filter((t) => t.id !== terminalId);
      const payload: InfrastructureTerminalsSettings = {
        ...current,
        id: 'infrastructure_terminals',
        active_image_storage_terminal_id:
          current.active_image_storage_terminal_id === terminalId
            ? null
            : current.active_image_storage_terminal_id,
        terminals: nextTerminals,
        updated_at: new Date().toISOString(),
      };
      await setDoc(doc(db, 'settings', 'infrastructure_terminals'), payload);
      await addActivityLog(
        actorUsername,
        `Deleted External Terminal "${target?.name || terminalId}"`,
        'security',
        terminalId,
        terminalId
      );
      return { success: true, settings: payload };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to delete terminal.' };
    }
  },

  async removeLegacyPasswords(
    actorUsername = 'super_admin'
  ): Promise<{ success: boolean; cleanedAccounts: string[]; error?: string }> {
    try {
      const cleaned: string[] = [];
      const snap = await getDocs(collection(db, 'admins'));
      for (const d of snap.docs) {
        const record = d.data() as AdminUser;
        if (hasLegacyCredentials(record)) {
          await saveAccountRecord(d.id, record);
          cleaned.push(record.username || d.id);
        }
      }
      await addActivityLog(actorUsername, 'Removed Old Stored Passwords', 'security', `${cleaned.length} accounts`);
      return { success: true, cleanedAccounts: cleaned };
    } catch (error: any) {
      return { success: false, cleanedAccounts: [], error: error?.message || 'Failed to clean account records.' };
    }
  },

  // ------------------------------------------------------------------
  // SUPER ADMIN ONLY: LEGAL DOCUMENTS VAULT
  // ------------------------------------------------------------------
  async getLegalDocuments(currentUser?: AdminUser | null): Promise<LegalDocument[]> {
    const activeRole =
      currentUser?.role ||
      (() => {
        try {
          const raw = localStorage.getItem(STORAGE_KEYS.ADMIN_USER);
          return raw ? (JSON.parse(raw) as AdminUser).role : null;
        } catch {
          return null;
        }
      })();
    if (activeRole !== 'super_admin') {
      throw new Error('Access denied: Legal Documents are restricted to Super Admin only.');
    }

    try {
      const snap = await getDocs(collection(db, 'legal_documents'));
      return snap.docs
        .map((d) => ({ ...d.data(), id: d.id } as LegalDocument))
        .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'legal_documents');
    }
  },

  async uploadLegalDocument(params: {
    documentName: string;
    file: File;
    currentUser: AdminUser;
  }): Promise<{ success: boolean; document?: LegalDocument; error?: string }> {
    if (!params.currentUser || params.currentUser.role !== 'super_admin') {
      return { success: false, error: 'Access denied: Only Super Admin can upload Legal Documents.' };
    }

    const cleanName = sanitizeInput(params.documentName || '', 200).trim();
    if (!cleanName) {
      return { success: false, error: 'Please enter a Document Name.' };
    }

    const file = params.file;
    if (!file) {
      return { success: false, error: 'Please attach a legal document file.' };
    }

    let dataUrl: string | null = null;
    if (file.type.startsWith('image/') && file.type !== 'image/svg+xml') {
      dataUrl = await fileToViewableDataUrl(file);
    } else {
      if (file.size > 680 * 1024) {
        return {
          success: false,
          error: 'Attachment exceeds the 680 KB Firestore document limit. Please upload a compressed PDF/document (<= 680 KB) or an image.',
        };
      }
      dataUrl = await new Promise<string | null>((resolve) => {
        try {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(file);
        } catch {
          resolve(null);
        }
      });
    }

    if (!dataUrl || dataUrl.length < 10) {
      return { success: false, error: 'Unable to read the attached file. Please try again.' };
    }
    if (dataUrl.length > 950000) {
      return {
        success: false,
        error: 'Encoded attachment is too large for Firestore storage. Please attach a smaller or compressed file.',
      };
    }

    const docId = `legal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();
    const record: LegalDocument = {
      id: docId,
      document_name: cleanName,
      file_name: sanitizeInput(file.name || 'document', 260) || 'document',
      mime_type: (file.type || 'application/octet-stream').slice(0, 120),
      file_size: Number(file.size || 0),
      file_url: dataUrl,
      uploaded_by_id: params.currentUser.id,
      uploaded_by_name: (params.currentUser.full_name || params.currentUser.username || 'Super Admin').slice(0, 200),
      created_at: nowIso,
      updated_at: nowIso,
    };

    try {
      await setDoc(doc(db, 'legal_documents', docId), record);
      await addActivityLog(
        params.currentUser.username || 'super_admin',
        'Uploaded Legal Document',
        'legal_document',
        `${record.document_name} (${record.file_name})`,
        docId
      );
      return { success: true, document: record };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `legal_documents/${docId}`);
    }
  },

  async updateLegalDocumentName(
    docId: string,
    documentName: string,
    currentUser: AdminUser
  ): Promise<{ success: boolean; document?: LegalDocument; error?: string }> {
    if (!currentUser || currentUser.role !== 'super_admin') {
      return { success: false, error: 'Access denied: Only Super Admin can rename Legal Documents.' };
    }
    const cleanName = sanitizeInput(documentName || '', 200).trim();
    if (!cleanName) {
      return { success: false, error: 'Document Name cannot be empty.' };
    }
    try {
      const ref = doc(db, 'legal_documents', docId);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        return { success: false, error: 'Legal document not found.' };
      }
      const existing = snap.data() as LegalDocument;
      const updated: LegalDocument = {
        ...existing,
        id: docId,
        document_name: cleanName,
        updated_at: new Date().toISOString(),
      };
      await setDoc(ref, updated);
      await addActivityLog(
        currentUser.username || 'super_admin',
        'Renamed Legal Document',
        'legal_document',
        `${existing.document_name} -> ${cleanName}`,
        docId
      );
      return { success: true, document: updated };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `legal_documents/${docId}`);
    }
  },

  async deleteLegalDocument(
    docId: string,
    currentUser: AdminUser
  ): Promise<{ success: boolean; error?: string }> {
    if (!currentUser || currentUser.role !== 'super_admin') {
      return { success: false, error: 'Access denied: Only Super Admin can delete Legal Documents.' };
    }
    try {
      const ref = doc(db, 'legal_documents', docId);
      const snap = await getDoc(ref);
      const existing = snap.exists() ? (snap.data() as LegalDocument) : null;
      await deleteDoc(ref);
      await addActivityLog(
        currentUser.username || 'super_admin',
        'Deleted Legal Document',
        'legal_document',
        existing ? `${existing.document_name} (${existing.file_name})` : docId,
        docId
      );
      return { success: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `legal_documents/${docId}`);
    }
  },

  // ------------------------------------------------------------------
  // REFERRER ASSIGNMENT ON JOBS WITH AUDIT TRAIL
  // ------------------------------------------------------------------
  async assignReferrerToJob(params: {
    jobId: string;
    referrerId: string | null;
    actorUsername: string;
    note?: string;
  }): Promise<{ success: boolean; job?: Job; error?: string }> {
    try {
      const existing = await this.getAdminJobById(params.jobId);
      if (!existing) return { success: false, error: 'Vacancy not found.' };

      let nextRefUser: AdminUser | null = null;
      if (params.referrerId) {
        const refSnap = await getDoc(doc(db, 'admins', params.referrerId));
        if (!refSnap.exists()) {
          return { success: false, error: 'Selected referrer account was not found.' };
        }
        nextRefUser = stripSensitiveUserFields(refSnap.data() as AdminUser);
      }

      const prevRefId = existing.referred_by_id || existing.referrer_id || null;
      const prevRefName = existing.referred_by_name || existing.referrer_name || null;
      const nowIso = new Date().toISOString();

      const nextHistory: JobAssignmentHistoryItem[] = Array.isArray(existing.assignment_history)
        ? [...existing.assignment_history]
        : [];
      if (prevRefId !== (nextRefUser?.id || null)) {
        nextHistory.unshift({
          action: !prevRefId && nextRefUser ? 'assigned' : prevRefId && !nextRefUser ? 'removed' : 'changed',
          previous_referrer_id: prevRefId,
          previous_referrer_name: prevRefName,
          new_referrer_id: nextRefUser?.id || null,
          new_referrer_name: nextRefUser?.full_name || null,
          assigned_by: params.actorUsername || 'admin',
          assigned_at: nowIso,
          note: params.note?.trim() || undefined,
        });
      }

      const updated: Job = {
        ...existing,
        referred_by_id: nextRefUser ? nextRefUser.id : null,
        referrer_id: nextRefUser ? nextRefUser.id : null,
        referred_by_name: nextRefUser ? nextRefUser.full_name : null,
        referrer_name: nextRefUser ? nextRefUser.full_name : null,
        referred_by_email: nextRefUser ? nextRefUser.email : null,
        referral_commission_lkr: nextRefUser ? existing.referral_commission_lkr || REFERRAL_REWARD_LKR : 0,
        referral_status: nextRefUser
          ? existing.status === 'published'
            ? 'approved'
            : existing.referral_status || 'pending'
          : null,
        assignment_history: nextHistory,
        updated_at: nowIso,
      };

      await setDoc(doc(db, 'jobs', params.jobId), updated);
      invalidatePublicCaches();
      await addActivityLog(
        params.actorUsername || 'admin',
        nextRefUser
          ? `Assigned Referrer ${nextRefUser.full_name} to Vacancy`
          : 'Removed Referrer Assignment from Vacancy',
        'job_referrer_assignment',
        `${existing.title} · Previous: ${prevRefName || 'None'} -> New: ${nextRefUser?.full_name || 'None'}`,
        params.jobId
      );
      return { success: true, job: updated };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to update referrer assignment.' };
    }
  },

  // ------------------------------------------------------------------
  // PLATFORM BANK ACCOUNTS MANAGER (Super Admin CRUD + Public Active List)
  // ------------------------------------------------------------------
  async getBankAccounts(onlyActive = false): Promise<BankAccount[]> {
    try {
      let docs: Array<{ id: string; data: any }> = [];
      try {
        const snap = await withTimeout(
          getDocs(
            onlyActive
              ? query(collection(db, 'bank_accounts'), where('is_active', '==', true), limit(100))
              : query(collection(db, 'bank_accounts'), limit(100))
          ),
          6000,
          'Fetch bank_accounts'
        );
        docs = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
      } catch (sdkErr) {
        console.warn('[Firestore] Bank accounts SDK query failed/timed out, trying REST fallback:', sdkErr);
        docs = await restRunQuery('bank_accounts', {
          limit: 100,
          filters: onlyActive ? [['is_active', true]] : [],
          timeoutMs: 6000,
        });
      }
      let rows = docs
        .map((d) => ({ ...d.data, id: d.id } as BankAccount))
        .sort((a, b) => {
          if (a.is_default !== b.is_default) return a.is_default ? -1 : 1;
          return (b.updated_at || b.created_at || '').localeCompare(a.updated_at || a.created_at || '');
        });
      if (onlyActive) {
        rows = rows.filter((r) => Boolean(r.is_active));
      }
      return rows;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'bank_accounts');
    }
  },

  async saveBankAccount(
    data: {
      id?: string;
      bank_name: string;
      account_holder_name: string;
      account_number: string;
      branch_name: string;
      logo_url: string;
      is_active: boolean;
      is_default: boolean;
    },
    actorUsername = 'super_admin'
  ): Promise<{ success: boolean; bankAccount?: BankAccount; error?: string }> {
    const cleanBank = sanitizeInput(data.bank_name || '', 120).trim();
    const cleanHolder = sanitizeInput(data.account_holder_name || '', 200).trim();
    const cleanAccNo = sanitizeInput(data.account_number || '', 64).trim();
    const cleanBranch = sanitizeInput(data.branch_name || '', 120).trim();
    const cleanLogo = String(data.logo_url || '').trim();

    if (!cleanBank || !cleanHolder || !cleanAccNo || !cleanBranch) {
      return { success: false, error: 'Bank Name, Account Holder, Account Number, and Branch Name are required.' };
    }
    if (!cleanLogo) {
      return { success: false, error: 'Please upload a Bank Logo (300 x 150px PNG/JPG/JPEG/WebP, max 2MB).' };
    }
    if (cleanLogo.length > 900000) {
      return { success: false, error: 'Bank logo file exceeds maximum encoded storage size.' };
    }

    try {
      const nowIso = new Date().toISOString();
      const bankId = data.id || `bank_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const existingSnap = data.id ? await getDoc(doc(db, 'bank_accounts', data.id)) : null;
      const existing = existingSnap?.exists() ? (existingSnap.data() as BankAccount) : null;

      if (data.is_default) {
        const allSnap = await getDocs(collection(db, 'bank_accounts'));
        await Promise.all(
          allSnap.docs
            .filter((d) => d.id !== bankId && d.data()?.is_default)
            .map((d) =>
              setDoc(
                doc(db, 'bank_accounts', d.id),
                { ...d.data(), is_default: false, updated_at: nowIso },
                { merge: true }
              ).catch(() => undefined)
            )
        );
      }

      const payload: BankAccount = {
        id: bankId,
        bank_name: cleanBank,
        account_holder_name: cleanHolder,
        account_number: cleanAccNo,
        branch_name: cleanBranch,
        logo_url: cleanLogo,
        is_active: Boolean(data.is_active),
        is_default: Boolean(data.is_default),
        created_at: existing?.created_at || nowIso,
        updated_at: nowIso,
        updated_by: actorUsername,
      };

      await setDoc(doc(db, 'bank_accounts', bankId), payload);
      await addActivityLog(
        actorUsername,
        existing ? 'Updated Platform Bank Account' : 'Added Platform Bank Account',
        'bank_account',
        `${payload.bank_name} · ${payload.account_number} (${payload.branch_name})`,
        bankId
      );
      return { success: true, bankAccount: payload };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to save bank account.' };
    }
  },

  async deleteBankAccount(
    bankId: string,
    actorUsername = 'super_admin'
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const snap = await getDoc(doc(db, 'bank_accounts', bankId));
      const existing = snap.exists() ? (snap.data() as BankAccount) : null;
      await deleteDoc(doc(db, 'bank_accounts', bankId));
      await addActivityLog(
        actorUsername,
        'Deleted Platform Bank Account',
        'bank_account',
        existing ? `${existing.bank_name} (${existing.account_number})` : bankId,
        bankId
      );
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to delete bank account.' };
    }
  },

  // ------------------------------------------------------------------
  // EMPLOYER PAYMENT RECEIPT UPLOAD & ADMIN VERIFICATION WORKFLOW
  // ------------------------------------------------------------------
  async submitJobPaymentReceipt(params: {
    requestId: string;
    bankAccountId?: string | null;
    file: File;
  }): Promise<{ success: boolean; payment?: JobPayment; error?: string }> {
    const file = params.file;
    if (!file) {
      return { success: false, error: 'Please select a payment receipt file (PDF, JPG, JPEG, PNG, or WebP).' };
    }
    const allowedMimes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const isAllowedExt = ['pdf', 'jpg', 'jpeg', 'png', 'webp'].includes(ext);
    if (!allowedMimes.includes(file.type.toLowerCase()) && !isAllowedExt) {
      return { success: false, error: 'Unsupported file format. Please upload PDF, JPG, JPEG, PNG, or WebP.' };
    }
    if (file.size > 5 * 1024 * 1024) {
      return { success: false, error: 'Receipt file must be 5 MB or smaller.' };
    }

    try {
      const reqRef = doc(db, 'ad_requests', params.requestId);
      const reqSnap = await getDoc(reqRef);
      if (!reqSnap.exists()) {
        return { success: false, error: 'Employer vacancy submission record not found.' };
      }
      const adReq = reqSnap.data() as AdRequest;

      let receiptUrl: string | null = null;
      if (file.type.startsWith('image/') && file.type !== 'image/svg+xml') {
        receiptUrl = await fileToViewableDataUrl(file);
      } else {
        if (file.size > 680 * 1024) {
          return {
            success: false,
            error: 'PDF receipt exceeds 680 KB storage limit. Please upload a compressed PDF or JPG/PNG screenshot of the receipt.',
          };
        }
        receiptUrl = await new Promise<string | null>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => resolve(null);
          reader.readAsDataURL(file);
        });
      }

      if (!receiptUrl || receiptUrl.length > 940000) {
        return {
          success: false,
          error: 'Encoded receipt exceeded maximum storage limit. Please upload a smaller image or PDF.',
        };
      }

      let selectedBank: BankAccount | null = null;
      if (params.bankAccountId) {
        const bSnap = await getDoc(doc(db, 'bank_accounts', params.bankAccountId));
        if (bSnap.exists()) selectedBank = bSnap.data() as BankAccount;
      }

      const nowIso = new Date().toISOString();
      const paymentId = `pay_${crypto.randomUUID().replace(/-/g, '')}`;
      const pkg = getEmployerPackage(adReq.package_type);

      const payment: JobPayment = {
        id: paymentId,
        request_id: adReq.id,
        reference_no: adReq.reference_no,
        employer_name: adReq.employer_name,
        job_title: adReq.job_title,
        package_type: (adReq.package_type || 'social_1000') as EmployerPackageType,
        package_name: adReq.package_name || pkg.name,
        amount_lkr: Number(adReq.package_price_lkr ?? pkg.priceLkr),
        bank_account_id: selectedBank?.id || null,
        bank_name: selectedBank?.bank_name || null,
        account_number: selectedBank?.account_number || null,
        receipt_url: receiptUrl,
        receipt_file_name: sanitizeInput(file.name || 'receipt', 240),
        receipt_mime_type: (file.type || (ext === 'pdf' ? 'application/pdf' : 'image/jpeg')).slice(0, 100),
        receipt_file_size: Number(file.size || 0),
        status: 'pending',
        rejection_reason: null,
        submitted_at: nowIso,
        verified_at: null,
        verified_by: null,
        published_job_id: adReq.published_job_id || null,
        referrer_id: adReq.referrer_id || null,
        referrer_name: adReq.referrer_name || null,
        commission_credited: false,
        updated_at: nowIso,
      };

      await setDoc(doc(db, 'job_payments', paymentId), payment);
      await updateDoc(reqRef, {
        payment_status: 'pending_verification',
        payment_reference: paymentId,
        payment_notes: `Receipt uploaded (${payment.receipt_file_name}) — Pending Admin Verification`,
        updated_at: nowIso,
      });

      await addActivityLog(
        'employer',
        'Submitted Bank Payment Receipt',
        'job_payment',
        `${adReq.reference_no} · ${adReq.employer_name} (${adReq.job_title})`,
        paymentId
      );

      return { success: true, payment };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to upload payment receipt.' };
    }
  },

  async getJobPayments(statusFilter: 'all' | 'pending' | 'paid' | 'rejected' = 'all'): Promise<JobPayment[]> {
    try {
      const snap = await getDocs(collection(db, 'job_payments'));
      let rows = snap.docs
        .map((d) => ({ ...d.data(), id: d.id } as JobPayment))
        .sort((a, b) => (b.submitted_at || '').localeCompare(a.submitted_at || ''));
      if (statusFilter !== 'all') {
        rows = rows.filter((r) => r.status === statusFilter);
      }
      return rows;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'job_payments');
    }
  },

  async getJobPaymentByRequestId(requestId: string): Promise<JobPayment | null> {
    try {
      const request = await getDoc(doc(db, 'ad_requests', requestId));
      const paymentId = request.exists() ? (request.data() as AdRequest).payment_reference : null;
      if (!paymentId || !paymentId.startsWith('pay_')) return null;
      const snap = await getDoc(doc(db, 'job_payments', paymentId));
      return snap.exists() ? ({ ...snap.data(), id: snap.id } as JobPayment) : null;
    } catch {
      return null;
    }
  },

  async verifyJobPayment(params: {
    paymentId: string;
    action: 'approve' | 'reject';
    rejectionReason?: string;
    actorUsername?: string;
  }): Promise<{ success: boolean; payment?: JobPayment; error?: string }> {
    try {
      const actor = params.actorUsername || 'admin';
      const nowIso = new Date().toISOString();
      const payRef = doc(db, 'job_payments', params.paymentId);
      const paySnap = await getDoc(payRef);
      if (!paySnap.exists()) {
        return { success: false, error: 'Payment receipt record not found.' };
      }
      const payment = paySnap.data() as JobPayment;

      if (params.action === 'reject') {
        const cleanReason = sanitizeInput(params.rejectionReason || '', 600).trim();
        if (!cleanReason) {
          return { success: false, error: 'A mandatory rejection reason is required when rejecting a payment.' };
        }
        const rejectedPayment: JobPayment = {
          ...payment,
          status: 'rejected',
          rejection_reason: cleanReason,
          verified_at: nowIso,
          verified_by: actor,
          updated_at: nowIso,
        };
        await setDoc(payRef, rejectedPayment);

        const reqRef = doc(db, 'ad_requests', payment.request_id);
        const reqSnap = await getDoc(reqRef);
        if (reqSnap.exists()) {
          const adReq = reqSnap.data() as AdRequest;
          await setDoc(reqRef, {
            ...adReq,
            payment_status: 'unpaid',
            payment_notes: `Receipt rejected: ${cleanReason}`,
            updated_at: nowIso,
          });
        }

        await addActivityLog(
          actor,
          `Rejected Payment Receipt (${payment.reference_no})`,
          'job_payment',
          `${payment.employer_name} · Reason: ${cleanReason}`,
          payment.id
        );
        return { success: true, payment: rejectedPayment };
      }

      // Approve payment
      const reqRef = doc(db, 'ad_requests', payment.request_id);
      const reqSnap = await getDoc(reqRef);
      const adReq = reqSnap.exists() ? (reqSnap.data() as AdRequest) : null;
      const linkedJobId = adReq?.published_job_id || payment.published_job_id || null;
      const referrerId = adReq?.referrer_id || payment.referrer_id || null;

      let commissionAlreadyCredited = Boolean(
        adReq?.commission_status === 'credited' || payment.commission_credited
      );
      if (!commissionAlreadyCredited && linkedJobId) {
        const jobSnap = await getDoc(doc(db, 'jobs', linkedJobId));
        if (jobSnap.exists() && (jobSnap.data() as Job).commission_status === 'credited') {
          commissionAlreadyCredited = true;
        }
      }

      if (adReq) {
        await setDoc(reqRef, {
          ...adReq,
          payment_status: 'paid',
          ad_type: 'paid',
          ad_payment_status: 'paid',
          payment_notes: `Payment verified & approved by ${actor} on ${nowIso.slice(0, 10)}`,
          updated_at: nowIso,
        });

        if (referrerId && !commissionAlreadyCredited) {
          await this.updateVacancyPaidAdAndCommission({
            entityType: 'ad_request',
            entityId: adReq.id,
            adType: 'paid',
            adPaymentStatus: 'paid',
            action: 'confirm_paid_and_credit_500',
            reason: `Employer Bank Transfer Verified (${payment.reference_no})`,
            adminUsername: actor,
          });
          commissionAlreadyCredited = true;
        } else if (linkedJobId) {
          const jobRef = doc(db, 'jobs', linkedJobId);
          const jobSnap = await getDoc(jobRef);
          if (jobSnap.exists()) {
            await setDoc(jobRef, {
              ...jobSnap.data(),
              ad_type: 'paid',
              ad_payment_status: 'paid',
              updated_at: nowIso,
            });
          }
        }
      }

      const approvedPayment: JobPayment = {
        ...payment,
        status: 'paid',
        rejection_reason: null,
        verified_at: nowIso,
        verified_by: actor,
        commission_credited: commissionAlreadyCredited,
        updated_at: nowIso,
      };
      await setDoc(payRef, approvedPayment);
      invalidatePublicCaches();

      await addActivityLog(
        actor,
        `Approved Employer Payment Receipt (${payment.reference_no})`,
        'job_payment',
        `${payment.employer_name} · Rs. ${payment.amount_lkr.toLocaleString()}`,
        payment.id
      );
      return { success: true, payment: approvedPayment };
    } catch (error: any) {
      return { success: false, error: error?.message || 'Failed to verify employer payment.' };
    }
  },

  // ------------------------------------------------------------------
  // SUPER ADMIN DATABASE MANAGEMENT CLIENT HELPERS (Backend /api/admin/database/*)
  // ------------------------------------------------------------------
  async getDatabaseManagementStatus(): Promise<{
    success: boolean;
    status?: DatabaseConnectionStatus;
    error?: string;
  }> {
    try {
      const headers = await getServerAdminAuthHeaders();
      const resp = await fetch('/api/admin/database/status', { headers });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        return { success: false, error: data.error || 'Failed to read database status.' };
      }
      return { success: true, status: data.status };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Network error reading database status.' };
    }
  },

  async testDatabaseReadWrite(override?: {
    projectId?: string;
    firestoreDatabaseId?: string;
    apiKey?: string;
  }): Promise<{
    success: boolean;
    readOk?: boolean;
    writeOk?: boolean;
    testedAt?: string;
    error?: string;
  }> {
    try {
      const headers = await getServerAdminAuthHeaders();
      const resp = await fetch('/api/admin/database/test-rw', {
        method: 'POST',
        headers,
        body: JSON.stringify(override || {}),
      });
      const data = await resp.json();
      if (!resp.ok) {
        return {
          success: false,
          readOk: Boolean(data.readOk),
          writeOk: Boolean(data.writeOk),
          error: data.error || 'Read/write probe failed.',
        };
      }
      return data;
    } catch (err: any) {
      return { success: false, error: err?.message || 'Read/write probe request failed.' };
    }
  },

  async validateReplacementDatabase(config: {
    label: string;
    projectId: string;
    firestoreDatabaseId: string;
    storageBucket: string;
    authDomain: string;
    apiKey: string;
    appId?: string;
    messagingSenderId?: string;
  }): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const headers = await getServerAdminAuthHeaders();
      const resp = await fetch('/api/admin/database/validate', {
        method: 'POST',
        headers,
        body: JSON.stringify(config),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        return { success: false, error: data.error || 'Replacement database validation failed.' };
      }
      return { success: true, message: data.message };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Validation request failed.' };
    }
  },

  async switchActiveDatabase(
    target: 'primary' | 'replacement',
    confirmed: boolean
  ): Promise<{ success: boolean; activeTarget?: string; migrationStatus?: any; error?: string }> {
    try {
      const headers = await getServerAdminAuthHeaders();
      const resp = await fetch('/api/admin/database/switch', {
        method: 'POST',
        headers,
        body: JSON.stringify({ target, confirmed }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        return { success: false, error: data.error || 'Database switch failed.' };
      }
      return data;
    } catch (err: any) {
      return { success: false, error: err?.message || 'Switch request failed.' };
    }
  },

  async downloadDatabaseBackup(): Promise<{ success: boolean; error?: string }> {
    try {
      const headers = await getServerAdminAuthHeaders();
      const resp = await fetch('/api/admin/database/backup-export', { headers });
      if (!resp.ok) {
        const errJson = await resp.json().catch(() => ({}));
        return { success: false, error: errJson.error || 'Backup export failed.' };
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jobsmart-firebase-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to download backup JSON.' };
    }
  },
};

// ============================================================================
// TOP 10 SEARCH-INTENT INTERVIEW & FAQ DRAFT BLOG GENERATOR (FROM LIVE FIREBASE JOBS)
// ============================================================================
let draftSeedInFlight = false;
let hasCheckedDraftsThisSession = false;

function buildTop10DraftBlogPostsFromLiveJobs(
  liveJobs: Job[],
  meta: {
    totalPublicJobs: number;
    verifiedJobsCount: number;
    referrersCount: number;
    activeReferralLinks: number;
  }
): Array<Omit<BlogPost, 'created_at' | 'updated_at'>> {
  const activeTitles = Array.from(
    new Set(liveJobs.map((j) => j.title).filter(Boolean))
  ).slice(0, 8);
  const activeCompanies = Array.from(
    new Set(liveJobs.map((j) => j.company_name).filter(Boolean))
  ).slice(0, 6);
  const activeCategories = Array.from(
    new Set(liveJobs.map((j) => j.category_name).filter(Boolean))
  ).slice(0, 6);
  const activeDistricts = Array.from(
    new Set(liveJobs.map((j) => j.location_name).filter(Boolean))
  ).slice(0, 6);

  const sampleRolesText =
    activeTitles.length > 0
      ? activeTitles.join(', ')
      : 'Software Engineer, Accounts Executive, Sales Officer, Customer Support Specialist, Banking Trainee, and HR Coordinator';
  const sampleDistrictsText =
    activeDistricts.length > 0
      ? activeDistricts.join(', ')
      : 'Colombo, Kandy, Gampaha, Kurunegala, Galle, and Jaffna';
  const sampleCategoriesText =
    activeCategories.length > 0
      ? activeCategories.join(', ')
      : 'IT & Software, Banking & Finance, Accounting, Sales & Marketing, Customer Service, and Administration';
  const sampleCompaniesText =
    activeCompanies.length > 0
      ? activeCompanies.join(', ')
      : 'leading Sri Lankan corporate employers and growing regional enterprises';

  const liveJobSnapshotBulletList =
    liveJobs.length > 0
      ? liveJobs
          .slice(0, 5)
          .map(
            (j) =>
              `- ${j.title} at ${j.company_name} (${j.location_name || 'Sri Lanka'} · ${j.employment_type || 'Full-Time'})`
          )
          .join('\n')
      : `- Accounts & Audit Executive Roles (Colombo & Gampaha)\n- Full-Stack & IT Support Vacancies (Colombo & Remote)\n- Sales, Marketing & Showroom Positions (Island-wide across 25 districts)\n- Customer Service & Call Center Openings (After O/L & A/L friendly)`;

  return [
    {
      id: 'blog_draft_top10_01',
      title: 'Top 20 Job Interview Questions and Sample Answers in Sri Lanka (2026 Guide)',
      slug: 'top-20-job-interview-questions-and-sample-answers-sri-lanka',
      category: 'Interview Prep',
      excerpt: `Prepare for upcoming interviews across ${sampleDistrictsText} with structured sample answers tailored to active vacancies on JobSmart.lk.`,
      content: `## Why Structured Interview Preparation Matters in Sri Lanka

Employers across ${sampleDistrictsText} evaluate candidates not only on academic or technical qualifications, but also on clarity, workplace attitude, and problem-solving communication. With ${meta.totalPublicJobs} active public vacancies currently listed on JobSmart.lk across sectors like ${sampleCategoriesText}, preparing concise, honest answers gives you a decisive edge.

### Snapshot of Active Roles Currently Hiring on JobSmart.lk
${liveJobSnapshotBulletList}

## 1. "Tell Me About Yourself and Your Background"
Recruiters open with this question to assess your confidence and communication style in the first 90 seconds.
- Structure your response using the Present–Past–Future formula.
- Summarize your current role or highest qualification first, highlight 1–2 measurable achievements, and explain why you are applying for this specific vacancy.
- Sample Answer: "I am a dedicated professional with hands-on experience in ${activeCategories[0] || 'operations and coordination'}. Over the past two years, I have supported daily workflow accuracy and client communication. I am now eager to bring my discipline and practical skills to your team."

## 2. "Why Do You Want to Work for Our Company?"
Hiring managers at ${sampleCompaniesText} want to know that you read the job description carefully rather than sending generic applications.
- Research the company's products, branch network in Sri Lanka, and the exact responsibilities listed on the JobSmart.lk vacancy page.
- Connect your career goals directly to their upcoming projects or service standards.

## 3. "How Do You Handle Tight Deadlines or High-Volume Workdays?"
Use the STAR method (Situation, Task, Action, Result) to share a real example where you stayed organized under pressure.
- Situation: Describe a busy month-end closing, customer rush, or project release.
- Action: Explain how you prioritized tasks using a checklist and communicated proactively with your supervisor.
- Result: Mention the positive outcome, such as zero errors or on-time delivery.

## 4. Questions You Should Ask the Interviewer at the End
- What does success look like in the first 90 days for this role?
- How is performance reviewed during the probation period?
- What are the next steps in the interview timeline?`,
      cover_image_url: null,
      author_name: 'JobSmart.lk Editorial Team',
      author_role: 'Career & Recruitment Insights',
      read_time_minutes: 6,
      status: 'draft',
      views_count: 0,
      published_at: null,
    },
    {
      id: 'blog_draft_top10_02',
      title: 'Frequently Asked Questions (FAQ): How to Find & Apply for Verified Jobs on JobSmart.lk',
      slug: 'faq-how-to-apply-for-verified-jobs-on-jobsmart-lk',
      category: 'Career Advice',
      excerpt: `Answers to the most common questions from Sri Lankan job seekers about applying via WhatsApp, Email, Verified Job Badges, and 100% free access.`,
      content: `## Top Frequently Asked Questions (FAQ) by Sri Lankan Job Seekers

Every day, thousands of candidates search JobSmart.lk for opportunities in ${sampleRolesText}. Below are clear answers to the top questions asked by our community.

### Q1: Is JobSmart.lk 100% free for job seekers?
Yes. Searching vacancies, reading interview preparation guides, and applying to employers on JobSmart.lk is 100% free for all job seekers. Never pay registration fees, CV processing charges, or interview deposits to anyone claiming to represent an employer.

### Q2: What does the "Verified" badge on a job listing mean?
When you see the green Verified check badge on a job card or detail page (currently ${meta.verifiedJobsCount} verified listings in our directory), it means the JobSmart.lk administration team has reviewed and confirmed the vacancy details submitted by the employer.

### Q3: Why do some jobs disappear from the public listing?
To protect your time, JobSmart.lk automatically hides expired, closed, draft, or archived vacancies. Our live counter on the homepage and jobs header (${meta.totalPublicJobs} available public jobs) reflects only active, published roles whose closing date has not passed.

### Q4: How do I apply for a job on JobSmart.lk?
Each job detail page provides the employer's direct application channel:
- Apply via WhatsApp: Opens a pre-formatted WhatsApp message directly to the employer's HR contact so you can attach your CV PDF immediately.
- Apply via Email: Opens your email client addressed to the company's HR email with the job title in the subject line.
- Apply Online: Directs you to the employer's official career portal or application form.

### Q5: How can I get notified about new jobs in my district?
You can join our official WhatsApp Community, follow our WhatsApp Channel, or follow our Facebook Page (reaching 23,000+ active Sri Lankan job seekers) via the links at the bottom of the homepage.`,
      cover_image_url: null,
      author_name: 'JobSmart.lk Editorial Team',
      author_role: 'Platform FAQ & Candidate Support',
      read_time_minutes: 5,
      status: 'draft',
      published_at: null,
      views_count: 0,
    },
    {
      id: 'blog_draft_top10_03',
      title: 'How to Answer "What Are Your Salary Expectations?" in Sri Lankan Interviews (LKR Guide)',
      slug: 'how-to-answer-salary-expectations-in-sri-lanka-interviews',
      category: 'Salary Insights',
      excerpt: `Learn how to research LKR salary bands, discuss allowances and EPF/ETF, and negotiate professionally during job interviews in Sri Lanka.`,
      content: `## Navigating Salary Discussions in Sri Lanka with Confidence

One of the most searched interview questions in Sri Lanka is: "What is your expected monthly salary?" Whether you are interviewing for roles like ${sampleRolesText}, handling this question diplomatically prevents you from underpricing your skills or pricing yourself out of the shortlist.

### Step 1: Check Published Salary Ranges on JobSmart.lk
Before attending your interview, use the Minimum Salary (LKR) filter on the JobSmart.lk Jobs page to compare similar vacancies in ${sampleDistrictsText}. Many employers list transparent monthly ranges or mark roles as Negotiable based on experience.

### Step 2: Always Quote a Researched LKR Range
Instead of giving a single rigid number, provide a realistic LKR range based on your experience level and the responsibilities of the role.
- Entry-Level / School Leaver / Trainee: Emphasize your eagerness to learn and ask about the company's standard trainee or executive grading structure.
- Experienced Executive / Specialist: State a clear gross monthly range (for example, Rs. 95,000 to Rs. 120,000) and mention that you are open to evaluating the complete package.

### Step 3: Understand Total Compensation (Basic + Allowances + EPF/ETF)
In Sri Lanka, compensation packages often include:
- Basic Salary (used for EPF 8% / 12% and ETF 3% statutory contributions)
- Fixed Travelling, Fuel, or Attendance Allowances
- Performance Commissions or Sales Incentives
- Medical Insurance and Annual Bonus Schemes

### Sample Script You Can Use in Your Next Interview
"Based on my hands-on experience in ${activeCategories[0] || 'this field'} and the responsibilities outlined in your vacancy on JobSmart.lk, I am looking for a monthly package in the range of Rs. [Min] to Rs. [Max]. However, I am flexible and happy to consider the overall benefits and growth structure you offer."`,
      cover_image_url: null,
      author_name: 'JobSmart.lk Editorial Team',
      author_role: 'Salary & Compensation Research',
      read_time_minutes: 5,
      status: 'draft',
      published_at: null,
      views_count: 0,
    },
    {
      id: 'blog_draft_top10_04',
      title: 'How to Apply for Jobs via WhatsApp & Email in Sri Lanka: Professional Templates & FAQ',
      slug: 'how-to-apply-for-jobs-via-whatsapp-and-email-sri-lanka',
      category: 'CV & Resume Tips',
      excerpt: `Copy-and-paste WhatsApp and HR email application templates to make a strong first impression when applying to Sri Lankan employers.`,
      content: `## Why First Impressions on WhatsApp and Email Matter

Many Sri Lankan employers hiring for ${sampleRolesText} prefer receiving CVs directly via WhatsApp or HR email for fast shortlisting. However, sending a CV file with zero message text—or sending blurry mobile photos of a printed CV—is the #1 reason candidates get ignored.

### Golden Rules Before You Hit Send
- Always save your CV as a clean PDF named with your full name and the job title (for example: \`Kasun_Perera_Accounts_Executive_CV.pdf\`).
- Never send casual one-word messages like "Hi" or "Job?" to an HR manager's WhatsApp number.
- Send applications during standard business hours (8:00 AM to 6:00 PM) whenever possible.

### Professional WhatsApp Job Application Template
When you click "Apply via WhatsApp" on JobSmart.lk, use or customize this polite message alongside your PDF CV:

"Dear Hiring Team at [Company Name],
I am writing to apply for the [Job Title] vacancy advertised on JobSmart.lk. I have [X years / relevant qualification] in ${activeCategories[0] || 'this field'} and am based in ${activeDistricts[0] || 'Colombo'}. Please find my CV attached in PDF format for your review. Thank you for your time and consideration.
Best regards,
[Your Full Name]
[Your Contact Number]"

### Professional Email Job Application Template
- Subject Line: Application for [Job Title] – [Your Full Name] (via JobSmart.lk)
- Body: Keep your email to 2 short paragraphs summarizing why your skills match the requirements listed on the vacancy, and attach your PDF CV.`,
      cover_image_url: null,
      author_name: 'JobSmart.lk Editorial Team',
      author_role: 'CV & Application Advisory',
      read_time_minutes: 4,
      status: 'draft',
      published_at: null,
      views_count: 0,
    },
    {
      id: 'blog_draft_top10_05',
      title: 'Walk-In Interview Preparation Checklist & Etiquette Guide in Sri Lanka',
      slug: 'walk-in-interview-preparation-checklist-sri-lanka',
      category: 'Interview Prep',
      excerpt: `Everything you need to bring, wear, and prepare when attending walk-in interviews in Colombo, Gampaha, Kandy, and across all 25 districts.`,
      content: `## How to Stand Out at a Walk-In Interview in Sri Lanka

Walk-in interviews are one of the fastest ways to secure immediate employment across retail, banking, hospitality, customer service, logistics, and corporate operations in ${sampleDistrictsText}. Because hiring managers may meet 30 to 100 candidates in a single morning, preparation and punctuality set you apart immediately.

### Essential Document Folder Checklist
Bring a neat document file containing:
- 3 printed copies of your updated CV
- Original National Identity Card (NIC) and 2 photocopies
- Original GCE O/L and A/L certificates, degree/diploma transcripts, and service letters from previous employers
- A blue/black pen and a small notepad
- The exact contact person name, floor/building address, and vacancy reference from JobSmart.lk

### Timing & Dress Code Tips
- Arrive 15 to 20 minutes before the scheduled start time. Morning slots typically have shorter queues and fresher interview panels.
- Dress in clean, well-ironed formal or smart-business attire appropriate for Sri Lankan corporate workplaces.
- Keep your mobile phone on silent while waiting in the reception area, as coordinators observe candidate behavior before you even enter the interview room.`,
      cover_image_url: null,
      author_name: 'JobSmart.lk Editorial Team',
      author_role: 'Career & Recruitment Insights',
      read_time_minutes: 5,
      status: 'draft',
      published_at: null,
      views_count: 0,
    },
    {
      id: 'blog_draft_top10_06',
      title: 'Banking, Finance & Accounting Job Interview Questions and Answers in Sri Lanka',
      slug: 'banking-finance-accounting-interview-questions-sri-lanka',
      category: 'Interview Prep',
      excerpt: `Top technical and behavioral interview questions for Accounts Executives, Audit Trainees, Cashier Officers, and Banking Professionals in Sri Lanka.`,
      content: `## Preparing for Banking, Finance & Audit Interviews

Financial institutions, audit firms, and corporate finance departments across ${sampleDistrictsText} look for three core qualities: numerical accuracy, integrity, and familiarity with accounting software and Sri Lankan statutory compliance.

### Common Technical & Practical Questions
### 1. "How do you ensure 100% accuracy when preparing bank reconciliations or monthly ledgers?"
Explain your verification routine: cross-checking source vouchers against system entries, investigating suspense items immediately, and maintaining a clear audit trail before supervisor sign-off.

### 2. "Which accounting software packages and Excel functions have you used?"
Be specific about your hands-on proficiency in QuickBooks, Xero, Tally, SAP, or ERP modules, as well as Excel tools like VLOOKUP/XLOOKUP, Pivot Tables, and conditional formulas.

### 3. "Are you pursuing CA Sri Lanka, CIMA, ACCA, AAT, or a Finance Degree?"
Employers value candidates who balance work commitments with professional qualifications. State your current stage clearly and explain how you manage study leave without affecting month-end closing deadlines.

### Active Finance & Corporate Opportunities on JobSmart.lk
Visit our Accounting, Auditing & Banking category pages on JobSmart.lk to explore the latest verified openings among our ${meta.totalPublicJobs} active public vacancies.`,
      cover_image_url: null,
      author_name: 'JobSmart.lk Editorial Team',
      author_role: 'Sector Interview Guides',
      read_time_minutes: 5,
      status: 'draft',
      published_at: null,
      views_count: 0,
    },
    {
      id: 'blog_draft_top10_07',
      title: 'IT, Software & Remote Work-From-Home Job Interview Guide in Sri Lanka',
      slug: 'it-software-and-remote-work-from-home-interview-guide-sri-lanka',
      category: 'Sri Lanka Job Market',
      excerpt: `How to ace technical interviews, live problem-solving rounds, and remote work-from-home readiness checks with Sri Lankan and international employers.`,
      content: `## Succeeding in Technical & Remote Interviews in Sri Lanka

From Colombo software engineering hubs to remote work-from-home customer support and digital operations roles across all 25 districts, remote and hybrid hiring continues to grow on JobSmart.lk.

### Key Areas Assessed in IT & Remote Interviews
- Problem-Solving & Debugging: Be ready to walk through a real project or bug you solved, explaining the root cause, the trade-offs you considered, and the measurable improvement.
- Remote Communication Discipline: Employers hiring for remote or hybrid roles ask how you manage daily standups, track tasks, and communicate blockers proactively without micromanagement.
- Home Workspace & Power/Internet Backup: In Sri Lanka, interviewers frequently ask whether you have a reliable internet connection, backup mobile data, and a quiet environment for client calls.

### Checklist Before a Zoom, Google Meet, or Microsoft Teams Interview
- Test your microphone, camera framing, and lighting 15 minutes before the call.
- Keep your portfolio, GitHub links, or work samples open in a browser tab ready to share your screen if requested.
- Browse the Work From Home & IT/Software sections on JobSmart.lk to apply directly to verified tech and remote employers.`,
      cover_image_url: null,
      author_name: 'JobSmart.lk Editorial Team',
      author_role: 'Tech & Remote Careers',
      read_time_minutes: 5,
      status: 'draft',
      published_at: null,
      views_count: 0,
    },
    {
      id: 'blog_draft_top10_08',
      title: 'First Job Interview Guide for After A/L, O/L School Leavers & Interns (No Experience)',
      slug: 'first-job-interview-guide-school-leavers-after-al-ol-sri-lanka',
      category: 'Career Advice',
      excerpt: `How to answer interview questions confidently when you are a school leaver, university undergraduate, or fresh graduate with no prior work experience.`,
      content: `## How to Get Hired Without Prior Full-Time Experience

Every professional in Sri Lanka started with their very first interview. Employers posting internships, trainee banking roles, customer service positions, and entry-level vacancies on JobSmart.lk know that school leavers (after O/L and A/L) do not have years of corporate history. Instead, they hire for attitude, trainability, and reliability.

### What to Highlight When You Have No Work Experience
- Academic & Society Leadership: Mention school prefect duties, sports team coordination, university club events, or group assignments where you delivered results on time.
- Digital & Language Skills: Highlight your fluency in English, Sinhala, or Tamil, along with practical skills in Microsoft Word, Excel, Canva, or social media management.
- Punctuality & Willingness to Learn: Reassure the panel that you are disciplined, eager to follow standard operating procedures, and committed to growing with the organization.

### Sample Answer for "Why Should We Hire You Without Experience?"
"While this will be my first full-time corporate role, I have built strong communication, teamwork, and computer literacy skills through my studies and student projects. I learn new systems very quickly, take feedback positively, and am ready to give 100% commitment to your team from day one."`,
      cover_image_url: null,
      author_name: 'JobSmart.lk Editorial Team',
      author_role: 'Early Career & Internships',
      read_time_minutes: 5,
      status: 'draft',
      published_at: null,
      views_count: 0,
    },
    {
      id: 'blog_draft_top10_09',
      title: 'Sales, Marketing, Retail & Customer Service Interview Questions in Sri Lanka',
      slug: 'sales-marketing-customer-service-interview-questions-sri-lanka',
      category: 'Interview Prep',
      excerpt: `Practical sample answers for Sales Executives, Showroom Officers, Call Center Agents, and Digital Marketers interviewing in Sri Lanka.`,
      content: `## Winning Interviews for Customer-Facing & Revenue Roles

Sales, marketing, retail, and customer service represent some of the fastest-hiring categories on JobSmart.lk across ${sampleDistrictsText}. Interviewers in these fields test your energy, persuasion skills, and calm handling of difficult customer situations.

### Top 3 Questions Asked in Sales & Customer Service Interviews
### 1. "How would you handle an angry or impatient customer?"
Use the Listen–Acknowledge–Resolve–Follow-up framework:
- Listen without interrupting so the customer feels heard.
- Apologize sincerely for the inconvenience and verify the issue in the system.
- Offer a clear solution or timeline, and follow up to ensure satisfaction.

### 2. "How do you achieve monthly sales targets in a competitive market?"
Share how you combine consistent follow-ups (via WhatsApp, phone, and field visits), product knowledge, and relationship building with repeat clients rather than relying on one-time transactions.

### 3. "Can you pitch or introduce one of our products to us right now?"
Always review the company's website or Facebook page before the interview so you can speak naturally about 1 or 2 of their core products or services and who their target customers are in Sri Lanka.`,
      cover_image_url: null,
      author_name: 'JobSmart.lk Editorial Team',
      author_role: 'Sector Interview Guides',
      read_time_minutes: 5,
      status: 'draft',
      published_at: null,
      views_count: 0,
    },
    {
      id: 'blog_draft_top10_10',
      title: 'Employer & Partner Referral Program FAQ: How Job Posting, Verification & Referrals Work',
      slug: 'employer-and-partner-referral-program-faq-jobsmart-lk',
      category: 'Hiring & HR',
      excerpt: `Complete FAQ for Sri Lankan employers and community referrers on publishing vacancies, 16:9 job banners, Verified badges, and referral tracking.`,
      content: `## Frequently Asked Questions for Employers & Community Referrers

JobSmart.lk connects employers with 23,000+ active Sri Lankan job seekers across our web directory, WhatsApp Community, WhatsApp Channel, and Facebook Page. Below are answers to common questions about our employer and partner workflows.

### Q1: How can an employer publish a job vacancy on JobSmart.lk?
Click "Post a Vacancy" in the top navigation bar to choose from three clear options:
- Free Website Publish: Publish your vacancy on the JobSmart.lk public directory at zero cost after admin verification.
- Social Media Share Package (Rs. 1,000): Website listing + broadcast to 23,000+ job seekers on WhatsApp & Facebook + 1 Free Custom Job Poster Design.
- Featured + Targeted Audience Reach Package (Rs. 2,400): Priority Featured placement on the Homepage + full social broadcast + custom poster design.

### Q2: Can we upload a cover image or banner for our job listing?
Yes. Every role that can create or submit a job (Admins, Employers, and Referrers) can optionally upload a 16:9 widescreen image. Our built-in uploader validates the 16:9 ratio automatically and includes one-click Auto-Crop and Auto-Fit tools. Uploaded images appear as a subtle, readable background on job cards and as a full widescreen banner on the job detail page.

### Q3: How does the Partner Referral Program work?
Our community referral network (currently ${meta.referrersCount} registered referrers and ${meta.activeReferralLinks} active referral campaign links) allows registered partners to generate unique referral links (\`/post-job?ref=CODE\`) or submit verified vacancies for Admin review through the Referrer Portal (\`/referrer\`) and track clicks, conversions, and payouts transparently.`,
      cover_image_url: null,
      author_name: 'JobSmart.lk Editorial Team',
      author_role: 'Employer & Partner Operations',
      read_time_minutes: 5,
      status: 'draft',
      published_at: null,
      views_count: 0,
    },
  ];
}

async function ensureTop10DraftBlogsSeeded(forceRefreshDrafts = false): Promise<{
  seededCount: number;
  updatedCount: number;
  totalLiveJobsUsed: number;
}> {
  if (draftSeedInFlight) {
    return { seededCount: 0, updatedCount: 0, totalLiveJobsUsed: 0 };
  }
  if (!forceRefreshDrafts && hasCheckedDraftsThisSession) {
    return { seededCount: 0, updatedCount: 0, totalLiveJobsUsed: 0 };
  }

  draftSeedInFlight = true;
  try {
    const [blogsSnap, jobsSnap, adminsSnap, linksSnap] = await Promise.all([
      getDocs(collection(db, 'blog_posts')),
      getDocs(collection(db, 'jobs')),
      getDocs(collection(db, 'admins')).catch(() => null),
      getDocs(collection(db, 'referral_links')).catch(() => null),
    ]);

    const existingMap = new Map<string, BlogPost>();
    blogsSnap.docs.forEach((d) => {
      existingMap.set(d.id, { ...(d.data() as BlogPost), id: d.id });
    });

    const rawJobs = jobsSnap.docs.map((d) =>
      enrichJob({ ...d.data(), id: d.id }, INITIAL_CATEGORIES, SRI_LANKA_DISTRICTS)
    );
    const activeJobs = rawJobs.filter(
      (j) => j.status === 'published' && !isJobDeadlineExpired(j.deadline)
    );
    const jobsToUse = activeJobs.length > 0 ? activeJobs : rawJobs;
    const verifiedJobsCount = jobsToUse.filter((j) => Boolean(j.is_verified)).length;
    const referrersCount = adminsSnap
      ? adminsSnap.docs.filter((d) => d.data()?.role === 'referrer').length
      : 0;
    const activeReferralLinks = linksSnap
      ? linksSnap.docs.filter((d) => d.data()?.status === 'active').length
      : 0;

    const top10Drafts = buildTop10DraftBlogPostsFromLiveJobs(jobsToUse, {
      totalPublicJobs: activeJobs.length,
      verifiedJobsCount,
      referrersCount,
      activeReferralLinks,
    });

    let seededCount = 0;
    let updatedCount = 0;
    const nowIso = new Date().toISOString();

    for (let i = 0; i < top10Drafts.length; i++) {
      const draft = top10Drafts[i];
      const existing = existingMap.get(draft.id);
      const staggeredTime = new Date(Date.now() - (10 - i) * 60000).toISOString();

      if (!existing) {
        const newPost: BlogPost = {
          ...draft,
          status: 'draft',
          published_at: null,
          created_at: staggeredTime,
          updated_at: staggeredTime,
        };
        await setDoc(doc(db, 'blog_posts', draft.id), newPost).catch(() => undefined);
        seededCount++;
      } else if (forceRefreshDrafts && existing.status === 'draft') {
        // Refresh live Firebase job examples in unedited drafts while preserving any custom cover image
        const refreshedPost: BlogPost = {
          ...existing,
          excerpt: draft.excerpt,
          content: draft.content,
          cover_image_url: existing.cover_image_url || null,
          status: 'draft',
          updated_at: nowIso,
        };
        await setDoc(doc(db, 'blog_posts', draft.id), refreshedPost).catch(() => undefined);
        updatedCount++;
      }
    }

    hasCheckedDraftsThisSession = true;
    return {
      seededCount,
      updatedCount,
      totalLiveJobsUsed: jobsToUse.length,
    };
  } catch (err) {
    console.warn('Draft blogs seed/sync skipped:', err);
    return { seededCount: 0, updatedCount: 0, totalLiveJobsUsed: 0 };
  } finally {
    draftSeedInFlight = false;
  }
}


