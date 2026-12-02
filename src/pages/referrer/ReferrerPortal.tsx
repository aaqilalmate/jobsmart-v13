import React, { useState, useEffect, useMemo } from 'react';
import {
  Briefcase,
  Coins,
  Landmark,
  CheckCircle2,
  PlusCircle,
  LogOut,
  ExternalLink,
  AlertCircle,
  ArrowRight,
  Wallet,
  Send,
  Lock,
  User,
  Eye,
  Link2,
  Copy,
  Check,
  Share2,
  MousePointerClick,
  Users,
  TrendingUp,
  Calendar,
  Power,
} from 'lucide-react';
import {
  AdminUser,
  Job,
  JobCategory,
  Location,
  ReferrerPayout,
  ReferralLink,
  ReferralClick,
  AdRequest,
  ReferralPolicySettings,
} from '../../types';
import {
  INITIAL_CATEGORIES,
  SRI_LANKA_BANKS,
  SRI_LANKA_DISTRICTS,
} from '../../data/sriLankanData';
import { apiClient } from '../../lib/api';
import { Image16x9Uploader } from '../../components/Image16x9Uploader';

interface ReferrerPortalProps {
  onNavigate: (path: string) => void;
}

type DateFilterRange = 'day' | 'week' | 'month' | 'custom' | 'all';

