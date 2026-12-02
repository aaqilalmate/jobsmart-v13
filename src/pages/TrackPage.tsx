import React, { useState, useEffect } from 'react';
import {
  Search,
  AlertCircle,
  CheckCircle2,
  Clock,
  MessageCircle,
  Sparkles,
  ArrowRight,
  Globe,
  Megaphone,
  Crown,
  Building2,
  Briefcase,
  BarChart3,
  Eye,
  MousePointerClick,
  QrCode,
  Copy,
  Check,
  Upload,
  Landmark,
  RefreshCw,
} from 'lucide-react';
import { AdRequest, BankAccount, JobPayment } from '../types';
import {
  apiClient,
  getEmployerPackage,
  getWhatsAppBankRequestUrl,
  OFFICIAL_WHATSAPP_DISPLAY,
} from '../lib/api';

import { PageHero } from '../components/PageKit';
interface TrackPageProps {
  onNavigate?: (path: string) => void;
}

export const TrackPage: React.FC<TrackPageProps> = ({ onNavigate }) => {
  const [searchInput, setSearchInput] = useState('');
  const [contactInput, setContactInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<AdRequest[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upgradingId, setUpgradingId] = useState<string | null>(null);
  const [upgradeSuccessMsg, setUpgradeSuccessMsg] = useState<string | null>(null);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [paymentsByReqId, setPaymentsByReqId] = useState<Record<string, JobPayment | null>>({});
  const [selectedBankByReq, setSelectedBankByReq] = useState<Record<string, string>>({});
  const [receiptFileByReq, setReceiptFileByReq] = useState<Record<string, File | null>>({});
  const [uploadingReqId, setUploadingReqId] = useState<string | null>(null);
  const [receiptFeedbackByReq, setReceiptFeedbackByReq] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [sharedAnalyticsMap, setSharedAnalyticsMap] = useState<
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

  const loadPaymentsForRequests = async (reqs: AdRequest[]) => {
    const paidReqs = reqs.filter((r) => r.package_type && r.package_type !== 'free_web');
    if (paidReqs.length === 0) return;
    const entries = await Promise.all(
      paidReqs.map(async (r) => [r.id, await apiClient.getJobPaymentByRequestId(r.id)] as const)
    );
    const map: Record<string, JobPayment | null> = {};
    for (const [id, pay] of entries) map[id] = pay;
    setPaymentsByReqId(map);
  };

  const loadInitialSession = async () => {
    setLoading(true);
    setError(null);
    try {
      const [savedReqs, sharedMap, banks] = await Promise.all([
        apiClient.trackEmployerRequests(''),
        apiClient.getSharedJobAnalyticsMap('submitter').catch(() => ({})),
        apiClient.getBankAccounts(true).catch(() => [] as BankAccount[]),
      ]);
      if (savedReqs.length > 0) {
        setResults(savedReqs);
        await loadPaymentsForRequests(savedReqs);
      }
      setSharedAnalyticsMap(sharedMap || {});
      setBankAccounts(banks || []);
    } catch (err: any) {
      setError(err?.message || 'Unable to load your submitted job requests right now.');
    } finally {
      setLoading(false);
    }
  };

  // Automatically load any submissions saved in this browser session on mount + shared analytics map
  useEffect(() => {
    loadInitialSession();
  }, []);

  const handleCopyText = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSubmitReceipt = async (req: AdRequest) => {
    const file = receiptFileByReq[req.id];
    if (!file) {
      setError('Please select a payment receipt file (PDF, JPG, JPEG, PNG, or WebP).');
      return;
    }
    setUploadingReqId(req.id);
    setError(null);
    try {
      const defaultBankId = bankAccounts.find((b) => b.is_default)?.id || bankAccounts[0]?.id || null;
      const res = await apiClient.submitJobPaymentReceipt({
        requestId: req.id,
        bankAccountId: selectedBankByReq[req.id] || defaultBankId,
        file,
      });
      if (!res.success || !res.payment) {
        throw new Error(res.error || 'Failed to upload payment receipt.');
      }
      setPaymentsByReqId((prev) => ({ ...prev, [req.id]: res.payment! }));
      setReceiptFileByReq((prev) => ({ ...prev, [req.id]: null }));
      setReceiptFeedbackByReq((prev) => ({
        ...prev,
        [req.id]: 'Thank You! Your Payment Receipt Has Been Submitted Successfully.',
      }));
      setResults((prev) =>
        prev.map((item) =>
          item.id === req.id ? { ...item, payment_status: 'pending_verification' } : item
        )
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to upload receipt.');
    } finally {
      setUploadingReqId(null);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    const contact = contactInput.trim();
    if (!q || !contact) return;

    setLoading(true);
    setError(null);
    setUpgradeSuccessMsg(null);
    setHasSearched(true);

    try {
      const [matched, sharedMap, banks] = await Promise.all([
        apiClient.trackEmployerRequests(q, contact),
        apiClient.getSharedJobAnalyticsMap('submitter').catch(() => ({})),
        apiClient.getBankAccounts(true).catch(() => bankAccounts),
      ]);
      setResults(matched);
      setSharedAnalyticsMap(sharedMap || {});
      if (banks && banks.length > 0) setBankAccounts(banks);
      await loadPaymentsForRequests(matched);
      if (matched.length === 0) {
        setError(
          'No submitted vacancy found. Please check your exact Job Reference (e.g. JS12345678) and the phone number or email you used when you submitted it.'
        );
      }
    } catch (err: any) {
      setError(err.message || 'Could not look up your submitted job requests.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpgradePackage = async (
    req: AdRequest,
    targetPkg: 'social_1000' | 'featured_2400'
  ) => {
    setUpgradingId(req.id);
    setError(null);
    setUpgradeSuccessMsg(null);
    try {
      const res = await apiClient.upgradeAdRequestPackage(
        req.id,
        targetPkg,
        !req.has_poster
      );
      if (!res.success || !res.request) {
        throw new Error(res.error || 'Could not upgrade package.');
      }
      setResults((prev) =>
        prev.map((item) => (item.id === req.id ? res.request! : item))
      );
      const pkgInfo = getEmployerPackage(targetPkg);
      setUpgradeSuccessMsg(
        `Vacancy ${req.reference_no} upgraded to ${pkgInfo.shortLabel} (${pkgInfo.priceDisplay}). Click "Request Bank Details on WhatsApp" below to complete payment.`
      );
    } catch (err: any) {
      setError(err.message || 'Failed to upgrade package.');
    } finally {
      setUpgradingId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending_review':
        return (
          <span className="font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md text-xs">
            Pending Admin Review
          </span>
        );
      case 'awaiting_payment':
        return (
          <span className="font-bold text-orange-700 bg-orange-50 border border-orange-200 px-2.5 py-1 rounded-md text-xs">
            Awaiting Bank Transfer
          </span>
        );
      case 'approved':
        return (
          <span className="font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md text-xs">
            Approved
          </span>
        );
      case 'in_progress':
        return (
          <span className="font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2.5 py-1 rounded-md text-xs">
            Poster Design In Progress
          </span>
        );
      case 'ready_to_publish':
        return (
          <span className="font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-md text-xs">
            Ready to Publish
          </span>
        );
      case 'completed':
        return (
          <span className="font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md text-xs">
            Published & Live
          </span>
        );
      case 'rejected':
        return (
          <span className="font-bold text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 rounded-md text-xs">
            Declined
          </span>
        );
      default:
        return (
          <span className="font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md text-xs">
            {status}
          </span>
        );
    }
  };

  const getPackageBadge = (req: AdRequest) => {
    const pkg = getEmployerPackage(req.package_type);
    if (pkg.id === 'free_web') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
          <Globe className="w-3.5 h-3.5" />
          <span>Free Website Listing</span>
        </span>
      );
    }
    if (pkg.id === 'featured_2400') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-900 bg-amber-100 border border-amber-300 px-2.5 py-1 rounded-md">
          <Crown className="w-3.5 h-3.5 text-amber-600" />
          <span>Featured + Target Reach (Rs. 2,400/=)</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md">
        <Megaphone className="w-3.5 h-3.5" />
        <span>Social Media Share (Rs. 1,000/=)</span>
      </span>
    );
  };

  return (
    <div className="pb-16">
      <PageHero
        scrollRise
        size="md"
        eyebrow={
          <>
            <Briefcase className="w-3.5 h-3.5" /> Employer submission & payment tracker
          </>
        }
        title="Track your"
        accent="submitted vacancies."
        intro={
          <>
            Use your exact <strong className="text-ink">Job Reference Number</strong> (e.g.{' '}
            <span className="font-mono font-bold text-ink">JS12345678</span>) and the <strong className="text-ink">phone number or email</strong>{' '}
            you submitted it with.
          </>
        }
      />
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
      {/* Search Form */}
      <form
        onSubmit={handleTrack}
        className="bg-white p-2 rounded-[22px] sm:rounded-full border-[1.5px] border-ink shadow-hard flex flex-col sm:flex-row gap-2"
      >
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-coconut absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Job reference (JS12345678)"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            style={{ boxShadow: 'none' }}
            className="w-full text-sm pl-11 pr-4 py-3 bg-transparent border-0 rounded-full text-ink font-semibold focus:outline-none"
          />
        </div>
        <div className="flex-1 border-t sm:border-t-0 sm:border-l border-slate-200">
          <input
            type="text"
            placeholder="Phone or email used"
            aria-label="Phone number or email used when submitting"
            value={contactInput}
            onChange={(e) => setContactInput(e.target.value)}
            style={{ boxShadow: 'none' }}
            className="w-full text-sm px-4 py-3 bg-transparent border-0 text-ink font-semibold focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !searchInput.trim() || !contactInput.trim()}
          className="group relative overflow-hidden bg-ink text-white font-bold text-sm px-6 py-3 rounded-full disabled:opacity-40 shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          <span className="absolute inset-0 bg-coconut translate-y-full group-enabled:group-hover:translate-y-0 transition-transform duration-300 ease-out" />
          <span className="relative">{loading ? 'Searching...' : 'Find my submitted jobs'}</span>
        </button>
      </form>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          {!hasSearched && (
            <button
              type="button"
              onClick={loadInitialSession}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          )}
        </div>
      )}

      {upgradeSuccessMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          <span>{upgradeSuccessMsg}</span>
        </div>
      )}

      {/* Results List */}
      {results.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800">
              {hasSearched
                ? `Found ${results.length} Submitted Job Request${results.length === 1 ? '' : 's'}`
                : `Your Submitted Job Requests (${results.length})`}
            </h2>
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('/advertise/apply')}
                className="text-xs font-bold text-blue-700 hover:text-blue-800 cursor-pointer"
              >
                + Publish Another Job Vacancy
              </button>
            )}
          </div>

          {results.map((req) => {
            const pkg = getEmployerPackage(req.package_type);
            const isFree = pkg.id === 'free_web';
            const isPaidUnpaid =
              !isFree &&
              req.payment_status !== 'paid' &&
              req.status !== 'completed' &&
              req.status !== 'rejected';
            const waBankUrl = getWhatsAppBankRequestUrl(req);
            const sharedStats =
              req.published_job_id && sharedAnalyticsMap[req.published_job_id]
                ? sharedAnalyticsMap[req.published_job_id]
                : null;

            return (
              <div
                key={req.id}
                className="bg-white rounded-[22px] border-[1.5px] border-slate-200 p-5 sm:p-6 space-y-5 shadow-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold font-mono text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded">
                        {req.reference_no}
                      </span>
                      {getPackageBadge(req)}
                    </div>
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                      {req.job_title}
                    </h3>
                    <div className="text-xs text-slate-500">
                      {req.employer_name} · {req.location} · Submitted{' '}
                      {new Date(req.created_at).toLocaleDateString('en-GB')}
                    </div>
                  </div>

                  <div className="flex flex-col sm:items-end gap-1.5">
                    {getStatusBadge(req.status)}
                    <span className="text-[11px] text-slate-500">
                      Payment:{' '}
                      <strong className="capitalize text-slate-700">
                        {isFree ? 'Free (Waived)' : req.payment_status.replace('_', ' ')}
                      </strong>
                    </span>
                  </div>
                </div>

                {/* Status Explanation */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    {req.status === 'pending_review' &&
                      'Our operations team is reviewing your vacancy details for website publication.'}
                    {req.status === 'awaiting_payment' &&
                      `Your vacancy is queued for the ${pkg.shortLabel} (${pkg.priceDisplay}) package. Request bank transfer details via WhatsApp below to activate publication.`}
                    {req.status === 'approved' &&
                      'Your vacancy has been approved and is being prepared for publication.'}
                    {req.status === 'in_progress' &&
                      'Our graphic design team is creating your custom recruitment poster.'}
                    {req.status === 'ready_to_publish' &&
                      'Your poster and vacancy listing are ready and scheduled for multi-channel broadcast.'}
                    {req.status === 'completed' &&
                      'Your job vacancy is published live on Jobsmart.lk and shared across our community channels!'}
                    {req.status === 'rejected' &&
                      'This submission could not be approved. Please contact support on WhatsApp for assistance.'}
                  </div>
                </div>

                {/* Live Vacancy Performance Analytics (Shown ONLY when Admin explicitly enables "Share with Job Submitter") */}
                {sharedStats && (
                  <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-blue-900">
                        <BarChart3 className="w-4 h-4 text-blue-700" />
                        <span>Live Vacancy Performance Analytics (Shared by Admin)</span>
                      </div>
                      {onNavigate && (
                        <button
                          type="button"
                          onClick={() => onNavigate(`/jobs/${sharedStats.slug}`)}
                          className="text-xs font-bold text-blue-700 hover:underline cursor-pointer"
                        >
                          View Live Job →
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                      <div className="bg-white rounded-xl p-2.5 border border-blue-100">
                        <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center justify-center gap-1">
                          <Eye className="w-3 h-3 text-emerald-600" />
                          <span>Unique Views</span>
                        </div>
                        <div className="text-lg font-extrabold text-slate-900 font-mono mt-0.5">
                          {sharedStats.unique_views.toLocaleString()}
                        </div>
                      </div>
                      <div className="bg-white rounded-xl p-2.5 border border-blue-100">
                        <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center justify-center gap-1">
                          <MousePointerClick className="w-3 h-3 text-blue-600" />
                          <span>Apply Clicks</span>
                        </div>
                        <div className="text-lg font-extrabold text-blue-700 font-mono mt-0.5">
                          {sharedStats.unique_apply_clicks.toLocaleString()}
                        </div>
                      </div>
                      <div className="bg-white rounded-xl p-2.5 border border-blue-100">
                        <div className="text-[10px] font-bold uppercase text-slate-500">
                          Apply CTR %
                        </div>
                        <div className="text-lg font-extrabold text-emerald-700 font-mono mt-0.5">
                          {sharedStats.ctr_percent}%
                        </div>
                      </div>
                      <div className="bg-white rounded-xl p-2.5 border border-blue-100">
                        <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center justify-center gap-1">
                          <QrCode className="w-3 h-3 text-purple-600" />
                          <span>QR Scans</span>
                        </div>
                        <div className="text-lg font-extrabold text-purple-700 font-mono mt-0.5">
                          {sharedStats.qr_scans.toLocaleString()}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ACTION 1: If Paid Package (Rs. 1,000 or Rs. 2,400) -> Bank Accounts + Receipt Upload + WhatsApp CDM Below */}
                {isPaidUnpaid && (() => {
                  const existingPay = paymentsByReqId[req.id];
                  const isPendingVerify =
                    existingPay?.status === 'pending' ||
                    (req.payment_status === 'pending_verification' && existingPay?.status !== 'rejected');
                  const isPayRejected = existingPay?.status === 'rejected';
                  const activeBankId =
                    selectedBankByReq[req.id] ||
                    bankAccounts.find((b) => b.is_default)?.id ||
                    bankAccounts[0]?.id ||
                    '';

                  return (
                    <div className="space-y-4">
                      {/* Reference + Remarks Note */}
                      <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-bold text-slate-900">
                            Payment Reference:{' '}
                            <span className="font-mono text-blue-700">{req.reference_no}</span> ·{' '}
                            <span className="text-emerald-700">{pkg.priceDisplay}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyText(`ref_${req.id}`, req.reference_no)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-bold cursor-pointer"
                          >
                            {copiedKey === `ref_${req.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedKey === `ref_${req.id}` ? 'Copied Reference' : 'Copy Reference'}</span>
                          </button>
                        </div>
                        <p className="text-xs font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                          Note: Please Add Reference Number in Your Reference / Remarks When Making The Payment.
                        </p>
                      </div>

                      {/* Platform Bank Accounts */}
                      {bankAccounts.length > 0 && !isPendingVerify && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {bankAccounts.map((b) => (
                            <div
                              key={b.id}
                              onClick={() =>
                                setSelectedBankByReq((prev) => ({ ...prev, [req.id]: b.id }))
                              }
                              className={`rounded-xl border-2 p-3.5 space-y-2 cursor-pointer transition ${
                                activeBankId === b.id
                                  ? 'border-blue-600 bg-blue-50/40'
                                  : 'border-slate-200 bg-white hover:border-slate-300'
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <div className="w-16 h-9 rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0">
                                  <img
                                    src={b.logo_url}
                                    alt={b.bank_name}
                                    className="max-w-full max-h-full object-contain"
                                  />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-900 truncate flex items-center gap-1">
                                    <Landmark className="w-3 h-3 text-blue-700 shrink-0" />
                                    <span className="truncate">{b.bank_name}</span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate">{b.branch_name}</div>
                                </div>
                              </div>
                              <div className="text-[11px] text-slate-600 truncate">{b.account_holder_name}</div>
                              <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                                <strong className="font-mono text-xs text-slate-900">{b.account_number}</strong>
                                <button
                                  type="button"
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    handleCopyText(`bank_${req.id}_${b.id}`, b.account_number);
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
                                >
                                  {copiedKey === `bank_${req.id}_${b.id}` ? (
                                    <Check className="w-3 h-3" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                  <span>{copiedKey === `bank_${req.id}_${b.id}` ? 'Copied' : 'Copy'}</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Receipt Status or Upload Box */}
                      {isPendingVerify ? (
                        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
                          <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-emerald-900">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>
                              {receiptFeedbackByReq[req.id] ||
                                'Thank You! Your Payment Receipt Has Been Submitted Successfully.'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="px-2.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold uppercase">
                              Payment Status: Pending
                            </span>
                            {existingPay?.receipt_file_name && (
                              <span className="font-mono text-slate-600">
                                File: {existingPay.receipt_file_name}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="p-4 rounded-[22px] border-[1.5px] border-slate-200 bg-slate-50/70 space-y-3">
                          {isPayRejected && (
                            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 space-y-1">
                              <div className="font-bold uppercase text-[11px]">Payment Status: Rejected</div>
                              <div>Reason: {existingPay?.rejection_reason || 'Please upload a clearer receipt.'}</div>
                            </div>
                          )}
                          <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                            <Upload className="w-4 h-4 text-blue-700" />
                            <span>
                              {isPayRejected
                                ? 'Re-upload Payment Receipt (PDF, JPG, JPEG, PNG, WebP)'
                                : 'Upload Bank Transfer Receipt (PDF, JPG, JPEG, PNG, WebP · Max 5MB)'}
                            </span>
                          </div>
                          <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                            <input
                              type="file"
                              accept=".pdf,image/jpeg,image/jpg,image/png,image/webp"
                              onChange={(e) =>
                                setReceiptFileByReq((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.files?.[0] || null,
                                }))
                              }
                              className="flex-1 text-xs file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                            />
                            <button
                              type="button"
                              disabled={uploadingReqId === req.id || !receiptFileByReq[req.id]}
                              onClick={() => handleSubmitReceipt(req)}
                              className="inline-flex items-center justify-center gap-1.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer shrink-0"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>
                                {uploadingReqId === req.id ? 'Uploading...' : 'Submit Payment Receipt'}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Separate CDM / Support WhatsApp Box Below */}
                      <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/80 border border-emerald-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                            <Building2 className="w-4 h-4 text-emerald-700" />
                            <span>
                              CDM Deposit or Payment Support — {pkg.shortLabel} ({pkg.priceDisplay})
                            </span>
                          </div>
                          <p className="text-xs text-emerald-800">
                            Need help or sending a CDM slip? Message our team on WhatsApp ({OFFICIAL_WHATSAPP_DISPLAY}) with your Reference{' '}
                            <strong>{req.reference_no}</strong>.
                          </p>
                        </div>

                        <a
                          href={waBankUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1ebe5d] text-white font-extrabold text-xs px-5 py-3 rounded-xl shadow-sm transition-colors shrink-0 whitespace-nowrap"
                        >
                          <MessageCircle className="w-4 h-4 shrink-0" />
                          <span>WhatsApp ({OFFICIAL_WHATSAPP_DISPLAY})</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </a>
                      </div>
                    </div>
                  );
                })()}

                {/* ACTION 2: If Free Website Listing -> Offer 1-Click Boost to 23,000+ Social Media or Featured Reach */}
                {isFree && req.status !== 'rejected' && (
                  <div className="p-4 sm:p-5 rounded-2xl bg-ink text-white flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-yellow-300 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Share This Vacancy to 23,000+ Active Job Seekers!</span>
                      </div>
                      <p className="text-xs text-slate-300">
                        Upgrade your free website listing to include a <strong>Free Custom Job Poster</strong> and broadcast across our WhatsApp Community, Channel & Facebook Page.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        disabled={upgradingId === req.id}
                        onClick={() => handleUpgradePackage(req, 'social_1000')}
                        className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                      >
                        <Megaphone className="w-3.5 h-3.5 text-yellow-300" />
                        <span>
                          {upgradingId === req.id
                            ? 'Upgrading...'
                            : 'Social Share (Rs. 1,000/=)'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={upgradingId === req.id}
                        onClick={() => handleUpgradePackage(req, 'featured_2400')}
                        className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs px-4 py-2.5 rounded-xl transition-colors cursor-pointer"
                      >
                        <Crown className="w-3.5 h-3.5" />
                        <span>
                          {upgradingId === req.id
                            ? 'Upgrading...'
                            : 'Featured Reach (Rs. 2,400/=)'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
    </div>
  );
};