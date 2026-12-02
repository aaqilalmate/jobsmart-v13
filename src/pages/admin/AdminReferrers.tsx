import React, { useState, useEffect, useMemo } from 'react';
import {
  CheckCircle2,
  XCircle,
  UserPlus,
  Edit,
  Landmark,
  Briefcase,
  Coins,
  AlertCircle,
  Check,
  X,
  Building2,
  Phone,
  Link2,
  MousePointerClick,
  Users,
  TrendingUp,
  Calendar,
  Download,
  ExternalLink,
  Copy,
  Power,
  Settings,
  Eye,
  Filter
} from 'lucide-react';
import {
  AdminUser,
  AdRequest,
  Job,
  ReferralClick,
  ReferralLink,
  ReferralPolicySettings,
  ReferrerPayout
} from '../../types';
import { SRI_LANKA_BANKS } from '../../data/sriLankanData';
import { apiClient } from '../../lib/api';

interface AdminReferrersProps {
  currentUser: AdminUser;
  onSelectRequest?: (requestId: string) => void;
}

export const AdminReferrers: React.FC<AdminReferrersProps> = ({
  currentUser,
  onSelectRequest,
}) => {
  const [subTab, setSubTab] = useState<'approvals' | 'links' | 'referrers' | 'payouts'>('approvals');
  const [referrers, setReferrers] = useState<AdminUser[]>([]);
  const [links, setLinks] = useState<ReferralLink[]>([]);
  const [clicks, setClicks] = useState<ReferralClick[]>([]);
  const [referredRequests, setReferredRequests] = useState<AdRequest[]>([]);
  const [referredJobs, setReferredJobs] = useState<Job[]>([]);
  const [payouts, setPayouts] = useState<ReferrerPayout[]>([]);
  const [policy, setPolicy] = useState<ReferralPolicySettings>({
    id: 'referral_policy',
    earnings_enabled: false,
    commission_rate_lkr: 0,
    qualifying_event: 'job_approved',
    updated_at: new Date().toISOString(),
  });

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Filters
  const [dateFilter, setDateFilter] = useState<'day' | 'week' | 'month' | 'all' | 'custom'>('month');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [selectedReferrerId, setSelectedReferrerId] = useState<string>('all');
  const [selectedLinkId, setSelectedLinkId] = useState<string>('all');

  // Referrer Account Form (Accessible by both Admin and Super Admin)
  const [showReferrerForm, setShowReferrerForm] = useState(false);
  const [editingReferrerId, setEditingReferrerId] = useState<string | null>(null);
  const [referrerForm, setReferrerForm] = useState({
    full_name: '',
    username: '',
    email: '',
    password: '',
    phone: '',
    bank_name: SRI_LANKA_BANKS[0],
    bank_branch: '',
    bank_account_name: '',
    bank_account_no: '',
    is_active: true,
  });

  // Policy Form state
  const [policyForm, setPolicyForm] = useState<ReferralPolicySettings>({
    id: 'referral_policy',
    earnings_enabled: false,
    commission_rate_lkr: 0,
    qualifying_event: 'job_approved',
    updated_at: new Date().toISOString(),
  });
  const [savingPolicy, setSavingPolicy] = useState(false);

  // Rejection / Payout reference state
  const [rejectingJobId, setRejectingJobId] = useState<string | null>(null);
  const [rejectionNotes, setRejectionNotes] = useState('');
  const [processingPayoutId, setProcessingPayoutId] = useState<string | null>(null);
  const [paymentRefInput, setPaymentRefInput] = useState('');
  const [publishingRequestId, setPublishingRequestId] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiClient.getAdminReferralsAnalytics();
      setReferrers(res.referrers || []);
      setLinks(res.links || []);
      setClicks(res.clicks || []);
      setReferredRequests(res.referredRequests || []);
      setReferredJobs(res.referredJobs || []);
      setPayouts(res.payouts || []);
      if (res.policy) {
        setPolicy(res.policy);
        setPolicyForm(res.policy);
      }
    } catch (err: any) {
      console.error('Failed to load referrer management data:', err);
      setLoadError(err?.message || 'Failed to load referrer management data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  // Date range boundary calculation
  const dateRangeBounds = useMemo(() => {
    const now = new Date();
    let start: Date | null = null;
    let end: Date | null = null;

    if (dateFilter === 'day') {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    } else if (dateFilter === 'week') {
      start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      end = now;
    } else if (dateFilter === 'month') {
      start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      end = now;
    } else if (dateFilter === 'custom') {
      if (customStartDate) start = new Date(`${customStartDate}T00:00:00`);
      if (customEndDate) end = new Date(`${customEndDate}T23:59:59.999`);
    }
    return { start, end };
  }, [dateFilter, customStartDate, customEndDate]);

  const isWithinDateRange = (isoDate?: string) => {
    if (!isoDate) return true;
    if (dateFilter === 'all') return true;
    const d = new Date(isoDate);
    if (isNaN(d.getTime())) return true;
    if (dateRangeBounds.start && d < dateRangeBounds.start) return false;
    if (dateRangeBounds.end && d > dateRangeBounds.end) return false;
    return true;
  };

  // Filtered datasets
  const filteredLinks = useMemo(
    () =>
      links.filter((l) => {
        if (selectedReferrerId !== 'all' && l.referrer_id !== selectedReferrerId) return false;
        if (selectedLinkId !== 'all' && l.id !== selectedLinkId) return false;
        return true;
      }),
    [links, selectedReferrerId, selectedLinkId]
  );

  const filteredClicks = useMemo(
    () =>
      clicks.filter((c) => {
        if (selectedReferrerId !== 'all' && c.referrer_id !== selectedReferrerId) return false;
        if (selectedLinkId !== 'all' && c.referral_link_id !== selectedLinkId) return false;
        return isWithinDateRange(c.created_at);
      }),
    [clicks, selectedReferrerId, selectedLinkId, dateRangeBounds, dateFilter]
  );

  const filteredRequests = useMemo(
    () =>
      referredRequests.filter((r) => {
        if (selectedReferrerId !== 'all' && r.referrer_id !== selectedReferrerId) return false;
        if (selectedLinkId !== 'all' && r.referral_link_id !== selectedLinkId) return false;
        return isWithinDateRange(r.created_at);
      }),
    [referredRequests, selectedReferrerId, selectedLinkId, dateRangeBounds, dateFilter]
  );

  const filteredDirectJobs = useMemo(
    () =>
      referredJobs.filter((j) => {
        if (selectedReferrerId !== 'all' && j.referrer_id !== selectedReferrerId) return false;
        if (selectedLinkId !== 'all' && j.referral_link_id !== selectedLinkId) return false;
        return isWithinDateRange(j.created_at);
      }),
    [referredJobs, selectedReferrerId, selectedLinkId, dateRangeBounds, dateFilter]
  );

  // Aggregate Analytics
  const analyticsSummary = useMemo(() => {
    const totalClicks = filteredClicks.length;
    const uniqueVisitors = new Set(
      filteredClicks.map((c) => `${c.referral_link_id}_${c.visitor_hash || c.id}`)
    ).size;
    const totalSubmissions = filteredRequests.length;
    const approvedSubmissions = filteredRequests.filter(
      (r) => r.referral_status === 'approved' || r.status === 'completed' || r.status === 'approved'
    ).length;
    const pendingSubmissions = filteredRequests.filter(
      (r) =>
        r.referral_status !== 'approved' &&
        r.referral_status !== 'rejected' &&
        r.status !== 'completed' &&
        r.status !== 'rejected'
    ).length;
    const conversionRate =
      totalClicks > 0 ? Number(((totalSubmissions / totalClicks) * 100).toFixed(1)) : 0;

    return {
      totalClicks,
      uniqueVisitors,
      totalSubmissions,
      approvedSubmissions,
      pendingSubmissions,
      conversionRate,
    };
  }, [filteredClicks, filteredRequests]);

  // Per-link analytics
  const perLinkStats = useMemo(() => {
    const map: Record<
      string,
      { clicks: number; uniqueClicks: number; submissions: number; approved: number; conversionRate: number }
    > = {};

    for (const link of links) {
      const linkClicks = filteredClicks.filter((c) => c.referral_link_id === link.id);
      const uniqueSet = new Set(linkClicks.map((c) => c.visitor_hash || c.id));
      const linkReqs = filteredRequests.filter(
        (r) => r.referral_link_id === link.id || r.referral_code === link.code
      );
      const approvedCount = linkReqs.filter(
        (r) => r.referral_status === 'approved' || r.status === 'completed' || r.status === 'approved'
      ).length;
      const clicksCount = linkClicks.length;
      const subsCount = linkReqs.length;

      map[link.id] = {
        clicks: clicksCount,
        uniqueClicks: uniqueSet.size,
        submissions: subsCount,
        approved: approvedCount,
        conversionRate: clicksCount > 0 ? Number(((subsCount / clicksCount) * 100).toFixed(1)) : 0,
      };
    }
    return map;
  }, [links, filteredClicks, filteredRequests]);

  const getShareableLinkUrl = (code: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://jobsmart.lk';
    return `${origin}/post-job?ref=${encodeURIComponent(code)}`;
  };

  const handleCopyLink = (code: string) => {
    const url = getShareableLinkUrl(code);
    navigator.clipboard.writeText(url);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const handleToggleLinkStatus = async (link: ReferralLink) => {
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.toggleReferralLinkStatus(link.id, null, !link.is_active, true);
      if (!res.success) throw new Error(res.error || 'Failed to update referral link');
      setSuccessMsg(
        `Referral link ?ref=${link.code} is now ${!link.is_active ? 'Active' : 'Paused'}.`
      );
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handlePublishEmployerSubmission = async (requestId: string) => {
    setError(null);
    setSuccessMsg(null);
    setPublishingRequestId(requestId);
    try {
      const res = await apiClient.convertRequestToJob(requestId);
      if (!res.success) throw new Error(res.error || 'Failed to approve & publish submission');
      setSuccessMsg(
        policy.earnings_enabled && policy.commission_rate_lkr > 0
          ? `Employer submission approved & published live! Referrer credited with Rs. ${policy.commission_rate_lkr} LKR.`
          : 'Employer submission approved & published live! Attribution marked as approved.'
      );
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setPublishingRequestId(null);
    }
  };

  const handleRejectEmployerSubmission = async (requestId: string) => {
    setError(null);
    setSuccessMsg(null);
    try {
      await apiClient.updateAdminRequest(requestId, {
        status: 'rejected',
        internal_notes: 'Rejected during Admin Referral review.',
      });
      setSuccessMsg('Referred employer submission marked as rejected.');
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleApproveJob = async (jobId: string) => {
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.approveReferrerJob(jobId);
      if (!res.success) throw new Error(res.error || 'Failed to approve job');
      setSuccessMsg(
        policy.earnings_enabled && policy.commission_rate_lkr > 0
          ? `Job approved & published! Referrer credited with +${policy.commission_rate_lkr} LKR.`
          : 'Job approved & published live on Jobsmart.lk!'
      );
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRejectJob = async (jobId: string) => {
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.rejectReferrerJob(
        jobId,
        rejectionNotes.trim() || 'Did not meet verification criteria.'
      );
      if (!res.success) throw new Error(res.error || 'Failed to reject job');
      setRejectingJobId(null);
      setRejectionNotes('');
      setSuccessMsg('Referred job marked as rejected.');
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleResolveJobDuplicate = async (
    jobId: string,
    resolution: 'confirm_duplicate' | 'mark_not_duplicate' | 'mark_not_duplicate_and_publish'
  ) => {
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.resolveJobDuplicateReview(jobId, resolution);
      if (!res.success) throw new Error(res.error || 'Failed to resolve duplicate job');
      setSuccessMsg(
        resolution === 'confirm_duplicate'
          ? 'Confirmed Duplicate: Cancelled new submission and kept original job & 1st referrer unchanged.'
          : resolution === 'mark_not_duplicate_and_publish'
          ? 'Marked Not a Duplicate & published live! Assigned to submitting referrer.'
          : 'Marked Not a Duplicate: Cleared flag and kept submission in workflow for submitting referrer.'
      );
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleResolveRequestDuplicate = async (
    requestId: string,
    resolution: 'confirm_duplicate' | 'mark_not_duplicate'
  ) => {
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.resolveAdRequestDuplicateReview(requestId, resolution);
      if (!res.success) throw new Error(res.error || 'Failed to resolve duplicate submission');
      setSuccessMsg(
        resolution === 'confirm_duplicate'
          ? 'Confirmed Duplicate: Cancelled new submission and kept original job & 1st referrer unchanged.'
          : 'Marked Not a Duplicate: Cleared duplicate flag and continued normal workflow.'
      );
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.saveReferralPolicy(policyForm, currentUser.email);
      if (!res.success || !res.policy) throw new Error(res.error || 'Failed to save commission policy');
      setPolicy(res.policy);
      setSuccessMsg(
        res.policy.earnings_enabled
          ? `Commission policy enabled at Rs. ${res.policy.commission_rate_lkr.toLocaleString()} LKR per approved job.`
          : 'Commission earnings set to disabled (tracking clicks & conversions only).'
      );
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleExportCSV = () => {
    const headers = [
      'Campaign Name',
      'Referral Code',
      'Referral URL',
      'Referrer Name',
      'Referrer Email',
      'Link Status',
      'Date-Filtered Clicks',
      'Date-Filtered Unique Clicks',
      'Date-Filtered Submissions',
      'Approved Submissions',
      'Conversion Rate (%)',
      'Created At',
    ];

    const rows = filteredLinks.map((link) => {
      const st = perLinkStats[link.id] || {
        clicks: 0,
        uniqueClicks: 0,
        submissions: 0,
        approved: 0,
        conversionRate: 0,
      };
      return [
        `"${(link.campaign_name || '').replace(/"/g, '""')}"`,
        link.code,
        getShareableLinkUrl(link.code),
        `"${(link.referrer_name || '').replace(/"/g, '""')}"`,
        link.referrer_email || '',
        link.is_active ? 'Active' : 'Paused',
        st.clicks,
        st.uniqueClicks,
        st.submissions,
        st.approved,
        `${st.conversionRate}%`,
        link.created_at,
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jobsmart-referrals-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenCreateReferrer = () => {
    setEditingReferrerId(null);
    setReferrerForm({
      full_name: '',
      username: '',
      email: '',
      password: '',
      phone: '',
      bank_name: SRI_LANKA_BANKS[0],
      bank_branch: '',
      bank_account_name: '',
      bank_account_no: '',
      is_active: true,
    });
    setError(null);
    setSuccessMsg(null);
    setShowReferrerForm(true);
  };

  const handleOpenEditReferrer = (refUser: AdminUser) => {
    setEditingReferrerId(refUser.id);
    setReferrerForm({
      full_name: refUser.full_name || '',
      username: refUser.username || '',
      email: refUser.email || '',
      password: '',
      phone: refUser.phone || '',
      bank_name: refUser.bank_name || SRI_LANKA_BANKS[0],
      bank_branch: refUser.bank_branch || '',
      bank_account_name: refUser.bank_account_name || '',
      bank_account_no: refUser.bank_account_no || '',
      is_active: Boolean(refUser.is_active),
    });
    setError(null);
    setSuccessMsg(null);
    setShowReferrerForm(true);
  };

  const handleSaveReferrer = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.saveUserAccount(currentUser.role, editingReferrerId, {
        ...referrerForm,
        role: 'referrer',
      });
      if (!res.success) throw new Error(res.error || 'Failed to save referrer account');
      setShowReferrerForm(false);
      setEditingReferrerId(null);
      setSuccessMsg(
        editingReferrerId
          ? `Updated referrer account "${referrerForm.full_name}".`
          : `Created new referrer account "${referrerForm.full_name}". They can now sign in at /referrer.`
      );
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleMarkPayoutPaid = async (payoutId: string) => {
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.processReferrerPayout(
        payoutId,
        'paid',
        paymentRefInput.trim() || `SLIPS-${Date.now().toString().slice(-6)}`
      );
      if (!res.success) throw new Error(res.error || 'Failed to process payout');
      setProcessingPayoutId(null);
      setPaymentRefInput('');
      setSuccessMsg('Referrer payout marked as PAID and recorded in CRM history.');
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRejectPayout = async (payoutId: string) => {
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.processReferrerPayout(payoutId, 'rejected', 'Rejected by Admin');
      if (!res.success) throw new Error(res.error || 'Failed to reject payout');
      setProcessingPayoutId(null);
      setSuccessMsg('Payout request rejected.');
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const pendingEmployerRequestsCount = referredRequests.filter(
    (r) =>
      r.referral_status !== 'approved' &&
      r.referral_status !== 'rejected' &&
      r.status !== 'completed' &&
      r.status !== 'rejected'
  ).length;
  const pendingDirectJobsCount = referredJobs.filter((j) => j.status === 'pending_approval').length;
  const totalPendingApprovals = pendingEmployerRequestsCount + pendingDirectJobsCount;
  const pendingPayoutsCount = payouts.filter((p) => p.status === 'pending').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Admin Referrals CRM, Link Analytics & Job Approvals
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Monitor Referrer links, filter click & submission analytics by date, review attributed employer jobs, and configure commission rules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs px-3.5 py-2.5 rounded-xl shadow-2xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV Report</span>
          </button>

          <button
            onClick={() => {
              setSubTab('referrers');
              handleOpenCreateReferrer();
            }}
            className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-4 py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add New Referrer Account</span>
          </button>
        </div>
      </div>

      {/* Global Analytics Filters (Date Range + Referrer + Campaign Link) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Calendar className="w-4 h-4 text-blue-600" />
            <span>Analytics Date Filter:</span>
            <div className="flex flex-wrap items-center gap-1.5 ml-1">
              {[
                { id: 'day', label: 'Today' },
                { id: 'week', label: 'Last 7 Days' },
                { id: 'month', label: 'Last 30 Days' },
                { id: 'all', label: 'All Time' },
                { id: 'custom', label: 'Custom Range' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDateFilter(opt.id as any)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    dateFilter === opt.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={selectedReferrerId}
                onChange={(e) => {
                  setSelectedReferrerId(e.target.value);
                  setSelectedLinkId('all');
                }}
                className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700"
              >
                <option value="all">All Referrers ({referrers.length})</option>
                {referrers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.full_name} (@{r.username})
                  </option>
                ))}
              </select>
            </div>

            <select
              value={selectedLinkId}
              onChange={(e) => setSelectedLinkId(e.target.value)}
              className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-700"
            >
              <option value="all">All Referral Links ({filteredLinks.length})</option>
              {filteredLinks.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.campaign_name} (?ref={l.code})
                </option>
              ))}
            </select>
          </div>
        </div>

        {dateFilter === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-600">From:</span>
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="text-xs p-1.5 border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-600">To:</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="text-xs p-1.5 border border-slate-200 rounded-lg"
              />
            </div>
          </div>
        )}
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Active Links</span>
            <Link2 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-xl font-extrabold text-slate-900">
            {filteredLinks.filter((l) => l.is_active).length}{' '}
            <span className="text-xs font-normal text-slate-400">/ {filteredLinks.length}</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Total Clicks</span>
            <MousePointerClick className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-xl font-extrabold text-slate-900">
            {analyticsSummary.totalClicks.toLocaleString()}
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Unique Clicks</span>
            <Users className="w-4 h-4 text-cyan-600" />
          </div>
          <div className="text-xl font-extrabold text-slate-900">
            {analyticsSummary.uniqueVisitors.toLocaleString()}
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Job Submissions</span>
            <Briefcase className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-extrabold text-slate-900">
            {analyticsSummary.totalSubmissions.toLocaleString()}
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Conversion Rate</span>
            <TrendingUp className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-extrabold text-slate-900">
            {analyticsSummary.conversionRate}%
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Commission Rule</span>
            <Coins className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xs font-extrabold text-slate-900">
            {policy.earnings_enabled && policy.commission_rate_lkr > 0
              ? `Rs. ${policy.commission_rate_lkr.toLocaleString()} / Job`
              : 'Disabled (Not Set)'}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {analyticsSummary.approvedSubmissions} Approved
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setSubTab('approvals')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-2 cursor-pointer ${
            subTab === 'approvals'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Briefcase className="w-3.5 h-3.5" />
          <span>Attributed Submissions & Approvals</span>
          {totalPendingApprovals > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] rounded bg-amber-500 text-slate-950 font-extrabold">
              {totalPendingApprovals} Pending
            </span>
          )}
        </button>

        <button
          onClick={() => setSubTab('links')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-2 cursor-pointer ${
            subTab === 'links'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Link2 className="w-3.5 h-3.5" />
          <span>Referral Links & Analytics ({filteredLinks.length})</span>
        </button>

        <button
          onClick={() => setSubTab('referrers')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-2 cursor-pointer ${
            subTab === 'referrers'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Referrer Accounts ({referrers.length})</span>
        </button>

        <button
          onClick={() => setSubTab('payouts')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-2 cursor-pointer ${
            subTab === 'payouts'
              ? 'bg-slate-900 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Commission Policy & Bank Payouts</span>
          {pendingPayoutsCount > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] rounded bg-emerald-500 text-slate-950 font-extrabold">
              {pendingPayoutsCount} Due
            </span>
          )}
        </button>
      </div>

      {loadError && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadAll}
            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* TAB 1: ATTRIBUTED SUBMISSIONS & APPROVALS */}
      {subTab === 'approvals' && (
        <div className="space-y-6">
          {/* Employer Submissions via Referral Links (ad_requests) */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Employer Job Submissions via Referral Links ({filteredRequests.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Jobs submitted by employers who opened a Referrer's unique link (<code>/post-job?ref=CODE</code>). Click <strong>Review Details</strong> to inspect the full submission or poster, or approve & publish directly.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Ref # & Date</th>
                    <th className="py-3 px-4">Employer & Job Title</th>
                    <th className="py-3 px-4">Attributed Referrer & Link</th>
                    <th className="py-3 px-4">Plan & Poster</th>
                    <th className="py-3 px-4">Attribution Status</th>
                    <th className="py-3 px-4 text-right">Review & Approval Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        Loading attributed employer submissions...
                      </td>
                    </tr>
                  ) : filteredRequests.length > 0 ? (
                    filteredRequests.map((req) => {
                      const isApproved =
                        req.referral_status === 'approved' ||
                        req.status === 'completed' ||
                        req.status === 'approved';
                      const isRejected =
                        req.referral_status === 'rejected' || req.status === 'rejected';

                      return (
                        <tr key={req.id} className="hover:bg-slate-50/80">
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-mono font-bold text-blue-700">
                              {req.reference_no}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {new Date(req.created_at).toLocaleDateString('en-GB', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900">
                              {req.job_title || 'Employer Job Submission'}
                            </div>
                            <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                              <Building2 className="w-3 h-3" />
                              <span>{req.employer_name || req.contact_person}</span>
                              {req.phone && (
                                <>
                                  <span>·</span>
                                  <span>{req.phone}</span>
                                </>
                              )}
                            </div>
                            {req.is_flagged_duplicate && req.duplicate_review_status !== 'cleared' && (
                              <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-300 space-y-1.5 text-[11px]">
                                <div className="flex items-center gap-1.5 font-extrabold text-amber-950">
                                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                  <span>
                                    {req.duplicate_review_status === 'confirmed_duplicate'
                                      ? 'Confirmed Duplicate (Cancelled)'
                                      : `Likely Duplicate (${req.duplicate_match_score || 85}% Match)`}
                                  </span>
                                </div>
                                {req.duplicate_matched_snapshot && (
                                  <div className="text-[10px] text-amber-900 bg-white/80 p-2 rounded-lg border border-amber-200 space-y-0.5">
                                    <div>
                                      <strong>Matches 1st Job:</strong> {req.duplicate_matched_snapshot.title} · {req.duplicate_matched_snapshot.company_name} ({req.duplicate_matched_snapshot.status})
                                    </div>
                                    <div>
                                      <strong>1st Referrer:</strong> {req.duplicate_matched_snapshot.referrer_name || 'Direct/Admin'} · <strong>1st Contact:</strong> {req.duplicate_matched_snapshot.whatsapp_number || req.duplicate_matched_snapshot.contact_email || 'N/A'}
                                    </div>
                                    {Array.isArray(req.duplicate_match_reasons) && req.duplicate_match_reasons.length > 0 && (
                                      <div className="text-amber-700 font-semibold">
                                        Signals: {req.duplicate_match_reasons.join(' · ')}
                                      </div>
                                    )}
                                  </div>
                                )}
                                {req.duplicate_review_status !== 'confirmed_duplicate' && (
                                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                    <button
                                      type="button"
                                      onClick={() => handleResolveRequestDuplicate(req.id, 'confirm_duplicate')}
                                      className="px-2 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      Confirm Duplicate (Cancel New & Keep 1st)
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleResolveRequestDuplicate(req.id, 'mark_not_duplicate')}
                                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      Not a Duplicate (Continue Workflow)
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900">
                              {req.referrer_name || 'Referrer'}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="font-mono text-[10px] bg-blue-50 text-blue-700 border border-blue-200 px-1.5 py-0.5 rounded font-bold">
                                ?ref={req.referral_code}
                              </span>
                              {req.referral_campaign_name && (
                                <span className="text-[11px] text-slate-500 truncate max-w-[140px]">
                                  {req.referral_campaign_name}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-800">
                              {req.package_name || 'Standard Listing'}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {(req.package_price_lkr || 0) > 0
                                ? `Rs. ${(req.package_price_lkr || 0).toLocaleString()}`
                                : 'Free Listing'}{' '}
                              ·{' '}
                              {req.poster_url ? (
                                <span className="text-emerald-700 font-semibold">Poster Attached</span>
                              ) : (
                                <span>Standard Format</span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {(() => {
                              const isCancelledReq =
                                req.status === 'cancelled' ||
                                req.duplicate_review_status === 'confirmed_duplicate';
                              return (
                                <span
                                  className={`text-[10px] font-bold px-2.5 py-1 rounded uppercase ${
                                    isCancelledReq
                                      ? 'bg-slate-200 text-slate-700'
                                      : isApproved
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : isRejected
                                      ? 'bg-red-100 text-red-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {isCancelledReq
                                    ? 'Cancelled'
                                    : isApproved
                                    ? 'Paid / Published'
                                    : isRejected
                                    ? 'Rejected'
                                    : 'Pending'}
                                </span>
                              );
                            })()}
                            <div className="text-[10px] font-mono font-bold mt-1">
                              {req.ad_type === 'paid' && req.ad_payment_status === 'paid' && req.commission_status === 'credited' ? (
                                <span className="text-emerald-700">Paid · +Rs. {req.commission_amount_lkr || 500} Credited</span>
                              ) : req.commission_status === 'reversed' ? (
                                <span className="text-red-700">Rejected / Reversed</span>
                              ) : (
                                <span className="text-amber-700">Pending / Free Ad (Rs. 0)</span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {onSelectRequest && (
                                <button
                                  type="button"
                                  onClick={() => onSelectRequest(req.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Review Details</span>
                                </button>
                              )}

                              {!isApproved && (
                                <button
                                  type="button"
                                  disabled={publishingRequestId === req.id}
                                  onClick={() => handlePublishEmployerSubmission(req.id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-bold rounded-lg shadow-2xs transition-colors cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>
                                    {publishingRequestId === req.id ? 'Publishing...' : 'Approve (Free Ad)'}
                                  </span>
                                </button>
                              )}

                              {isApproved && req.commission_status !== 'credited' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await apiClient.updateVacancyPaidAdAndCommission({
                                      entityType: 'ad_request',
                                      entityId: req.id,
                                      adType: 'paid',
                                      adPaymentStatus: 'paid',
                                      action: 'confirm_paid_and_credit_500',
                                      reason: `Confirmed Paid Ad for ${req.job_title}`,
                                      adminUsername: currentUser.username,
                                    });
                                    if (res.success) {
                                      setSuccessMsg(`Confirmed Paid Ad & credited Rs. 500 to ${req.referrer_name || 'Referrer'}!`);
                                      await loadAll();
                                    } else {
                                      setError(res.error || 'Failed to credit commission');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded-lg cursor-pointer"
                                >
                                  <Coins className="w-3.5 h-3.5" />
                                  <span>Mark Paid Ad (+Rs. 500)</span>
                                </button>
                              )}

                              {!isRejected && !isApproved && (
                                <button
                                  type="button"
                                  onClick={() => handleRejectEmployerSubmission(req.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Reject</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        No employer job submissions found via referral links for the selected filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Direct Vacancies Submitted by Referrers */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Direct Vacancies Submitted Inside Referrer Portal ({filteredDirectJobs.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Vacancies entered directly by Referrers for Admin verification and publication.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Vacancy & Company</th>
                    <th className="py-3 px-4">Category & District</th>
                    <th className="py-3 px-4">Referred By</th>
                    <th className="py-3 px-4">Commission Status</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Approval Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        Loading referred vacancies...
                      </td>
                    </tr>
                  ) : filteredDirectJobs.length > 0 ? (
                    filteredDirectJobs.map((job) => (
                      <tr key={job.id} className="hover:bg-slate-50/80">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{job.title}</div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                            <Building2 className="w-3 h-3" />
                            <span>{job.company_name}</span>
                            <span>·</span>
                            <span>{job.salary_label || 'Negotiable'}</span>
                          </div>
                          {job.is_flagged_duplicate && job.duplicate_review_status !== 'cleared' && (
                            <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-300 space-y-1.5 text-[11px]">
                              <div className="flex items-center gap-1.5 font-extrabold text-amber-950">
                                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                <span>
                                  {job.duplicate_review_status === 'confirmed_duplicate'
                                    ? 'Confirmed Duplicate (Cancelled)'
                                    : `Likely Duplicate (${job.duplicate_match_score || 85}% Match)`}
                                </span>
                              </div>
                              {job.duplicate_matched_snapshot && (
                                <div className="text-[10px] text-amber-900 bg-white/80 p-2 rounded-lg border border-amber-200 space-y-0.5">
                                  <div>
                                    <strong>Matches 1st Job:</strong> {job.duplicate_matched_snapshot.title} · {job.duplicate_matched_snapshot.company_name} ({job.duplicate_matched_snapshot.status})
                                  </div>
                                  <div>
                                    <strong>1st Referrer:</strong> {job.duplicate_matched_snapshot.referrer_name || 'Direct/Admin (Unchanged)'} · <strong>1st Contact:</strong> {job.duplicate_matched_snapshot.whatsapp_number || job.duplicate_matched_snapshot.contact_email || 'N/A'} (New Contact: {job.whatsapp_number || job.contact_email || 'N/A'})
                                  </div>
                                  {Array.isArray(job.duplicate_match_reasons) && job.duplicate_match_reasons.length > 0 && (
                                    <div className="text-amber-700 font-semibold">
                                      Signals: {job.duplicate_match_reasons.join(' · ')}
                                    </div>
                                  )}
                                </div>
                              )}
                              {job.duplicate_review_status !== 'confirmed_duplicate' && (
                                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => handleResolveJobDuplicate(job.id, 'confirm_duplicate')}
                                    className="px-2 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    Confirm Duplicate (Cancel New & Keep 1st)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleResolveJobDuplicate(job.id, 'mark_not_duplicate')}
                                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    Not a Duplicate (Clear Flag)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleResolveJobDuplicate(job.id, 'mark_not_duplicate_and_publish')}
                                    className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    Not a Duplicate & Approve
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-800">{job.category_name}</div>
                          <div className="text-[11px] text-slate-400">{job.location_name}</div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-900">
                            {job.referrer_name || 'Partner Referrer'}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            ID: {job.referrer_id || 'N/A'}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-mono font-bold">
                          {job.ad_type === 'paid' && job.ad_payment_status === 'paid' && job.commission_status === 'credited' ? (
                            <span className="text-emerald-700">Paid · +Rs. {job.commission_amount_lkr || 500} Credited</span>
                          ) : job.commission_status === 'reversed' ? (
                            <span className="text-red-700">Rejected / Reversed</span>
                          ) : (
                            <span className="text-amber-700">Pending / Free Ad (Rs. 0)</span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {(() => {
                            const isCancelledJob =
                              job.status === 'cancelled' ||
                              job.duplicate_review_status === 'confirmed_duplicate';
                            return (
                              <span
                                className={`text-[10px] font-bold px-2.5 py-1 rounded uppercase ${
                                  isCancelledJob
                                    ? 'bg-slate-200 text-slate-700'
                                    : job.status === 'published'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : job.status === 'pending_approval' || job.status === 'pending'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {isCancelledJob
                                  ? 'Cancelled'
                                  : job.status === 'pending_approval' || job.status === 'pending'
                                  ? 'Pending'
                                  : job.status === 'published'
                                  ? 'Approved & Published'
                                  : job.status === 'rejected'
                                  ? 'Rejected'
                                  : job.status}
                              </span>
                            );
                          })()}
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {rejectingJobId === job.id ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <input
                                type="text"
                                placeholder="Reason for rejection..."
                                value={rejectionNotes}
                                onChange={(e) => setRejectionNotes(e.target.value)}
                                className="text-xs px-2.5 py-1 border border-slate-300 rounded-lg w-44"
                              />
                              <button
                                onClick={() => handleRejectJob(job.id)}
                                className="px-2.5 py-1 bg-red-600 text-white text-[11px] font-bold rounded-lg cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                onClick={() => setRejectingJobId(null)}
                                className="p-1 text-slate-400 hover:text-slate-600"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              {job.status !== 'published' && (
                                <button
                                  onClick={() => handleApproveJob(job.id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-lg shadow-2xs transition-colors cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Approve (Free Ad)</span>
                                </button>
                              )}
                              {job.status === 'published' && job.commission_status !== 'credited' && (
                                <button
                                  onClick={async () => {
                                    const res = await apiClient.updateVacancyPaidAdAndCommission({
                                      entityType: 'job',
                                      entityId: job.id,
                                      adType: 'paid',
                                      adPaymentStatus: 'paid',
                                      action: 'confirm_paid_and_credit_500',
                                      reason: `Confirmed Paid Ad for ${job.title}`,
                                      adminUsername: currentUser.username,
                                    });
                                    if (res.success) {
                                      setSuccessMsg(`Confirmed Paid Ad & credited Rs. 500 to ${job.referred_by_name || job.referrer_name || 'Referrer'}!`);
                                      await loadAll();
                                    } else {
                                      setError(res.error || 'Failed to credit commission');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded-lg cursor-pointer"
                                >
                                  <Coins className="w-3.5 h-3.5" />
                                  <span>Mark Paid Ad (+Rs. 500)</span>
                                </button>
                              )}
                              {job.status !== 'rejected' && (
                                <button
                                  onClick={() => setRejectingJobId(job.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Reject</span>
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        No direct referrer-submitted jobs found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REFERRAL LINKS & CLICK ANALYTICS */}
      {subTab === 'links' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                All Referrer Links & Date-Filtered Performance ({filteredLinks.length})
              </h2>
              <p className="text-xs text-slate-500">
                Inspect every Referrer's unique employer submission link, campaign name, click volume, unique visitors, and conversion rate.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Campaign & Referral Link</th>
                  <th className="py-3 px-4">Referrer Owner</th>
                  <th className="py-3 px-4">Created Date</th>
                  <th className="py-3 px-4">Total Clicks</th>
                  <th className="py-3 px-4">Unique Clicks</th>
                  <th className="py-3 px-4">Submissions</th>
                  <th className="py-3 px-4">Conv. Rate</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredLinks.length > 0 ? (
                  filteredLinks.map((link) => {
                    const st = perLinkStats[link.id] || {
                      clicks: 0,
                      uniqueClicks: 0,
                      submissions: 0,
                      approved: 0,
                      conversionRate: 0,
                    };
                    return (
                      <tr key={link.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{link.campaign_name}</div>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="font-mono text-[11px] bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded font-bold">
                              ?ref={link.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyLink(link.code)}
                              className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900 font-semibold cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>{copiedCode === link.code ? 'Copied!' : 'Copy URL'}</span>
                            </button>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{link.referrer_name}</div>
                          <div className="text-[11px] text-slate-400">{link.referrer_email}</div>
                        </td>

                        <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                          {new Date(link.created_at).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>

                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                          {st.clicks.toLocaleString()}
                        </td>

                        <td className="py-3.5 px-4 font-mono font-bold text-cyan-700">
                          {st.uniqueClicks.toLocaleString()}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="font-mono font-bold text-emerald-700">
                            {st.submissions.toLocaleString()}
                          </div>
                          {st.approved > 0 && (
                            <div className="text-[10px] text-slate-400">
                              {st.approved} Approved
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-4 font-mono font-bold text-amber-700">
                          {st.conversionRate}%
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                              link.is_active
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {link.is_active ? 'Active' : 'Paused'}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleToggleLinkStatus(link)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] cursor-pointer"
                          >
                            <Power className="w-3.5 h-3.5" />
                            <span>{link.is_active ? 'Pause Link' : 'Activate'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-400">
                      No referral links created yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: REFERRER ACCOUNTS */}
      {subTab === 'referrers' && (
        <div className="space-y-6">
          {showReferrerForm && (
            <form
              onSubmit={handleSaveReferrer}
              className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {editingReferrerId
                      ? 'Edit Referrer Account & Bank Details'
                      : 'Create New Referrer Account'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Both Super Admins and Admins can create and edit Referrer accounts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowReferrerForm(false)}
                  className="p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={referrerForm.full_name}
                    onChange={(e) => setReferrerForm({ ...referrerForm, full_name: e.target.value })}
                    placeholder="e.g. Kasun Perera"
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Username *
                  </label>
                  <input
                    type="text"
                    required
                    value={referrerForm.username}
                    onChange={(e) => setReferrerForm({ ...referrerForm, username: e.target.value })}
                    placeholder="e.g. kasun_ref"
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={referrerForm.email}
                    onChange={(e) => setReferrerForm({ ...referrerForm, email: e.target.value })}
                    placeholder="referrer@jobsmart.lk"
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    {editingReferrerId ? 'Type anything here to email a password reset link' : 'Initial Password *'}
                  </label>
                  <input
                    type="text"
                    required={!editingReferrerId}
                    value={referrerForm.password}
                    onChange={(e) => setReferrerForm({ ...referrerForm, password: e.target.value })}
                    placeholder="At least 8 characters"
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Phone / WhatsApp Number
                  </label>
                  <input
                    type="text"
                    value={referrerForm.phone}
                    onChange={(e) => setReferrerForm({ ...referrerForm, phone: e.target.value })}
                    placeholder="077 123 4567"
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Account Status
                  </label>
                  <select
                    value={referrerForm.is_active ? 'active' : 'inactive'}
                    onChange={(e) =>
                      setReferrerForm({ ...referrerForm, is_active: e.target.value === 'active' })
                    }
                    className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                  >
                    <option value="active">Active (Can Sign In)</option>
                    <option value="inactive">Deactivated</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                  Bank Account Details (For Commission Payouts)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Bank Name
                    </label>
                    <select
                      value={referrerForm.bank_name}
                      onChange={(e) => setReferrerForm({ ...referrerForm, bank_name: e.target.value })}
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                    >
                      {SRI_LANKA_BANKS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Branch Name
                    </label>
                    <input
                      type="text"
                      value={referrerForm.bank_branch}
                      onChange={(e) => setReferrerForm({ ...referrerForm, bank_branch: e.target.value })}
                      placeholder="e.g. Colombo City Branch"
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Account Holder Name
                    </label>
                    <input
                      type="text"
                      value={referrerForm.bank_account_name}
                      onChange={(e) =>
                        setReferrerForm({ ...referrerForm, bank_account_name: e.target.value })
                      }
                      placeholder="Full name as on passbook"
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Account Number
                    </label>
                    <input
                      type="text"
                      value={referrerForm.bank_account_no}
                      onChange={(e) =>
                        setReferrerForm({ ...referrerForm, bank_account_no: e.target.value })
                      }
                      placeholder="e.g. 8001234567"
                      className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReferrerForm(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-5 py-2.5 rounded-lg cursor-pointer"
                >
                  {editingReferrerId ? 'Save Referrer Changes' : 'Create Referrer Account'}
                </button>
              </div>
            </form>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Referrer Name</th>
                    <th className="py-3 px-4">Login Credentials</th>
                    <th className="py-3 px-4">Links & Clicks</th>
                    <th className="py-3 px-4">Submissions & Approvals</th>
                    <th className="py-3 px-4">Bank Details</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {referrers.length > 0 ? (
                    referrers.map((r) => {
                      const refLinksCount = links.filter((l) => l.referrer_id === r.id).length;
                      const refClicksCount = filteredClicks.filter(
                        (c) => c.referrer_id === r.id
                      ).length;
                      const refReqs = filteredRequests.filter((req) => req.referrer_id === r.id);
                      const approvedReqs = refReqs.filter(
                        (req) =>
                          req.referral_status === 'approved' ||
                          req.status === 'completed' ||
                          req.status === 'approved'
                      ).length;
                      const approvedDirect = filteredDirectJobs.filter(
                        (j) => j.referrer_id === r.id && j.status === 'published'
                      ).length;
                      const totalApproved = approvedReqs + approvedDirect;

                      return (
                        <tr key={r.id} className="hover:bg-slate-50">
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900">{r.full_name}</div>
                            {r.phone && (
                              <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                                <Phone className="w-3 h-3" />
                                <span>{r.phone}</span>
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="font-mono font-semibold text-slate-800">
                              @{r.username}
                            </div>
                            <div className="text-[11px] text-slate-400">{r.email}</div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900">{refLinksCount} Links</div>
                            <div className="text-[11px] text-slate-500">
                              {refClicksCount.toLocaleString()} Clicks
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="font-bold text-emerald-700">
                              {refReqs.length} Employer Submissions
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {totalApproved} Approved Jobs
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            {r.bank_account_no ? (
                              <div>
                                <div className="font-semibold text-slate-800">{r.bank_name}</div>
                                <div className="text-[11px] font-mono text-slate-500">
                                  Acc: {r.bank_account_no} ({r.bank_branch})
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400 italic">Not added yet</span>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                r.is_active
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {r.is_active ? 'Active' : 'Inactive'}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <button
                              onClick={() => handleOpenEditReferrer(r)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-blue-600 hover:bg-blue-50 font-semibold text-[11px] cursor-pointer"
                            >
                              <Edit className="w-3.5 h-3.5" />
                              <span>Edit Account</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400">
                        No referrer accounts registered yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: COMMISSION POLICY & BANK PAYOUT REQUESTS */}
      {subTab === 'payouts' && (
        <div className="space-y-6">
          {/* Configurable Commission Policy Card */}
          <form
            onSubmit={handleSavePolicy}
            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Referral Commission & Earnings Policy Configuration
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Leave earnings disabled if no commission rate has been defined yet, or enable and set the LKR amount credited when an Admin approves & publishes a referred job.
                </p>
              </div>
              <span
                className={`text-[10px] font-bold px-2.5 py-1 rounded uppercase self-start sm:self-center ${
                  policy.earnings_enabled
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {policy.earnings_enabled
                  ? `Active: Rs. ${policy.commission_rate_lkr} LKR / Approved Job`
                  : 'Earnings Disabled (Tracking Only)'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Earnings Program Status
                </label>
                <select
                  value={policyForm.earnings_enabled ? 'enabled' : 'disabled'}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      earnings_enabled: e.target.value === 'enabled',
                    })
                  }
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold"
                >
                  <option value="disabled">Disabled (Do not show unearned payouts)</option>
                  <option value="enabled">Enabled (Credit commission on Admin approval)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Commission Rate per Approved Job (LKR)
                </label>
                <input
                  type="number"
                  min={0}
                  step={50}
                  disabled={!policyForm.earnings_enabled}
                  value={policyForm.commission_rate_lkr}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      commission_rate_lkr: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  placeholder="0"
                  className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono disabled:opacity-50"
                />
              </div>

              <div>
                <button
                  type="submit"
                  disabled={savingPolicy}
                  className="w-full bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs py-2.5 px-4 rounded-xl cursor-pointer transition-colors"
                >
                  {savingPolicy ? 'Saving Policy...' : 'Save Commission Policy'}
                </button>
              </div>
            </div>
          </form>

          {/* Bank Payout Requests Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100">
              <h2 className="text-sm font-bold text-slate-900">
                Referrer Bank Payout Requests
              </h2>
              <p className="text-xs text-slate-500">
                Transfer approved referral commissions to the referrer's designated Sri Lankan bank account and record the transfer reference below.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Referrer</th>
                    <th className="py-3 px-4">Amount & Referrals</th>
                    <th className="py-3 px-4">Bank Account Details</th>
                    <th className="py-3 px-4">Requested Date</th>
                    <th className="py-3 px-4">Status / Ref</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payouts.length > 0 ? (
                    payouts.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-4 font-bold text-slate-900">{p.referrer_name}</td>
                        <td className="py-3.5 px-4">
                          <div className="font-mono font-extrabold text-emerald-700 text-sm">
                            Rs. {p.amount_lkr.toLocaleString()} LKR
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {p.jobs_count} approved referrals
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-800">
                            {p.bank_name} — {p.bank_branch}
                          </div>
                          <div className="font-mono text-[11px] text-slate-600">
                            Acc: {p.bank_account_no} ({p.bank_account_name})
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                          {new Date(p.requested_at).toLocaleDateString('en-GB')}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                              p.status === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.status === 'rejected'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {p.status === 'paid' ? 'Paid' : p.status === 'rejected' ? 'Rejected' : 'Pending'}
                          </span>
                          {p.payment_reference && (
                            <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                              Ref: {p.payment_reference}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {p.status === 'pending' ? (
                            processingPayoutId === p.id ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <input
                                  type="text"
                                  placeholder="Bank Transfer Ref #"
                                  value={paymentRefInput}
                                  onChange={(e) => setPaymentRefInput(e.target.value)}
                                  className="text-xs px-2.5 py-1 border border-slate-300 rounded-lg w-36 font-mono"
                                />
                                <button
                                  onClick={() => handleMarkPayoutPaid(p.id)}
                                  className="px-2.5 py-1 bg-emerald-600 text-white text-[11px] font-bold rounded-lg cursor-pointer"
                                >
                                  Confirm Paid
                                </button>
                                <button
                                  onClick={() => setProcessingPayoutId(null)}
                                  className="p-1 text-slate-400 hover:text-slate-600"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  onClick={() => setProcessingPayoutId(p.id)}
                                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-lg cursor-pointer"
                                >
                                  Mark as Paid
                                </button>
                                <button
                                  onClick={() => handleRejectPayout(p.id)}
                                  className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold rounded-lg cursor-pointer"
                                >
                                  Reject
                                </button>
                              </div>
                            )
                          ) : (
                            <span className="text-[11px] text-slate-400">Processed</span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        No payout requests submitted yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