export const ReferrerPortal: React.FC<ReferrerPortalProps> = ({ onNavigate }) => {
  const [referrer, setReferrer] = useState<AdminUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  // Login & Register Form State
  const [authMode, setAuthMode] = useState<'login' | 'register'>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'register' ? 'register' : 'login';
  });
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [signupForm, setSignupForm] = useState({
    full_name: '',
    username: '',
    email: '',
    phone: '',
    password: '',
    bank_name: SRI_LANKA_BANKS[0],
    bank_branch: '',
    bank_account_name: '',
    bank_account_no: '',
  });
  const [loginLoading, setLoginLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // CRM Dashboard State — Default to 'referrals' so link creation & tracking is front and center
  const [activeTab, setActiveTab] = useState<
    'referrals' | 'overview' | 'submissions' | 'submit' | 'payouts'
  >('referrals');

  const [crmData, setCrmData] = useState<{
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
      freeAdsCount?: number;
      paidAdsCount?: number;
      pendingCommissionsCount?: number;
      pendingCommissionsLkr?: number;
      totalEarnedLkr: number;
      totalPaidLkr: number;
      pendingPayoutLkr: number;
      availableBalanceLkr: number;
      ratePerReferralLkr: number;
      earningsEnabled: boolean;
    };
  } | null>(null);

  // Referral Link Generator State
  const [campaignNameInput, setCampaignNameInput] = useState('');
  const [customCodeInput, setCustomCodeInput] = useState('');
  const [creatingLink, setCreatingLink] = useState(false);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [togglingLinkId, setTogglingLinkId] = useState<string | null>(null);

  // Analytics Date Range Filter State
  const [dateRange, setDateRange] = useState<DateFilterRange>('month');
  const [customStartDate, setCustomStartDate] = useState(() => {
    const d = new Date(Date.now() - 30 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [customEndDate, setCustomEndDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [categories, setCategories] = useState<JobCategory[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [sharedJobAnalyticsMap, setSharedJobAnalyticsMap] = useState<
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
  >({});
  const [loadingData, setLoadingData] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Submit Job Form State
  const [showMultiDistricts, setShowMultiDistricts] = useState(false);
  const [jobForm, setJobForm] = useState({
    title: '',
    company_name: '',
    category_id: 'cat_it',
    location_id: 'loc_colombo',
    city: '',
    additional_districts: [] as string[],
    is_all_island: false,
    workplace_type: 'On-site',
    employment_type: 'Full-Time',
    experience_level: '1 - 3 Years',
    salary_min: '',
    salary_max: '',
    salary_label: '',
    closing_date: '',
    description: '',
    responsibilities: '',
    requirements: '',
    benefits: '',
    application_whatsapp: '',
    application_email: '',
    application_url: '',
    image_url: null as string | null,
  });
  const [submittingJob, setSubmittingJob] = useState(false);
  const [referrerDuplicateNotice, setReferrerDuplicateNotice] = useState<{
    title: string;
    company_name: string;
  } | null>(null);

  // Bank Details Form State
  const [bankForm, setBankForm] = useState({
    bank_name: SRI_LANKA_BANKS[0],
    bank_branch: '',
    bank_account_name: '',
    bank_account_no: '',
    phone: '',
  });
  const [savingBank, setSavingBank] = useState(false);
  const [requestingPayout, setRequestingPayout] = useState(false);
  const [withdrawalAmountInput, setWithdrawalAmountInput] = useState('');

  useEffect(() => {
    async function checkSession() {
      try {
        const user = await apiClient.getReferrerMe();
        if (user) {
          setReferrer(user);
          setBankForm({
            bank_name: user.bank_name || SRI_LANKA_BANKS[0],
            bank_branch: user.bank_branch || '',
            bank_account_name: user.bank_account_name || user.full_name || '',
            bank_account_no: user.bank_account_no || '',
            phone: user.phone || '',
          });
        }
      } catch (err) {
        console.error('Referrer session check failed:', err);
      } finally {
        setAuthChecking(false);
      }
    }
    checkSession();
  }, []);

  const loadDashboard = async (refUser: AdminUser) => {
    setLoadingData(true);
    setBannerError(null);
    try {
      const [dashRes, catsRes, locsRes, analyticsRes] = await Promise.allSettled([
        apiClient.getReferrerDashboard(refUser.id),
        apiClient.getCategories(),
        apiClient.getLocations(),
        apiClient.getSharedJobAnalyticsMap('referrer'),
      ]);

      if (dashRes.status === 'fulfilled') {
        setCrmData(dashRes.value);
      } else {
        throw dashRes.reason;
      }

      if (catsRes.status === 'fulfilled' && catsRes.value && catsRes.value.length > 0) {
        setCategories(catsRes.value);
        if (!jobForm.category_id) {
          setJobForm((prev) => ({ ...prev, category_id: catsRes.value[0].id }));
        }
      } else {
        setCategories(INITIAL_CATEGORIES);
      }

      if (locsRes.status === 'fulfilled' && locsRes.value && locsRes.value.length > 0) {
        setLocations(locsRes.value);
      } else {
        setLocations(SRI_LANKA_DISTRICTS);
      }

      if (analyticsRes.status === 'fulfilled') {
        setSharedJobAnalyticsMap(analyticsRes.value || {});
      }
    } catch (err: any) {
      console.error('Failed to load referrer CRM:', err);
      setBannerError(err?.message || 'Failed to load Referrer CRM data. Please refresh and try again.');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (referrer) {
      loadDashboard(referrer);
    }
  }, [referrer]);

  // Date-filtered Analytics Computation
  const filteredAnalytics = useMemo(() => {
    const links = crmData?.links || [];
    const allClicks = crmData?.clicks || [];
    const allReqs = crmData?.referredRequests || [];
    const allJobs = crmData?.jobs || [];

    const now = new Date();
    let startMs = 0;
    let endMs = Number.MAX_SAFE_INTEGER;

    if (dateRange === 'day') {
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      startMs = startOfToday;
    } else if (dateRange === 'week') {
      startMs = now.getTime() - 7 * 86400000;
    } else if (dateRange === 'month') {
      startMs = now.getTime() - 30 * 86400000;
    } else if (dateRange === 'custom') {
      if (customStartDate) {
        startMs = new Date(`${customStartDate}T00:00:00`).getTime();
      }
      if (customEndDate) {
        endMs = new Date(`${customEndDate}T23:59:59.999`).getTime();
      }
    }

    const inWindow = (isoDate?: string | null) => {
      if (!isoDate) return false;
      if (dateRange === 'all') return true;
      const t = new Date(isoDate).getTime();
      return t >= startMs && t <= endMs;
    };

    const clicksInRange = allClicks.filter((c) => inWindow(c.created_at));
    const reqsInRange = allReqs.filter((r) => inWindow(r.created_at));
    const convertedJobIds = new Set(
      allReqs.map((r) => r.published_job_id).filter(Boolean) as string[]
    );
    const standaloneJobsInRange = allJobs.filter(
      (j) => !convertedJobIds.has(j.id) && inWindow(j.created_at)
    );

    const totalClicks = clicksInRange.length;
    const uniqueClicks = new Set(clicksInRange.map((c) => c.visitor_hash)).size;
    const submissionsCount = reqsInRange.length + standaloneJobsInRange.length;

    const approvedCount =
      reqsInRange.filter(
        (r) =>
          r.status === 'approved' ||
          r.status === 'completed' ||
          r.referral_status === 'approved'
      ).length +
      standaloneJobsInRange.filter(
        (j) => j.status === 'published' || j.referral_status === 'approved'
      ).length;

    const pendingCount =
      reqsInRange.filter(
        (r) =>
          r.status !== 'approved' &&
          r.status !== 'completed' &&
          r.status !== 'rejected' &&
          r.status !== 'cancelled' &&
          r.referral_status !== 'approved' &&
          r.referral_status !== 'rejected'
      ).length +
      standaloneJobsInRange.filter((j) => j.status === 'pending_approval').length;

    const rejectedCount =
      reqsInRange.filter(
        (r) =>
          r.status === 'rejected' ||
          r.status === 'cancelled' ||
          r.referral_status === 'rejected'
      ).length +
      standaloneJobsInRange.filter(
        (j) => j.status === 'rejected' || j.referral_status === 'rejected'
      ).length;

    const conversionRate =
      uniqueClicks > 0
        ? Math.min(100, Math.round((reqsInRange.length / uniqueClicks) * 1000) / 10)
        : totalClicks > 0
        ? Math.min(100, Math.round((reqsInRange.length / totalClicks) * 1000) / 10)
        : 0;

    const linkMetrics = links.map((link) => {
      const lClicks = clicksInRange.filter((c) => c.referral_link_id === link.id);
      const lUnique = new Set(lClicks.map((c) => c.visitor_hash)).size;
      const lReqs = reqsInRange.filter(
        (r) => r.referral_link_id === link.id || r.referral_code === link.code
      );
      const lApproved = lReqs.filter(
        (r) =>
          r.status === 'approved' ||
          r.status === 'completed' ||
          r.referral_status === 'approved'
      ).length;
      const lPending = lReqs.filter(
        (r) =>
          r.status !== 'approved' &&
          r.status !== 'completed' &&
          r.status !== 'rejected' &&
          r.status !== 'cancelled' &&
          r.referral_status !== 'approved' &&
          r.referral_status !== 'rejected'
      ).length;
      const lRejected = lReqs.filter(
        (r) =>
          r.status === 'rejected' ||
          r.status === 'cancelled' ||
          r.referral_status === 'rejected'
      ).length;
      const lConv =
        lUnique > 0
          ? Math.min(100, Math.round((lReqs.length / lUnique) * 1000) / 10)
          : lClicks.length > 0
          ? Math.min(100, Math.round((lReqs.length / lClicks.length) * 1000) / 10)
          : 0;

      return {
        link,
        totalClicks: lClicks.length,
        uniqueClicks: lUnique,
        submissions: lReqs.length,
        approved: lApproved,
        pending: lPending,
        rejected: lRejected,
        conversionRate: lConv,
      };
    });

    return {
      totalClicks,
      uniqueClicks,
      submissionsCount,
      approvedCount,
      pendingCount,
      rejectedCount,
      conversionRate,
      linkMetrics,
      reqsInRange,
      standaloneJobsInRange,
    };
  }, [crmData, dateRange, customStartDate, customEndDate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setAuthError(null);
    try {
      const res = await apiClient.referrerLogin(username, password);
      if (!res.success || !res.user) {
        throw new Error(res.error || 'Invalid credentials');
      }
      setReferrer(res.user);
      setBankForm({
        bank_name: res.user.bank_name || SRI_LANKA_BANKS[0],
        bank_branch: res.user.bank_branch || '',
        bank_account_name: res.user.bank_account_name || res.user.full_name || '',
        bank_account_no: res.user.bank_account_no || '',
        phone: res.user.phone || '',
      });
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setAuthError(null);
    try {
      const res = await apiClient.registerReferrerAccount(signupForm);
      if (!res.success || !res.user) {
        throw new Error(res.error || 'Could not create Referrer account');
      }
      setReferrer(res.user);
      setBankForm({
        bank_name: res.user.bank_name || SRI_LANKA_BANKS[0],
        bank_branch: res.user.bank_branch || '',
        bank_account_name: res.user.bank_account_name || res.user.full_name || '',
        bank_account_no: res.user.bank_account_no || '',
        phone: res.user.phone || '',
      });
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await apiClient.referrerLogout();
    setReferrer(null);
    setCrmData(null);
  };

  const handleCreateReferralLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!referrer) return;
    setBannerError(null);
    setBannerSuccess(null);
    setCreatingLink(true);
    try {
      const res = await apiClient.createReferralLink(
        referrer,
        campaignNameInput.trim() || 'Employer Job Submission Link',
        customCodeInput.trim() || undefined
      );
      if (!res.success || !res.link) {
        throw new Error(res.error || 'Could not create referral link.');
      }
      setCampaignNameInput('');
      setCustomCodeInput('');
      setBannerSuccess(
        `Referral link created! Share ${window.location.origin}/post-job?ref=${res.link.code} with employers.`
      );
      await loadDashboard(referrer);
    } catch (err: any) {
      setBannerError(err.message || 'Failed to create referral link.');
    } finally {
      setCreatingLink(false);
    }
  };

  const handleToggleLinkStatus = async (link: ReferralLink) => {
    if (!referrer) return;
    setTogglingLinkId(link.id);
    setBannerError(null);
    try {
      const res = await apiClient.toggleReferralLinkStatus(
        link.id,
        referrer.id,
        !link.is_active,
        false
      );
      if (!res.success) {
        throw new Error(res.error || 'Failed to update link status.');
      }
      await loadDashboard(referrer);
    } catch (err: any) {
      setBannerError(err.message);
    } finally {
      setTogglingLinkId(null);
    }
  };

  const getShareableLinkUrl = (code: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://jobsmart.lk';
    return `${origin}/post-job?ref=${code}`;
  };

  const handleCopyLink = async (link: ReferralLink) => {
    const fullUrl = getShareableLinkUrl(link.code);
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLinkId(link.id);
      setTimeout(() => {
        setCopiedLinkId((prev) => (prev === link.id ? null : prev));
      }, 2500);
    } catch {
      setBannerSuccess(`Referral Link: ${fullUrl}`);
    }
  };

  const handleSubmitJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!referrer) return;
    setBannerError(null);
    setBannerSuccess(null);

    const rawWa = jobForm.application_whatsapp.replace(/\D/g, '').trim();
    const rawEmail = jobForm.application_email.trim();
    const rawUrl = jobForm.application_url.trim();

    if (!rawWa && !rawEmail && !rawUrl) {
      setBannerError(
        'Please provide at least one contact channel (WhatsApp Number, HR Email, or Application Website URL).'
      );
      return;
    }

    if (rawWa && !/^7\d{8}$/.test(rawWa)) {
      setBannerError(
        'Please enter a valid 9-digit Sri Lankan mobile number starting with 7 after +94 (e.g. 771234567).'
      );
      return;
    }

    setSubmittingJob(true);
    try {
      const formattedWa = rawWa ? `+94${rawWa}` : null;
      const derivedMethod = formattedWa ? 'whatsapp' : rawEmail ? 'email' : 'url';
      const res = await apiClient.submitReferrerJob(referrer, {
        ...jobForm,
        application_method: derivedMethod,
        whatsapp_number: formattedWa,
        contact_email: rawEmail || null,
        career_url: rawUrl || null,
        deadline: jobForm.closing_date || null,
        salary_min: jobForm.salary_min ? Number(jobForm.salary_min) : null,
        salary_max: jobForm.salary_max ? Number(jobForm.salary_max) : null,
      });
      if (!res.success) throw new Error(res.error || 'Failed to submit job for approval');
      const submittedTitle = jobForm.title;
      const submittedCompany = jobForm.company_name;
      if ((res as any).duplicateDetected) {
        setReferrerDuplicateNotice({
          title: submittedTitle,
          company_name: submittedCompany,
        });
        setBannerSuccess(
          `Vacancy "${submittedTitle}" is now Pending manual Admin review.`
        );
      } else {
        setBannerSuccess(
          `Vacancy "${submittedTitle}" submitted for Admin review! You can track its approval status under Attributed Submissions.`
        );
      }
      setJobForm({
        title: '',
        company_name: '',
        category_id: categories[0]?.id || 'cat_it',
        location_id: locations[0]?.id || 'loc_colombo',
        city: '',
        additional_districts: [],
        is_all_island: false,
        workplace_type: 'On-site',
        employment_type: 'Full-Time',
        experience_level: '1 - 3 Years',
        salary_min: '',
        salary_max: '',
        salary_label: '',
        closing_date: '',
        description: '',
        responsibilities: '',
        requirements: '',
        benefits: '',
        application_whatsapp: '',
        application_email: '',
        application_url: '',
        image_url: null,
      });
      await loadDashboard(referrer);
      setActiveTab('submissions');
    } catch (err: any) {
      setBannerError(err.message || 'Could not submit job.');
    } finally {
      setSubmittingJob(false);
    }
  };

  const handleSaveBankDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!referrer) return;
    setBannerError(null);
    setBannerSuccess(null);
    setSavingBank(true);
    try {
      const res = await apiClient.updateReferrerBankDetails(referrer.id, bankForm);
      if (!res.success || !res.user) throw new Error(res.error || 'Failed to update bank details');
      setReferrer(res.user);
      setBannerSuccess('Your Sri Lankan bank account details have been saved in Firebase Firestore.');
    } catch (err: any) {
      setBannerError(err.message);
    } finally {
      setSavingBank(false);
    }
  };

  const handleRequestPayout = async () => {
    if (!referrer) return;
    setBannerError(null);
    setBannerSuccess(null);
    setRequestingPayout(true);
    try {
      const requestedNum = withdrawalAmountInput ? Number(withdrawalAmountInput) : undefined;
      const res = await apiClient.requestReferrerPayout(referrer.id, requestedNum);
      if (!res.success) throw new Error(res.error || 'Could not request payout');
      setBannerSuccess(
        `Withdrawal request for Rs. ${(res.payout?.amount_lkr || 0).toLocaleString()} submitted! The requested balance is now locked pending Admin review.`
      );
      setWithdrawalAmountInput('');
      await loadDashboard(referrer);
    } catch (err: any) {
      setBannerError(err.message);
    } finally {
      setRequestingPayout(false);
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white text-xs font-mono">
        Loading Referrer CRM Portal...
      </div>
    );
  }

  // ==========================================
  // REFERRER LOGIN & SELF-REGISTRATION SCREEN
  // ==========================================
  if (!referrer) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 py-10">
        <div className="w-full max-w-md bg-white rounded-3xl p-8 sm:p-10 shadow-2xl border border-slate-800 space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto mb-3">
              <Link2 className="w-8 h-8" />
            </div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
              <span>Partner Referral Tracking & CRM</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Jobsmart Referrer CRM
            </h1>
            <p className="text-xs text-slate-500">
              Create unique employer referral links, track real-time clicks & conversions, and monitor attributed job submissions.
            </p>
          </div>

          {/* Toggle Sign In vs Create Account */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setAuthError(null);
              }}
              className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                authMode === 'login'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setAuthError(null);
              }}
              className={`py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                authMode === 'register'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Create Account
            </button>
          </div>

          {authError && (
            <div className="p-3.5 rounded-xl bg-red-50 text-xs text-red-700 flex items-start gap-2 border border-red-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {authMode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Email
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter your Referrer email"
                    className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-3 rounded-xl shadow-md transition-all cursor-pointer"
              >
                <span>{loginLoading ? 'Signing in...' : 'Sign In to Referrer CRM'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Nuwan Perera"
                  value={signupForm.full_name}
                  onChange={(e) => setSignupForm({ ...signupForm, full_name: e.target.value })}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Username *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. nuwan_ref"
                    value={signupForm.username}
                    onChange={(e) => setSignupForm({ ...signupForm, username: e.target.value })}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Mobile / WhatsApp *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="077 123 4567"
                    value={signupForm.phone}
                    onChange={(e) => setSignupForm({ ...signupForm, phone: e.target.value })}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={signupForm.email}
                  onChange={(e) => setSignupForm({ ...signupForm, email: e.target.value })}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Create Password *
                </label>
                <input
                  type="password"
                  required
                  placeholder="Choose a password (at least 8 characters)"
                  value={signupForm.password}
                  onChange={(e) => setSignupForm({ ...signupForm, password: e.target.value })}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
                />
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-3 rounded-xl shadow-md transition-all cursor-pointer mt-1"
              >
                <span>
                  {loginLoading ? 'Creating Account...' : 'Create Referrer Account & Enter CRM'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          <div className="text-center pt-1">
            <button
              onClick={() => onNavigate('/')}
              className="text-xs text-slate-400 hover:text-slate-600 font-medium cursor-pointer"
            >
              ← Return to Jobsmart.lk Public Site
            </button>
          </div>
        </div>
      </div>
    );
  }

  const stats = crmData?.stats || {
    totalLinks: 0,
    activeLinks: 0,
    totalClicks: 0,
    uniqueClicks: 0,
    conversionRate: 0,
    totalSubmitted: 0,
    approvedCount: 0,
    pendingCount: 0,
    rejectedCount: 0,
    freeAdsCount: 0,
    paidAdsCount: 0,
    pendingCommissionsCount: 0,
    pendingCommissionsLkr: 0,
    totalEarnedLkr: 0,
    totalPaidLkr: 0,
    pendingPayoutLkr: 0,
    availableBalanceLkr: 0,
    ratePerReferralLkr: 500,
    earningsEnabled: true,
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row text-slate-800">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-slate-900 text-slate-300 flex-shrink-0 flex flex-col justify-between border-r border-slate-800">
        <div className="p-5 space-y-6">
          <div className="flex items-center gap-3 pb-5 border-b border-slate-800">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white tracking-tight">Jobsmart.lk</div>
              <div className="text-[11px] font-mono text-emerald-400 font-medium">
                Referrer CRM Portal
              </div>
            </div>
          </div>

          <nav className="space-y-1 text-xs font-semibold">
            {[
              {
                id: 'referrals',
                label: `Referrals & Links (${stats.totalLinks})`,
                icon: Link2,
              },
              {
                id: 'submissions',
                label: `Attributed Submissions (${stats.totalSubmitted})`,
                icon: Briefcase,
              },
              {
                id: 'overview',
                label: 'CRM Overview',
                icon: TrendingUp,
              },
              {
                id: 'submit',
                label: 'Direct Vacancy Entry',
                icon: PlusCircle,
              },
              {
                id: 'payouts',
                label: 'Bank Details & Earnings',
                icon: Landmark,
              },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id as any);
                    setBannerError(null);
                    setBannerSuccess(null);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-colors text-left cursor-pointer ${
                    isActive
                      ? 'bg-emerald-600 text-white font-bold shadow-xs'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 bg-slate-950/40 space-y-3">
          <div className="px-2 py-1">
            <div className="text-xs font-bold text-white truncate">{referrer.full_name}</div>
            <div className="text-[10px] text-slate-400 flex items-center justify-between mt-0.5">
              <span className="font-mono">@{referrer.username}</span>
              <span className="uppercase text-[9px] font-bold text-emerald-400 bg-emerald-950 px-1.5 py-0.5 rounded">
                Referrer
              </span>
            </div>
          </div>

          <div className="space-y-1 pt-1 text-xs">
            <button
              onClick={() => onNavigate('/')}
              className="w-full flex items-center gap-2 text-slate-400 hover:text-white px-2 py-1.5 rounded-lg hover:bg-slate-800 transition-colors text-left cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View Public Jobsmart.lk</span>
            </button>

            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2 text-red-400 hover:text-red-300 px-2 py-1.5 rounded-lg hover:bg-red-950/40 transition-colors text-left cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
          {bannerError && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{bannerError}</span>
            </div>
          )}

          {bannerSuccess && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{bannerSuccess}</span>
            </div>
          )}

          {/* Top Date Range Analytics Filter Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
              <div>
                <span className="text-xs font-bold text-slate-900 block">
                  Referral Performance & Analytics Filter
                </span>
                <span className="text-[11px] text-slate-500">
                  Showing real-time Firebase click & submission metrics for your links
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'day', label: 'Today' },
                  { id: 'week', label: 'Last 7 Days' },
                  { id: 'month', label: 'Last 30 Days' },
                  { id: 'all', label: 'All Time' },
                  { id: 'custom', label: 'Custom Range' },
                ] as Array<{ id: DateFilterRange; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDateRange(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    dateRange === opt.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}

              {dateRange === 'custom' && (
                <div className="flex items-center gap-1.5 text-xs">
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs bg-slate-50"
                  />
                  <span className="text-slate-400">to</span>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs bg-slate-50"
                  />
                </div>
              )}
            </div>
          </div>

          {/* KPI Summary Strip (Date-Filtered) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>Total Link Clicks</span>
                <MousePointerClick className="w-4 h-4 text-blue-600" />
              </div>
              <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
                {filteredAnalytics.totalClicks}
              </div>
              <div className="text-[11px] text-slate-500">
                Across {stats.activeLinks} active link{stats.activeLinks === 1 ? '' : 's'}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>Unique Clicks</span>
                <Users className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="text-2xl font-extrabold text-indigo-700 font-mono tabular-nums">
                {filteredAnalytics.uniqueClicks}
              </div>
              <div className="text-[11px] text-slate-500">Deduplicated visitors</div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>Job Submissions</span>
                <Briefcase className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
                {filteredAnalytics.submissionsCount}
              </div>
              <div className="text-[11px] text-slate-500">
                {filteredAnalytics.approvedCount} approved · {filteredAnalytics.pendingCount} pending
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>Conversion Rate</span>
                <TrendingUp className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-extrabold text-amber-700 font-mono tabular-nums">
                {filteredAnalytics.conversionRate}%
              </div>
              <div className="text-[11px] text-slate-500">Submissions / Unique Clicks</div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1 col-span-2 sm:col-span-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>Paid Ad Commission</span>
                <Coins className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-xl font-extrabold text-emerald-700 font-mono tabular-nums">
                Rs. {stats.totalEarnedLkr.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500">
                Rs. 500 per confirmed Paid Ad ({stats.paidAdsCount || 0} Paid · {stats.freeAdsCount || 0} Free)
              </div>
            </div>
          </div>

          {/* Referrer Paid-Ad Commission & Vacancy Breakdown Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="bg-white rounded-xl border border-slate-200 p-3.5">
              <span className="text-[11px] text-slate-500 block">Total Submitted</span>
              <strong className="text-lg font-extrabold text-slate-900">{stats.totalSubmitted}</strong>
              <span className="block text-[10px] text-slate-400">
                {stats.approvedCount} Approved · {stats.rejectedCount} Rejected
              </span>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-3.5">
              <span className="text-[11px] text-slate-500 block">Free Advertisements</span>
              <strong className="text-lg font-extrabold text-slate-700">{stats.freeAdsCount || 0}</strong>
              <span className="block text-[10px] text-slate-400">Commission: Rs. 0</span>
            </div>
            <div className="bg-emerald-50/70 rounded-xl border border-emerald-200 p-3.5">
              <span className="text-[11px] text-emerald-800 block">Paid Advertisements</span>
              <strong className="text-lg font-extrabold text-emerald-700">{stats.paidAdsCount || 0}</strong>
              <span className="block text-[10px] text-emerald-700">+Rs. 500 each confirmed</span>
            </div>
            <div className="bg-amber-50/70 rounded-xl border border-amber-200 p-3.5">
              <span className="text-[11px] text-amber-800 block">Pending Commissions</span>
              <strong className="text-lg font-extrabold text-amber-700">
                Rs. {(stats.pendingCommissionsLkr || 0).toLocaleString()}
              </strong>
              <span className="block text-[10px] text-amber-700">
                {stats.pendingCommissionsCount || 0} Paid Ad(s) awaiting payment
              </span>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-3.5">
              <span className="text-[11px] text-slate-500 block">Available Balance</span>
              <strong className="text-lg font-extrabold text-emerald-700">
                Rs. {stats.availableBalanceLkr.toLocaleString()}
              </strong>
              <span className="block text-[10px] text-slate-400">
                Locked: Rs. {stats.pendingPayoutLkr.toLocaleString()}
              </span>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-3.5">
              <span className="text-[11px] text-slate-500 block">Total Paid Out</span>
              <strong className="text-lg font-extrabold text-slate-900">
                Rs. {stats.totalPaidLkr.toLocaleString()}
              </strong>
              <span className="block text-[10px] text-slate-400">
                {crmData?.payouts?.length || 0} Withdrawal Request(s)
              </span>
            </div>
          </div>

          {/* ==========================================================
              TAB 1: REFERRALS & CAMPAIGN LINKS (Create & Manage Links)
             ========================================================== */}
          {(activeTab === 'referrals' || activeTab === 'overview') && (
            <div className="space-y-6">
              {/* Create Unique Referral Link Card */}
              <div className="bg-white rounded-2xl border border-emerald-200 p-6 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded mb-1">
                      <Link2 className="w-3 h-3" />
                      <span>Referral Link Generator</span>
                    </div>
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                      Create a Unique Employer Referral Link
                    </h2>
                    <p className="text-xs text-slate-500">
                      Generate unique links to the employer job submission form (e.g.{' '}
                      <code className="font-mono text-slate-700">
                        /post-job?ref=UNIQUE_CODE
                      </code>
                      ). When an employer opens your link and submits a vacancy, it is automatically attributed to your CRM.
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleCreateReferralLink}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                >
                  <div className="sm:col-span-6">
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Campaign / Link Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={campaignNameInput}
                      onChange={(e) => setCampaignNameInput(e.target.value)}
                      placeholder="e.g. LinkedIn HR Outreach, Facebook IT Employers, WhatsApp Group"
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Custom Code (Optional)
                    </label>
                    <input
                      type="text"
                      value={customCodeInput}
                      onChange={(e) =>
                        setCustomCodeInput(
                          e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase()
                        )
                      }
                      placeholder="Auto-generated if blank"
                      maxLength={24}
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono uppercase focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      disabled={creatingLink}
                      className="w-full inline-flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow-xs transition-colors cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4 shrink-0" />
                      <span>{creatingLink ? 'Creating...' : 'Create Referral Link'}</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* My Referral Links & Date-Filtered Analytics Table */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      My Referral Links & Campaign Analytics ({filteredAnalytics.linkMetrics.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Copy and share your unique links with employers. Metrics below reflect your selected date filter.
                    </p>
                  </div>
                </div>

                {loadingData ? (
                  <div className="p-10 text-center text-xs text-slate-400">
                    Loading your referral links from Firebase...
                  </div>
                ) : filteredAnalytics.linkMetrics.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-700">
                      <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="py-3 px-4">Campaign & Shareable Link</th>
                          <th className="py-3 px-4">Created</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Total Clicks</th>
                          <th className="py-3 px-4 text-right">Unique Clicks</th>
                          <th className="py-3 px-4 text-right">Job Submissions</th>
                          <th className="py-3 px-4 text-right">Conv. Rate</th>
                          <th className="py-3 px-4 text-right">Share & Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredAnalytics.linkMetrics.map((item) => {
                          const { link } = item;
                          const shareUrl = getShareableLinkUrl(link.code);
                          const isCopied = copiedLinkId === link.id;
                          const waShareUrl = `https://wa.me/?text=${encodeURIComponent(
                            `Publish your company's job vacancy on Jobsmart.lk (Reach 23,000+ Sri Lankan job seekers): ${shareUrl}`
                          )}`;

                          return (
                            <tr key={link.id} className="hover:bg-slate-50/90">
                              <td className="py-3.5 px-4">
                                <div className="font-bold text-slate-900 flex items-center gap-2">
                                  <span>{link.campaign_name}</span>
                                  <span className="font-mono text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                                    ?ref={link.code}
                                  </span>
                                </div>
                                <div className="font-mono text-[11px] text-blue-600 truncate max-w-xs sm:max-w-md mt-0.5">
                                  {shareUrl}
                                </div>
                              </td>

                              <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                                {new Date(link.created_at).toLocaleDateString('en-GB')}
                              </td>

                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span
                                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded uppercase ${
                                    link.is_active
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-slate-200 text-slate-600'
                                  }`}
                                >
                                  {link.is_active ? 'Active' : 'Paused'}
                                </span>
                              </td>

                              <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                                {item.totalClicks}
                              </td>

                              <td className="py-3.5 px-4 text-right font-mono font-bold text-indigo-700">
                                {item.uniqueClicks}
                              </td>

                              <td className="py-3.5 px-4 text-right">
                                <div className="font-mono font-bold text-emerald-700">
                                  {item.submissions}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {item.approved} appr · {item.pending} pend
                                </div>
                              </td>

                              <td className="py-3.5 px-4 text-right font-mono font-bold text-amber-700">
                                {item.conversionRate}%
                              </td>

                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyLink(link)}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                                      isCopied
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-slate-900 hover:bg-slate-800 text-white'
                                    }`}
                                  >
                                    {isCopied ? (
                                      <>
                                        <Check className="w-3.5 h-3.5" />
                                        <span>Copied</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3.5 h-3.5" />
                                        <span>Copy Link</span>
                                      </>
                                    )}
                                  </button>

                                  <a
                                    href={waShareUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold transition-colors"
                                  >
                                    <Share2 className="w-3.5 h-3.5" />
                                    <span>Share</span>
                                  </a>

                                  <button
                                    type="button"
                                    disabled={togglingLinkId === link.id}
                                    onClick={() => handleToggleLinkStatus(link)}
                                    title={link.is_active ? 'Pause Link' : 'Activate Link'}
                                    className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
                                  >
                                    <Power className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-10 text-center space-y-2">
                    <div className="text-xs font-bold text-slate-700">
                      No referral links created yet
                    </div>
                    <p className="text-xs text-slate-400 max-w-md mx-auto">
                      Use the "Create a Unique Employer Referral Link" box above to generate your first tracking link and share it with employers.
                    </p>
                  </div>
                )}
              </div>

              {/* Recent Attributed Employer Job Submissions Preview */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Attributed Employer Job Submissions ({crmData?.referredRequests?.length || 0})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Jobs submitted by employers through your unique referral links. Only Admins can approve or publish submissions.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('submissions')}
                    className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    View Full Submissions List →
                  </button>
                </div>

                {crmData?.referredRequests && crmData.referredRequests.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-700">
                      <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="py-3 px-4">Ref #</th>
                          <th className="py-3 px-4">Employer & Job Title</th>
                          <th className="py-3 px-4">Referral Campaign / Code</th>
                          <th className="py-3 px-4">Package</th>
                          <th className="py-3 px-4">Submitted Date</th>
                          <th className="py-3 px-4">Admin Review Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {crmData.referredRequests.slice(0, 8).map((req) => (
                          <tr key={req.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4 font-mono font-bold text-blue-700">
                              {req.reference_no}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900">{req.job_title}</div>
                              <div className="text-[11px] text-slate-500">
                                {req.employer_name} · {req.location}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-medium text-slate-800">
                                {req.referral_campaign_name || 'Referral Link'}
                              </div>
                              <div className="font-mono text-[10px] text-slate-500">
                                Code: {req.referral_code || 'N/A'}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span className="text-[11px] font-semibold text-slate-700">
                                {req.package_name || req.package_type || 'Standard'}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                              {new Date(req.created_at).toLocaleDateString('en-GB')}
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`text-[10px] font-bold px-2.5 py-1 rounded uppercase ${
                                  req.status === 'completed' || req.status === 'approved'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : req.status === 'rejected' || req.status === 'cancelled'
                                    ? 'bg-red-100 text-red-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {req.status.replace(/_/g, ' ')}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No employer submissions recorded via your referral links yet. Share your link above to start tracking employer submissions!
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==========================================================
              TAB 2: ATTRIBUTED SUBMISSIONS (Employer Link Submissions + Direct)
             ========================================================== */}
          {activeTab === 'submissions' && (
            <div className="space-y-6">
              {/* Employer Submissions via Referral Links */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Employer Submissions via Referral Links (
                      {filteredAnalytics.reqsInRange.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Read-only view of jobs submitted by employers using your unique referral links. Only Admins can approve, publish, or reject jobs.
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Reference #</th>
                        <th className="py-3 px-4">Job Title & Employer</th>
                        <th className="py-3 px-4">Campaign & Code</th>
                        <th className="py-3 px-4">Selected Package</th>
                        <th className="py-3 px-4">Submitted Date</th>
                        <th className="py-3 px-4">Submission Status</th>
                        <th className="py-3 px-4">Vacancy Analytics</th>
                        {stats.earningsEnabled && <th className="py-3 px-4">Commission</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredAnalytics.reqsInRange.length > 0 ? (
                        filteredAnalytics.reqsInRange.map((req) => {
                          const isApproved =
                            req.status === 'completed' ||
                            req.status === 'approved' ||
                            req.referral_status === 'approved';
                          const isRejected =
                            req.status === 'rejected' ||
                            req.status === 'cancelled' ||
                            req.referral_status === 'rejected';
                          const sharedMetrics =
                            req.published_job_id && sharedJobAnalyticsMap[req.published_job_id]
                              ? sharedJobAnalyticsMap[req.published_job_id]
                              : null;

                          return (
                            <tr key={req.id} className="hover:bg-slate-50">
                              <td className="py-3.5 px-4 font-mono font-bold text-blue-700">
                                {req.reference_no}
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-bold text-slate-900">{req.job_title}</div>
                                <div className="text-[11px] text-slate-500">
                                  {req.employer_name} · {req.location}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-semibold text-slate-800">
                                  {req.referral_campaign_name || 'Referral Link'}
                                </div>
                                <div className="font-mono text-[10px] text-slate-500">
                                  ?ref={req.referral_code}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="text-[11px] font-medium text-slate-700">
                                  {req.package_name || req.package_type || 'Standard'}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                                {new Date(req.created_at).toLocaleDateString('en-GB')}
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`text-[10px] font-bold px-2.5 py-1 rounded uppercase ${
                                    isApproved
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : isRejected
                                      ? 'bg-red-100 text-red-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {isApproved
                                    ? 'Approved'
                                    : isRejected
                                    ? 'Cancelled / Rejected'
                                    : 'Pending'}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                {sharedMetrics ? (
                                  <div className="font-mono text-[11px] space-y-0.5 bg-blue-50/70 border border-blue-200 rounded-lg px-2.5 py-1.5">
                                    <div className="font-extrabold text-slate-900">
                                      {sharedMetrics.unique_views} views · {sharedMetrics.unique_apply_clicks} applies
                                    </div>
                                    <div className="text-[10px] font-bold text-emerald-700">
                                      CTR: {sharedMetrics.ctr_percent}% · QR: {sharedMetrics.qr_scans}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-[10px] text-slate-400">
                                    Private (Admin Only)
                                  </span>
                                )}
                              </td>
                              {stats.earningsEnabled && (
                                <td className="py-3.5 px-4 font-mono font-bold">
                                  {req.ad_type === 'paid' && req.ad_payment_status === 'paid' && req.commission_status === 'credited' ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px]">
                                      Paid · +Rs. {(req.commission_amount_lkr || 500).toLocaleString()} Credited
                                    </span>
                                  ) : req.ad_type === 'paid' && req.commission_status === 'reversed' ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-red-100 text-red-800 text-[10px]">
                                      Cancelled / Rejected
                                    </span>
                                  ) : req.ad_type === 'paid' ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">
                                      Pending Payment
                                    </span>
                                  ) : (
                                    <span className="text-slate-500 text-[10px]">
                                      Free Ad · Rs. 0
                                    </span>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td
                            colSpan={stats.earningsEnabled ? 8 : 7}
                            className="py-10 text-center text-slate-400"
                          >
                            No employer job submissions in this date range.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Direct Referrer-Submitted Vacancies */}
              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Direct Portal Vacancy Submissions ({crmData?.jobs?.length || 0})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Vacancies submitted directly or converted to live published listings.
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Job Title & Employer</th>
                        <th className="py-3 px-4">Industry & District</th>
                        <th className="py-3 px-4">Referral Code</th>
                        <th className="py-3 px-4">Submitted Date</th>
                        <th className="py-3 px-4">Approval Status</th>
                        <th className="py-3 px-4">Vacancy Analytics</th>
                        <th className="py-3 px-4 text-right">Public Link</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {crmData?.jobs && crmData.jobs.length > 0 ? (
                        crmData.jobs.map((job) => {
                          const sharedMetrics = sharedJobAnalyticsMap[job.id] || null;
                          return (
                            <tr key={job.id} className="hover:bg-slate-50">
                              <td className="py-3.5 px-4">
                                <div className="font-bold text-slate-900">{job.title}</div>
                                <div className="text-[11px] text-slate-500">{job.company_name}</div>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="text-slate-800">{job.category_name}</div>
                                <div className="text-[11px] text-slate-400">{job.location_name}</div>
                              </td>
                              <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600">
                                {job.referral_code ? `?ref=${job.referral_code}` : 'Direct Entry'}
                              </td>
                              <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                                {new Date(job.created_at).toLocaleDateString('en-GB')}
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`text-[10px] font-bold px-2.5 py-1 rounded uppercase ${
                                    job.status === 'published'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : job.status === 'pending_approval'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-red-100 text-red-800'
                                  }`}
                                >
                                  {job.status === 'published'
                                    ? 'Paid / Published'
                                    : job.status === 'pending_approval'
                                    ? 'Pending'
                                    : job.status === 'rejected'
                                    ? 'Rejected'
                                    : 'Cancelled'}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                {sharedMetrics ? (
                                  <div className="font-mono text-[11px] space-y-0.5 bg-blue-50/70 border border-blue-200 rounded-lg px-2.5 py-1.5">
                                    <div className="font-extrabold text-slate-900">
                                      {sharedMetrics.unique_views} views · {sharedMetrics.unique_apply_clicks} applies
                                    </div>
                                    <div className="text-[10px] font-bold text-emerald-700">
                                      CTR: {sharedMetrics.ctr_percent}% · QR: {sharedMetrics.qr_scans}
                                    </div>
                                  </div>
                                ) : (
                                  <span className="text-[10px] text-slate-400">
                                    Private (Admin Only)
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                {job.status === 'published' ? (
                                  <button
                                    onClick={() => onNavigate(`/jobs/${job.slug}`)}
                                    className="inline-flex items-center gap-1 text-blue-600 hover:underline font-semibold cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>View Live</span>
                                  </button>
                                ) : (
                                  <span className="text-slate-400 text-[11px]">Awaiting review</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-400">
                            No direct vacancy submissions yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==========================================================
              TAB 3: DIRECT VACANCY ENTRY FOR ADMIN APPROVAL
             ========================================================== */}
          {activeTab === 'submit' && (
            <form
              onSubmit={handleSubmitJob}
              className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-xs"
            >
              <div className="border-b border-slate-100 pb-4">
                <h2 className="text-lg font-extrabold text-slate-900">
                  Submit a Verified Job Vacancy for Admin Review
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Prefer sharing a link with employers instead? Use the{' '}
                  <button
                    type="button"
                    onClick={() => setActiveTab('referrals')}
                    className="text-emerald-700 font-bold underline cursor-pointer"
                  >
                    Referrals & Links
                  </button>{' '}
                  section to generate your unique employer link.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Job Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Senior Accounts Executive"
                    value={jobForm.title}
                    onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Employer / Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ceylinco Commercial PLC"
                    value={jobForm.company_name}
                    onChange={(e) => setJobForm({ ...jobForm, company_name: e.target.value })}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Category / Industry *
                  </label>
                  <select
                    value={jobForm.category_id}
                    onChange={(e) => setJobForm({ ...jobForm, category_id: e.target.value })}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Workplace / Online Mode
                  </label>
                  <select
                    value={jobForm.workplace_type}
                    onChange={(e) => {
                      const nextWp = e.target.value;
                      setJobForm((prev) => ({
                        ...prev,
                        workplace_type: nextWp,
                        location_id:
                          nextWp === 'Remote'
                            ? 'online'
                            : prev.location_id === 'online'
                            ? locations[0]?.id || 'loc_colombo'
                            : prev.location_id,
                      }));
                    }}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="On-site">On-site</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Remote">Remote / Online Work (Visible in All Districts)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Primary District{' '}
                    {jobForm.workplace_type === 'Remote' ? (
                      <span className="text-emerald-700 font-normal">(Optional for Online)</span>
                    ) : (
                      '*'
                    )}
                  </label>
                  <select
                    value={jobForm.location_id}
                    onChange={(e) => setJobForm({ ...jobForm, location_id: e.target.value })}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    {jobForm.workplace_type === 'Remote' && (
                      <option value="online">
                        Online / All Districts (No Specific District Required)
                      </option>
                    )}
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name} ({l.province})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    City / Town / Branch (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Dehiwala, Bambalapitiya, Kandy City"
                    value={jobForm.city}
                    onChange={(e) => setJobForm({ ...jobForm, city: e.target.value })}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Employment Type
                  </label>
                  <select
                    value={jobForm.employment_type}
                    onChange={(e) => setJobForm({ ...jobForm, employment_type: e.target.value })}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="Full-Time">Full-Time</option>
                    <option value="Part-Time">Part-Time</option>
                    <option value="Contract">Contract</option>
                    <option value="Internship">Internship</option>
                  </select>
                </div>

                {/* Multi-District Branches & Island-Wide Coverage Selector */}
                <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-800">
                        Multi-District Branches & Island-Wide Coverage (Optional)
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {jobForm.workplace_type === 'Remote'
                          ? 'Online / Remote works automatically appear in all district filtered searches.'
                          : 'Select additional districts if this vacancy has branches across multiple districts.'}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={jobForm.is_all_island}
                          onChange={(e) =>
                            setJobForm((prev) => ({
                              ...prev,
                              is_all_island: e.target.checked,
                              additional_districts: e.target.checked
                                ? locations
                                    .filter((l) => l.id !== prev.location_id)
                                    .map((l) => l.id)
                                : [],
                            }))
                          }
                          className="rounded text-blue-600 h-3.5 w-3.5"
                        />
                        <span>All 25 Districts (Island-Wide)</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowMultiDistricts((v) => !v)}
                        className="text-xs font-bold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 px-2.5 py-1 rounded-lg cursor-pointer"
                      >
                        {showMultiDistricts
                          ? 'Hide Districts'
                          : `+ Select Branch Districts (${jobForm.additional_districts.length})`}
                      </button>
                    </div>
                  </div>

                  {showMultiDistricts && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 pt-2 border-t border-slate-200">
                      {locations
                        .filter((l) => l.id !== jobForm.location_id)
                        .map((loc) => {
                          const checked =
                            jobForm.is_all_island ||
                            jobForm.additional_districts.includes(loc.id);
                          return (
                            <label
                              key={loc.id}
                              className={`flex items-center gap-1.5 text-[11px] px-2.5 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-blue-50 border-blue-300 text-blue-900 font-semibold'
                                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const isChecked = e.target.checked;
                                  setJobForm((prev) => {
                                    const nextList = isChecked
                                      ? Array.from(
                                          new Set([...prev.additional_districts, loc.id])
                                        )
                                      : prev.additional_districts.filter(
                                          (id) => id !== loc.id
                                        );
                                    return {
                                      ...prev,
                                      is_all_island: false,
                                      additional_districts: nextList,
                                    };
                                  });
                                }}
                                className="rounded text-blue-600 h-3.5 w-3.5"
                              />
                              <span className="truncate">{loc.name}</span>
                            </label>
                          );
                        })}
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Salary Label (e.g. Rs. 85,000 - 120,000 or Negotiable)
                  </label>
                  <input
                    type="text"
                    placeholder="Rs. 85,000 - Rs. 120,000 + Allowances"
                    value={jobForm.salary_label}
                    onChange={(e) => setJobForm({ ...jobForm, salary_label: e.target.value })}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Application Closing Date
                  </label>
                  <input
                    type="date"
                    value={jobForm.closing_date}
                    onChange={(e) => setJobForm({ ...jobForm, closing_date: e.target.value })}
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Job Description *
                  </label>
                  <textarea
                    rows={4}
                    required
                    placeholder="Overview of the role, team, and work scope..."
                    value={jobForm.description}
                    onChange={(e) =>
                      setJobForm({
                        ...jobForm,
                        description: e.target.value,
                      })
                    }
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Key Responsibilities
                  </label>
                  <textarea
                    rows={4}
                    placeholder="List the core daily duties and responsibilities..."
                    value={jobForm.responsibilities}
                    onChange={(e) =>
                      setJobForm({
                        ...jobForm,
                        responsibilities: e.target.value,
                      })
                    }
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Candidate Requirements &amp; Qualifications *
                </label>
                <textarea
                  rows={4}
                  required
                  placeholder="Required qualifications, experience, and skills..."
                  value={jobForm.requirements}
                  onChange={(e) => setJobForm({ ...jobForm, requirements: e.target.value })}
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="pt-2 border-t border-slate-100">
                <Image16x9Uploader
                  label="Optional Job Image / Vacancy Banner"
                  value={jobForm.image_url}
                  onChange={(dataUrl) => setJobForm({ ...jobForm, image_url: dataUrl })}
                  helperText="Optional. Any landscape, square, or portrait poster/image (PNG, JPG, WebP) is accepted in its natural aspect ratio without cropping."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Employer WhatsApp Number (Sri Lanka +94)
                  </label>
                  <div className="flex items-stretch rounded-lg border border-slate-200 bg-slate-50 overflow-hidden focus-within:ring-2 focus-within:ring-blue-500">
                    <span className="px-2.5 py-2.5 bg-slate-200 text-slate-700 font-mono text-xs font-bold select-none flex items-center">
                      +94
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={9}
                      placeholder="771234567"
                      value={jobForm.application_whatsapp}
                      onChange={(e) => {
                        const digitsOnly = e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 9);
                        setJobForm({ ...jobForm, application_whatsapp: digitsOnly });
                      }}
                      className="flex-1 text-xs p-2.5 bg-slate-50 font-mono focus:outline-none"
                    />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    9 digits starting with 7 (e.g. 771234567)
                  </p>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Employer HR Email (Optional)
                  </label>
                  <input
                    type="email"
                    placeholder="careers@company.lk"
                    value={jobForm.application_email}
                    onChange={(e) =>
                      setJobForm({ ...jobForm, application_email: e.target.value })
                    }
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Application / Career Website URL (Optional)
                  </label>
                  <input
                    type="url"
                    placeholder="https://company.lk/careers"
                    value={jobForm.application_url}
                    onChange={(e) =>
                      setJobForm({ ...jobForm, application_url: e.target.value })
                    }
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('referrals')}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingJob}
                  className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-6 py-2.5 rounded-xl shadow-xs cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {submittingJob ? 'Submitting...' : 'Submit Job for Admin Review'}
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* ==========================================================
              TAB 4: BANK DETAILS & EARNINGS POLICY
             ========================================================== */}
          {activeTab === 'payouts' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Bank Account Form */}
              <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
                <div className="border-b border-slate-100 pb-3">
                  <h2 className="text-base font-extrabold text-slate-900">
                    My Sri Lankan Bank Account Details
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Save your bank account details for commission payouts when a referral commission policy is active.
                  </p>
                </div>

                <form onSubmit={handleSaveBankDetails} className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Bank Name *
                    </label>
                    <select
                      value={bankForm.bank_name}
                      onChange={(e) => setBankForm({ ...bankForm, bank_name: e.target.value })}
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      {SRI_LANKA_BANKS.map((bank) => (
                        <option key={bank} value={bank}>
                          {bank}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Branch Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Colombo 03 / Kandy City Branch"
                      value={bankForm.bank_branch}
                      onChange={(e) => setBankForm({ ...bankForm, bank_branch: e.target.value })}
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Account Holder Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Name as appearing on bank account"
                      value={bankForm.bank_account_name}
                      onChange={(e) =>
                        setBankForm({ ...bankForm, bank_account_name: e.target.value })
                      }
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Bank Account Number *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 8001234567"
                      value={bankForm.bank_account_no}
                      onChange={(e) =>
                        setBankForm({ ...bankForm, bank_account_no: e.target.value })
                      }
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Contact Mobile / WhatsApp Number
                    </label>
                    <input
                      type="text"
                      placeholder="077 123 4567"
                      value={bankForm.phone}
                      onChange={(e) => setBankForm({ ...bankForm, phone: e.target.value })}
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingBank}
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-3 rounded-xl shadow-xs cursor-pointer"
                  >
                    {savingBank ? 'Saving Bank Details...' : 'Save Bank Account Details'}
                  </button>
                </form>
              </div>

              {/* Commission Policy Status & Payout History */}
              <div className="lg:col-span-6 space-y-6">
                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Commission & Earnings Status
                      </span>
                      {stats.earningsEnabled ? (
                        <div className="text-3xl font-extrabold text-emerald-700 font-mono mt-1">
                          Rs. {stats.availableBalanceLkr.toLocaleString()} LKR
                        </div>
                      ) : (
                        <div className="text-base font-extrabold text-slate-800 mt-1">
                          Commission Policy Not Active
                        </div>
                      )}
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center">
                      <Wallet className="w-6 h-6" />
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-slate-700 space-y-1">
                    <div className="font-bold text-emerald-900">
                      Official Paid Advertisement Commission Rule (Rs. 500)
                    </div>
                    <p>
                      Free job advertisements earn <strong>Rs. 0</strong>. When a referred vacancy is converted into a <strong>Paid Advertisement</strong> and payment is confirmed by the Admin, <strong>Rs. 500</strong> is credited to your balance.
                    </p>
                  </div>

                  <div className="space-y-2 pt-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Withdrawal Amount (LKR) — Min Rs. 500
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        min={500}
                        max={Math.max(500, stats.availableBalanceLkr)}
                        value={withdrawalAmountInput}
                        onChange={(e) => setWithdrawalAmountInput(e.target.value)}
                        placeholder={`Max: Rs. ${stats.availableBalanceLkr}`}
                        disabled={stats.availableBalanceLkr < 500}
                        className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold w-48 disabled:bg-slate-100"
                      />
                      <button
                        type="button"
                        disabled={requestingPayout || stats.availableBalanceLkr < 500}
                        onClick={handleRequestPayout}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs py-2.5 px-4 rounded-xl shadow-xs transition-colors cursor-pointer"
                      >
                        {requestingPayout
                          ? 'Submitting Withdrawal...'
                          : stats.availableBalanceLkr >= 500
                          ? `Request Withdrawal`
                          : 'Min Rs. 500 Balance Required'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Payout History */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
                  <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
                    Bank Payout History
                  </h3>

                  {crmData?.payouts && crmData.payouts.length > 0 ? (
                    <div className="divide-y divide-slate-100">
                      {crmData.payouts.map((p) => (
                        <div
                          key={p.id}
                          className="py-3 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-mono font-bold text-slate-900">
                              Rs. {p.amount_lkr.toLocaleString()} LKR ({p.jobs_count} referrals)
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {p.bank_name} · Acc: {p.bank_account_no}
                            </div>
                            {p.payment_reference && (
                              <div className="text-[10px] font-mono text-emerald-700 mt-0.5">
                                Bank Ref: {p.payment_reference}
                              </div>
                            )}
                          </div>

                          <div className="text-right">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                                p.status === 'paid'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : p.status === 'pending'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {p.status}
                            </span>
                            <div className="text-[10px] font-mono text-slate-400 mt-1">
                              {new Date(p.requested_at).toLocaleDateString('en-GB')}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-xs text-slate-400">
                      No bank payout requests recorded.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Instant Submitter Notice Modal when a Potential Duplicate is Detected */}
      {referrerDuplicateNotice && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-amber-300 max-w-md w-full overflow-hidden shadow-2xl">
            <div className="p-4 bg-amber-500 text-slate-950 flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-slate-950 shrink-0" />
              <div>
                <h3 className="text-sm font-extrabold">
                  Potential Duplicate Submission — Status: Pending
                </h3>
                <p className="text-[11px] font-semibold text-slate-900">
                  Routed to Admin Approval for Manual Verification
                </p>
              </div>
            </div>
            <div className="p-5 space-y-3.5 text-xs text-slate-700">
              <p>
                Your submission for <strong>{referrerDuplicateNotice.title}</strong> at{' '}
                <strong>{referrerDuplicateNotice.company_name}</strong> closely matches an existing Pending or Published job in our system.
              </p>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1">
                <div className="font-bold">Current Status: Pending</div>
                <p className="text-[11px]">
                  It has been placed in <strong>Pending</strong> status for manual Admin review. If the Admin confirms it is not a duplicate, it will continue through the normal approval workflow under your referrer account.
                </p>
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setReferrerDuplicateNotice(null)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer"
                >
                  Understood
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
