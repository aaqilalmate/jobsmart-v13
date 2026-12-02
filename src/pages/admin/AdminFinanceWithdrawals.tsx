import React, { useEffect, useState, useMemo } from 'react';
import {
  Wallet,
  CreditCard,
  Landmark,
  FileSpreadsheet,
  Settings,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Search,
  RotateCcw,
  BadgeDollarSign,
  ShieldCheck,
  Receipt,
  Plus,
  Edit3,
  Trash2,
  Eye,
  Download,
  X,
  Star,
} from 'lucide-react';
import { apiClient } from '../../lib/api';
import { NaturalImageUploader } from '../../components/Image16x9Uploader';
import {
  AdminUser,
  Job,
  AdRequest,
  ReferrerPayout,
  FinancialTransaction,
  CallCentrePolicySettings,
  WithdrawalStatus,
  BankAccount,
  JobPayment,
} from '../../types';

const WITHDRAWAL_STATUSES: WithdrawalStatus[] = [
  'pending',
  'under_review',
  'approved',
  'processing',
  'paid',
  'rejected',
];

interface AdminFinanceWithdrawalsProps {
  currentUser?: AdminUser;
}

const readStoredAdminUser = (): AdminUser | null => {
  try {
    const raw = localStorage.getItem('jobsmart_admin_user');
    return raw ? (JSON.parse(raw) as AdminUser) : null;
  } catch {
    return null;
  }
};

export const AdminFinanceWithdrawals: React.FC<AdminFinanceWithdrawalsProps> = ({ currentUser }) => {
  const activeUser = currentUser || readStoredAdminUser();
  const isSuperAdmin = activeUser?.role === 'super_admin';
  const actorUsername = activeUser?.username || 'admin';

  const [subTab, setSubTab] = useState<
    'employer_payments' | 'withdrawals' | 'paid_ads_commissions' | 'bank_accounts' | 'ledger' | 'settings'
  >('employer_payments');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [payouts, setPayouts] = useState<ReferrerPayout[]>([]);
  const [referrers, setReferrers] = useState<AdminUser[]>([]);
  const [agents, setAgents] = useState<AdminUser[]>([]);
  const [referredJobs, setReferredJobs] = useState<Job[]>([]);
  const [referredRequests, setReferredRequests] = useState<AdRequest[]>([]);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [policy, setPolicy] = useState<CallCentrePolicySettings | null>(null);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [jobPayments, setJobPayments] = useState<JobPayment[]>([]);

  // Employer Payment Filters & Modals
  const [empPaymentFilter, setEmpPaymentFilter] = useState<'all' | 'pending' | 'paid' | 'rejected'>('all');
  const [previewPayment, setPreviewPayment] = useState<JobPayment | null>(null);
  const [rejectingPayment, setRejectingPayment] = useState<JobPayment | null>(null);
  const [paymentRejectReason, setPaymentRejectReason] = useState('');
  const [verifyingPaymentId, setVerifyingPaymentId] = useState<string | null>(null);

  // Platform Bank Account Form & Delete Modal (Super Admin Only)
  const [showBankForm, setShowBankForm] = useState(false);
  const [editingBankId, setEditingBankId] = useState<string | null>(null);
  const [savingBank, setSavingBank] = useState(false);
  const [confirmDeleteBank, setConfirmDeleteBank] = useState<BankAccount | null>(null);
  const [bankForm, setBankForm] = useState({
    bank_name: '',
    account_holder_name: '',
    account_number: '',
    branch_name: '',
    logo_url: '' as string | null,
    is_active: true,
    is_default: false,
  });

  // Filters
  const [wdRoleFilter, setWdRoleFilter] = useState('all');
  const [wdStatusFilter, setWdStatusFilter] = useState('all');
  const [vacancySearch, setVacancySearch] = useState('');
  const [vacancyAdTypeFilter, setVacancyAdTypeFilter] = useState('all');

  // Withdrawal Processing Modal
  const [selectedPayout, setSelectedPayout] = useState<ReferrerPayout | null>(null);
  const [nextWdStatus, setNextWdStatus] = useState<WithdrawalStatus>('approved');
  const [paymentRefInput, setPaymentRefInput] = useState('');
  const [receiptUrlInput, setReceiptUrlInput] = useState('');
  const [adminNotesInput, setAdminNotesInput] = useState('');
  const [processingWd, setProcessingWd] = useState(false);

  // Commission Reversal Modal
  const [reversalTarget, setReversalTarget] = useState<{
    entityType: 'job' | 'ad_request';
    entityId: string;
    title: string;
  } | null>(null);
  const [reversalReason, setReversalReason] = useState('');
  const [reversing, setReversing] = useState(false);

  // Policy Settings Form
  const [reqConversions, setReqConversions] = useState('30');
  const [reqServiceDays, setReqServiceDays] = useState('30');
  const [minWithdrawal, setMinWithdrawal] = useState('500');
  const [referrerCommissionRate, setReferrerCommissionRate] = useState('500');
  const [savingPolicy, setSavingPolicy] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [analytics, agentsList, txList, policyData, banksList, paymentsList] = await Promise.all([
        apiClient.getAdminReferralsAnalytics(),
        apiClient.getCallCentreAgents(),
        apiClient.getFinancialTransactions(),
        apiClient.getCallCentrePolicy(),
        apiClient.getBankAccounts(false),
        apiClient.getJobPayments('all'),
      ]);
      setPayouts(analytics.payouts);
      setReferrers(analytics.referrers);
      setReferredJobs(analytics.referredJobs);
      setReferredRequests(analytics.referredRequests);
      setAgents(agentsList);
      setTransactions(txList);
      setPolicy(policyData);
      setBankAccounts(banksList || []);
      setJobPayments(paymentsList || []);

      setReqConversions(String(policyData.required_conversions || 30));
      setReqServiceDays(String(policyData.required_service_days || 30));
      setMinWithdrawal(String(policyData.min_withdrawal_lkr || 500));
      setReferrerCommissionRate(String(policyData.referrer_paid_ad_commission_lkr || 500));
    } catch (err: any) {
      const msg = err?.message || 'Failed to load financial data.';
      setLoadError(msg);
      setBanner({ type: 'error', text: msg });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openProcessWithdrawal = (p: ReferrerPayout) => {
    setSelectedPayout(p);
    setNextWdStatus(p.status === 'pending' ? 'approved' : p.status);
    setPaymentRefInput(p.payment_reference || '');
    setReceiptUrlInput(p.receipt_url || '');
    setAdminNotesInput(p.admin_notes || p.notes || '');
  };

  const handleSaveWithdrawalProcess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPayout) return;
    setProcessingWd(true);
    setBanner(null);
    try {
      const res = await apiClient.processAdminWithdrawalRequest({
        payoutId: selectedPayout.id,
        status: nextWdStatus,
        paymentReference: paymentRefInput,
        notes: adminNotesInput,
        receiptUrl: receiptUrlInput,
        adminUsername: actorUsername,
      });
      if (!res.success) {
        setBanner({ type: 'error', text: res.error || 'Failed to update withdrawal.' });
      } else {
        setBanner({
          type: 'success',
          text: `Updated withdrawal request (${selectedPayout.user_name || selectedPayout.referrer_name}) to ${nextWdStatus.toUpperCase()}.`,
        });
        setSelectedPayout(null);
        await loadAll();
      }
    } finally {
      setProcessingWd(false);
    }
  };

  const handleConfirmPaidAdAndCredit500 = async (entityType: 'job' | 'ad_request', entityId: string, title: string) => {
    setBanner(null);
    const res = await apiClient.updateVacancyPaidAdAndCommission({
      entityType,
      entityId,
      adType: 'paid',
      adPaymentStatus: 'paid',
      action: 'confirm_paid_and_credit_500',
      reason: `Admin confirmed Paid Advertisement & credited Rs. ${policy?.referrer_paid_ad_commission_lkr || 500} commission (${title})`,
      adminUsername: actorUsername,
    });
    if (!res.success) {
      setBanner({ type: 'error', text: res.error || 'Failed to credit commission.' });
    } else {
      setBanner({
        type: 'success',
        text: `Marked "${title}" as Paid Advertisement and credited Rs. ${policy?.referrer_paid_ad_commission_lkr || 500} commission to Referrer!`,
      });
      await loadAll();
    }
  };

  const handleSetFreeOrPendingAd = async (
    entityType: 'job' | 'ad_request',
    entityId: string,
    adType: 'free' | 'paid',
    adPaymentStatus: 'not_applicable' | 'pending' | 'paid' | 'refunded'
  ) => {
    const res = await apiClient.updateVacancyPaidAdAndCommission({
      entityType,
      entityId,
      adType,
      adPaymentStatus,
      action: 'update_type',
      adminUsername: actorUsername,
    });
    if (res.success) {
      setBanner({
        type: 'success',
        text: `Updated vacancy advertisement type to ${adType.toUpperCase()} (${adPaymentStatus}).`,
      });
      await loadAll();
    } else {
      setBanner({ type: 'error', text: res.error || 'Failed to update ad type.' });
    }
  };

  const handleConfirmReversal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reversalTarget) return;
    setReversing(true);
    setBanner(null);
    try {
      const res = await apiClient.updateVacancyPaidAdAndCommission({
        entityType: reversalTarget.entityType,
        entityId: reversalTarget.entityId,
        adType: 'free',
        adPaymentStatus: 'refunded',
        action: 'reverse_commission',
        reason: reversalReason,
        adminUsername: actorUsername,
      });
      if (!res.success) {
        setBanner({ type: 'error', text: res.error || 'Failed to reverse commission.' });
      } else {
        setBanner({
          type: 'success',
          text: `Reversed commission for "${reversalTarget.title}" and recorded audit entry.`,
        });
        setReversalTarget(null);
        setReversalReason('');
        await loadAll();
      }
    } finally {
      setReversing(false);
    }
  };

  const handleSavePolicySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPolicy(true);
    setBanner(null);
    try {
      const res = await apiClient.saveCallCentrePolicy(
        {
          required_conversions: Number(reqConversions),
          required_service_days: Number(reqServiceDays),
          min_withdrawal_lkr: Number(minWithdrawal),
          referrer_paid_ad_commission_lkr: Number(referrerCommissionRate),
        },
        actorUsername
      );
      if (!res.success) {
        setBanner({ type: 'error', text: res.error || 'Failed to save settings.' });
      } else {
        setBanner({
          type: 'success',
          text: 'Saved Call Centre Eligibility & Referrer Commission settings!',
        });
        await loadAll();
      }
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleOpenAddBank = () => {
    setEditingBankId(null);
    setBankForm({
      bank_name: '',
      account_holder_name: '',
      account_number: '',
      branch_name: '',
      logo_url: null,
      is_active: true,
      is_default: bankAccounts.length === 0,
    });
    setShowBankForm(true);
  };

  const handleOpenEditBank = (b: BankAccount) => {
    setEditingBankId(b.id);
    setBankForm({
      bank_name: b.bank_name,
      account_holder_name: b.account_holder_name,
      account_number: b.account_number,
      branch_name: b.branch_name,
      logo_url: b.logo_url,
      is_active: Boolean(b.is_active),
      is_default: Boolean(b.is_default),
    });
    setShowBankForm(true);
  };

  const handleSaveBankAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSavingBank(true);
    setBanner(null);
    try {
      const res = await apiClient.saveBankAccount(
        {
          id: editingBankId || undefined,
          bank_name: bankForm.bank_name,
          account_holder_name: bankForm.account_holder_name,
          account_number: bankForm.account_number,
          branch_name: bankForm.branch_name,
          logo_url: bankForm.logo_url || '',
          is_active: bankForm.is_active,
          is_default: bankForm.is_default,
        },
        actorUsername
      );
      if (!res.success) {
        setBanner({ type: 'error', text: res.error || 'Failed to save bank account.' });
      } else {
        setBanner({
          type: 'success',
          text: editingBankId
            ? `Updated platform bank account "${bankForm.bank_name}".`
            : `Added platform bank account "${bankForm.bank_name}" for Employer checkout.`,
        });
        setShowBankForm(false);
        setEditingBankId(null);
        await loadAll();
      }
    } finally {
      setSavingBank(false);
    }
  };

  const handleDeleteBankAccount = async () => {
    if (!confirmDeleteBank || !isSuperAdmin) return;
    setBanner(null);
    const res = await apiClient.deleteBankAccount(confirmDeleteBank.id, actorUsername);
    if (!res.success) {
      setBanner({ type: 'error', text: res.error || 'Failed to delete bank account.' });
    } else {
      setBanner({
        type: 'success',
        text: `Removed bank account "${confirmDeleteBank.bank_name} (${confirmDeleteBank.account_number})".`,
      });
      setConfirmDeleteBank(null);
      await loadAll();
    }
  };

  const handleApproveEmployerPayment = async (p: JobPayment) => {
    setVerifyingPaymentId(p.id);
    setBanner(null);
    try {
      const res = await apiClient.verifyJobPayment({
        paymentId: p.id,
        action: 'approve',
        actorUsername,
      });
      if (!res.success) {
        setBanner({ type: 'error', text: res.error || 'Failed to approve employer payment.' });
      } else {
        setBanner({
          type: 'success',
          text: `Payment approved for ${p.reference_no} (${p.employer_name}). Marked as Paid${res.payment?.commission_credited ? ' & Referrer commission credited' : ''}.`,
        });
        await loadAll();
      }
    } finally {
      setVerifyingPaymentId(null);
    }
  };

  const handleConfirmRejectEmployerPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingPayment) return;
    setVerifyingPaymentId(rejectingPayment.id);
    setBanner(null);
    try {
      const res = await apiClient.verifyJobPayment({
        paymentId: rejectingPayment.id,
        action: 'reject',
        rejectionReason: paymentRejectReason,
        actorUsername,
      });
      if (!res.success) {
        setBanner({ type: 'error', text: res.error || 'Failed to reject employer payment.' });
      } else {
        setBanner({
          type: 'success',
          text: `Rejected payment receipt for ${rejectingPayment.reference_no}. Reason saved and visible to employer.`,
        });
        setRejectingPayment(null);
        setPaymentRejectReason('');
        await loadAll();
      }
    } finally {
      setVerifyingPaymentId(null);
    }
  };

  const filteredWithdrawals = useMemo(() => {
    return payouts.filter((p) => {
      const role = p.user_role || 'referrer';
      if (wdRoleFilter !== 'all' && role !== wdRoleFilter) return false;
      if (wdStatusFilter !== 'all' && p.status !== wdStatusFilter) return false;
      return true;
    });
  }, [payouts, wdRoleFilter, wdStatusFilter]);

  const combinedVacancies = useMemo(() => {
    const items: Array<{
      entityType: 'job' | 'ad_request';
      id: string;
      title: string;
      company: string;
      referrerName: string;
      status: string;
      adType: 'free' | 'paid';
      paymentStatus: string;
      commissionStatus: string;
      commissionAmount: number;
      txId?: string | null;
      createdAt: string;
    }> = [];

    referredJobs.forEach((j) => {
      items.push({
        entityType: 'job',
        id: j.id,
        title: j.title,
        company: j.company_name,
        referrerName: j.referred_by_name || 'Referrer',
        status: j.status,
        adType: j.ad_type || 'free',
        paymentStatus: j.ad_payment_status || 'not_applicable',
        commissionStatus: j.commission_status || 'not_eligible',
        commissionAmount: j.commission_amount_lkr || 0,
        txId: j.commission_tx_id,
        createdAt: j.created_at,
      });
    });

    const jobIds = new Set(referredJobs.map((j) => j.id));
    referredRequests.forEach((r) => {
      if (r.published_job_id && jobIds.has(r.published_job_id)) return;
      items.push({
        entityType: 'ad_request',
        id: r.id,
        title: r.job_title,
        company: r.company_name || r.employer_name || 'Employer',
        referrerName: r.referrer_name || r.referral_code || 'Referrer',
        status: r.status,
        adType: r.ad_type || 'free',
        paymentStatus: r.ad_payment_status || 'not_applicable',
        commissionStatus: r.commission_status || 'not_eligible',
        commissionAmount: r.commission_amount_lkr || 0,
        txId: r.commission_tx_id,
        createdAt: r.created_at,
      });
    });

    return items.filter((item) => {
      if (vacancyAdTypeFilter !== 'all' && item.adType !== vacancyAdTypeFilter) return false;
      if (vacancySearch.trim()) {
        const q = vacancySearch.toLowerCase().trim();
        const hay = `${item.title} ${item.company} ${item.referrerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [referredJobs, referredRequests, vacancyAdTypeFilter, vacancySearch]);

  const filteredJobPayments = useMemo(() => {
    if (empPaymentFilter === 'all') return jobPayments;
    return jobPayments.filter((p) => p.status === empPaymentFilter);
  }, [jobPayments, empPaymentFilter]);

  const pendingEmployerPaymentsCount = useMemo(
    () => jobPayments.filter((p) => p.status === 'pending').length,
    [jobPayments]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
            <Wallet className="w-4 h-4" /> Financial Control, Commissions & Withdrawal Hub
          </div>
          <h1 className="text-2xl font-bold mt-1">
            Employer Payments, Paid Ads, Referrer Commissions & Bank Accounts
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Verify employer bank receipts, manage official platform bank accounts, credit Rs. 500 Paid Ad commissions, and process withdrawal requests safely.
          </p>
        </div>

        <button
          onClick={loadAll}
          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh Ledger
        </button>
      </div>

      {loadError && (
        <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-red-900 text-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadAll}
            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer"
          >
            Retry Loading
          </button>
        </div>
      )}

      {banner && (
        <div
          className={`p-4 rounded-xl border text-sm flex items-center justify-between gap-3 ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button onClick={() => setBanner(null)} className="text-xs font-semibold underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          {
            id: 'employer_payments',
            label: `Employer Payment Verification (${jobPayments.length})${pendingEmployerPaymentsCount > 0 ? ` · ${pendingEmployerPaymentsCount} Pending` : ''}`,
            icon: Receipt,
          },
          { id: 'withdrawals', label: `Withdrawal Requests (${payouts.length})`, icon: Wallet },
          {
            id: 'paid_ads_commissions',
            label: `Paid Ads & Referrer Rs. 500 Commissions (${combinedVacancies.length})`,
            icon: BadgeDollarSign,
          },
          {
            id: 'bank_accounts',
            label: `Bank Accounts (${bankAccounts.length} Platform · ${referrers.length + agents.length} Users)`,
            icon: Landmark,
          },
          {
            id: 'ledger',
            label: `Financial Transaction Ledger (${transactions.length})`,
            icon: FileSpreadsheet,
          },
          { id: 'settings', label: 'Eligibility & Commission Settings', icon: Settings },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as any)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                active
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ======================================================================
          SUB-TAB 0: EMPLOYER PAYMENT RECEIPTS VERIFICATION
      ====================================================================== */}
      {subTab === 'employer_payments' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Employer Job Payment Receipts Verification
              </h2>
              <p className="text-xs text-slate-500">
                Review bank transfer slips uploaded by employers on checkout and /track. Approving marks the submission Paid and automatically credits eligible Referrer commissions.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {(['all', 'pending', 'paid', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setEmpPaymentFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase cursor-pointer ${
                    empPaymentFilter === st
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {filteredJobPayments.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-sm">
                No employer payment receipts found for this filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                      <th className="py-3 px-3">Ref # & Submitted</th>
                      <th className="py-3 px-3">Employer & Vacancy</th>
                      <th className="py-3 px-3">Package & Amount</th>
                      <th className="py-3 px-3">Target Bank & Receipt</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredJobPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3 whitespace-nowrap">
                          <strong className="font-mono text-blue-700 block">{p.reference_no}</strong>
                          <span className="text-[11px] text-slate-500">
                            {new Date(p.submitted_at).toLocaleString()}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <strong className="text-slate-900 block">{p.employer_name}</strong>
                          <span className="text-slate-600">{p.job_title}</span>
                          {p.referrer_name && (
                            <span className="block text-[10px] text-indigo-700 font-semibold mt-0.5">
                              Referrer: {p.referrer_name}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-bold text-slate-900 block">
                            Rs. {Number(p.amount_lkr || 0).toLocaleString()}
                          </span>
                          <span className="text-[11px] text-slate-500">{p.package_name}</span>
                        </td>
                        <td className="py-3 px-3">
                          {p.bank_name ? (
                            <div className="text-[11px] text-slate-700 mb-1">
                              {p.bank_name} ({p.account_number})
                            </div>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => setPreviewPayment(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Receipt ({p.receipt_file_name})</span>
                          </button>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded font-bold uppercase text-[11px] ${
                              p.status === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.status === 'rejected'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {p.status === 'paid' ? 'Paid' : p.status === 'rejected' ? 'Rejected' : 'Pending'}
                          </span>
                          {p.rejection_reason && (
                            <div className="text-[11px] text-red-700 mt-1 max-w-xs">
                              Reason: {p.rejection_reason}
                            </div>
                          )}
                          {p.verified_by && (
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              By {p.verified_by}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap space-x-1.5">
                          {p.status !== 'paid' && (
                            <button
                              type="button"
                              disabled={verifyingPaymentId === p.id}
                              onClick={() => handleApproveEmployerPayment(p)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                            >
                              {verifyingPaymentId === p.id ? 'Processing...' : 'Approve'}
                            </button>
                          )}
                          {p.status !== 'rejected' && (
                            <button
                              type="button"
                              disabled={verifyingPaymentId === p.id}
                              onClick={() => {
                                setRejectingPayment(p);
                                setPaymentRejectReason(p.rejection_reason || '');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-bold cursor-pointer"
                            >
                              Reject
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================================
          SUB-TAB 1: WITHDRAWAL REQUESTS (REFERRERS & CALL CENTRE AGENTS)
      ====================================================================== */}
      {subTab === 'withdrawals' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Referrer & Call Centre Agent Withdrawal Requests
              </h2>
              <p className="text-xs text-slate-500">
                Statuses: Pending → Under Review → Approved → Processing → Paid / Rejected. Marking Rejected automatically unlocks the reserved balance.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={wdRoleFilter}
                onChange={(e) => setWdRoleFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="all">All Roles (Referrers & Agents)</option>
                <option value="referrer">Referrers Only</option>
                <option value="call_agent">Call Centre Agents Only</option>
              </select>
              <select
                value={wdStatusFilter}
                onChange={(e) => setWdStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="all">All Statuses</option>
                {WITHDRAWAL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, ' ').toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {filteredWithdrawals.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-sm">
                No withdrawal requests found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                      <th className="py-3 px-3">Requested Date</th>
                      <th className="py-3 px-3">User & Role</th>
                      <th className="py-3 px-3">Amount (LKR)</th>
                      <th className="py-3 px-3">Bank Account Details</th>
                      <th className="py-3 px-3">Status & Ref</th>
                      <th className="py-3 px-3 text-right">Process</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredWithdrawals.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                          {new Date(p.requested_at).toLocaleString()}
                        </td>
                        <td className="py-3 px-3">
                          <strong className="text-slate-900 block">
                            {p.user_name || p.referrer_name}
                          </strong>
                          <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {p.user_role || 'referrer'}
                          </span>
                        </td>
                        <td className="py-3 px-3 font-black text-slate-900 text-sm">
                          Rs. {p.amount_lkr.toLocaleString()}
                        </td>
                        <td className="py-3 px-3">
                          <strong className="text-slate-800 block">
                            {p.bank_name} ({p.bank_branch || p.branch_name})
                          </strong>
                          <span className="text-slate-600">
                            {p.bank_account_name || p.account_holder} ·{' '}
                            <strong className="font-mono text-blue-700">
                              {p.bank_account_no || p.account_number}
                            </strong>
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded font-bold uppercase text-[11px] ${
                              p.status === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.status === 'rejected'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {p.status.replace(/_/g, ' ')}
                          </span>
                          {p.payment_reference && (
                            <span className="block text-[11px] text-emerald-700 font-semibold mt-0.5">
                              Ref: {p.payment_reference}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            onClick={() => openProcessWithdrawal(p)}
                            className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold"
                          >
                            Update Status
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================================
          SUB-TAB 2: PAID ADS & REFERRER RS. 500 COMMISSIONS
      ====================================================================== */}
      {subTab === 'paid_ads_commissions' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Vacancy Advertisement Type & Referrer Commission Control (Rs. {policy?.referrer_paid_ad_commission_lkr || 500})
              </h2>
              <p className="text-xs text-slate-500">
                All existing and newly published vacancies default to Free Advertisement (Rs. 0). Click &ldquo;Confirm Paid Ad & Credit Rs. 500&rdquo; only after verifying employer payment.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={vacancySearch}
                onChange={(e) => setVacancySearch(e.target.value)}
                placeholder="Search vacancy, company, referrer..."
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <select
                value={vacancyAdTypeFilter}
                onChange={(e) => setVacancyAdTypeFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="all">All Advertisement Types</option>
                <option value="free">Free Advertisements (Rs. 0)</option>
                <option value="paid">Paid Advertisements (Rs. 500)</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {combinedVacancies.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-sm">
                No referred vacancies or ad requests found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                      <th className="py-3 px-3">Vacancy & Company</th>
                      <th className="py-3 px-3">Referrer</th>
                      <th className="py-3 px-3">Ad Type & Payment</th>
                      <th className="py-3 px-3">Commission Status</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {combinedVacancies.map((v) => (
                      <tr key={`${v.entityType}_${v.id}`} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3">
                          <strong className="text-slate-900 block">{v.title}</strong>
                          <span className="text-slate-500">{v.company}</span>
                        </td>
                        <td className="py-3 px-3 font-semibold text-indigo-700">{v.referrerName}</td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded font-bold uppercase text-[11px] ${
                              v.adType === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {v.adType === 'paid' ? 'PAID AD' : 'FREE AD (Rs. 0)'}
                          </span>
                          <span className="block text-[11px] text-slate-500 mt-0.5">
                            Payment: {v.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded font-bold uppercase text-[11px] ${
                              v.commissionStatus === 'credited'
                                ? 'bg-emerald-100 text-emerald-800'
                                : v.commissionStatus === 'pending_payment'
                                ? 'bg-amber-100 text-amber-800'
                                : v.commissionStatus === 'reversed'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {v.commissionStatus === 'credited'
                              ? `Credited (Rs. ${v.commissionAmount})`
                              : v.commissionStatus.replace(/_/g, ' ')}
                          </span>
                          {v.txId && (
                            <span className="block font-mono text-[10px] text-slate-400">
                              TX: {v.txId}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right space-x-1.5">
                          {v.commissionStatus !== 'credited' ? (
                            <>
                              <button
                                onClick={() =>
                                  handleConfirmPaidAdAndCredit500(v.entityType, v.id, v.title)
                                }
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                              >
                                Confirm Paid Ad & Credit Rs. {policy?.referrer_paid_ad_commission_lkr || 500}
                              </button>
                              {v.adType !== 'paid' ? (
                                <button
                                  onClick={() =>
                                    handleSetFreeOrPendingAd(v.entityType, v.id, 'paid', 'pending')
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-800 font-semibold"
                                >
                                  Mark Paid (Pending Payment)
                                </button>
                              ) : (
                                <button
                                  onClick={() =>
                                    handleSetFreeOrPendingAd(
                                      v.entityType,
                                      v.id,
                                      'free',
                                      'not_applicable'
                                    )
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-semibold"
                                >
                                  Set Free (Rs. 0)
                                </button>
                              )}
                            </>
                          ) : (
                            <button
                              onClick={() =>
                                setReversalTarget({
                                  entityType: v.entityType,
                                  entityId: v.id,
                                  title: v.title,
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-bold inline-flex items-center gap-1"
                            >
                              <RotateCcw className="w-3.5 h-3.5" /> Reverse Commission
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================================
          SUB-TAB 3: PLATFORM BANK ACCOUNTS MANAGER & USER BANK DIRECTORY
      ====================================================================== */}
      {subTab === 'bank_accounts' && (
        <div className="space-y-6">
          {/* Super Admin Official Platform Bank Accounts Manager */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                  <ShieldCheck className="w-3.5 h-3.5" /> Official Employer Payment Bank Accounts
                </div>
                <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                  Platform Bank Accounts Displayed on Employer Checkout &amp; Track Page
                </h2>
                <p className="text-xs text-slate-500">
                  Only Super Admins can add, edit, set default, or delete official Jobsmart.lk receiving bank accounts.
                </p>
              </div>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={handleOpenAddBank}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add Platform Bank Account
                </button>
              )}
            </div>

            {showBankForm && isSuperAdmin && (
              <form
                onSubmit={handleSaveBankAccount}
                className="bg-slate-50 border border-blue-200 rounded-2xl p-5 space-y-4 text-xs"
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    {editingBankId ? 'Edit Platform Bank Account' : 'Add New Platform Bank Account'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowBankForm(false)}
                    className="text-slate-500 hover:text-slate-900 font-semibold cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Bank Name *</label>
                    <input
                      type="text"
                      required
                      value={bankForm.bank_name}
                      onChange={(e) => setBankForm({ ...bankForm, bank_name: e.target.value })}
                      placeholder="e.g. Commercial Bank of Ceylon"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Branch Name *</label>
                    <input
                      type="text"
                      required
                      value={bankForm.branch_name}
                      onChange={(e) => setBankForm({ ...bankForm, branch_name: e.target.value })}
                      placeholder="e.g. Colombo Main Branch"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Account Holder Name *</label>
                    <input
                      type="text"
                      required
                      value={bankForm.account_holder_name}
                      onChange={(e) => setBankForm({ ...bankForm, account_holder_name: e.target.value })}
                      placeholder="e.g. Jobsmart.lk (Pvt) Ltd"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Account Number *</label>
                    <input
                      type="text"
                      required
                      value={bankForm.account_number}
                      onChange={(e) => setBankForm({ ...bankForm, account_number: e.target.value })}
                      placeholder="e.g. 8001234567"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
                    />
                  </div>
                </div>

                <NaturalImageUploader
                  mode="logo"
                  maxFileSizeMb={2}
                  label="Official Bank Logo *"
                  value={bankForm.logo_url}
                  onChange={(dataUrl) => setBankForm({ ...bankForm, logo_url: dataUrl })}
                />

                <div className="flex flex-wrap items-center gap-5 pt-1">
                  <label className="inline-flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bankForm.is_active}
                      onChange={(e) => setBankForm({ ...bankForm, is_active: e.target.checked })}
                      className="rounded text-blue-600 h-4 w-4"
                    />
                    <span>Active (Visible to Employers on Checkout &amp; Track Page)</span>
                  </label>

                  <label className="inline-flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bankForm.is_default}
                      onChange={(e) => setBankForm({ ...bankForm, is_default: e.target.checked })}
                      className="rounded text-blue-600 h-4 w-4"
                    />
                    <span>Set as Primary Default Bank</span>
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowBankForm(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingBank}
                    className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                  >
                    {savingBank ? 'Saving Bank...' : editingBankId ? 'Save Bank Changes' : 'Save Platform Bank'}
                  </button>
                </div>
              </form>
            )}

            {bankAccounts.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs border border-dashed border-slate-200 rounded-xl">
                No platform bank accounts added yet. {isSuperAdmin ? 'Click "Add Platform Bank Account" above to publish receiving bank details.' : 'Ask a Super Admin to configure official bank accounts.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bankAccounts.map((b) => (
                  <div
                    key={b.id}
                    className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                      b.is_active ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-24 h-12 rounded-xl border border-slate-200 bg-white flex items-center justify-center p-1.5 shrink-0">
                          <img
                            src={b.logo_url}
                            alt={b.bank_name}
                            className="max-w-full max-h-full object-contain"
                          />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <strong className="text-sm text-slate-900">{b.bank_name}</strong>
                            {b.is_default && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
                                <Star className="w-3 h-3" /> Default
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                b.is_active
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {b.is_active ? 'ACTIVE' : 'HIDDEN'}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">Branch: {b.branch_name}</div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1 border border-slate-100">
                      <div>
                        <span className="text-slate-500">Account Name:</span>{' '}
                        <strong className="text-slate-900">{b.account_holder_name}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Account No:</span>{' '}
                        <strong className="font-mono text-blue-700">{b.account_number}</strong>
                      </div>
                    </div>

                    {isSuperAdmin && (
                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditBank(b)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteBank(b)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Referrers & Call Centre Agents Official Bank Accounts Directory */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              Referrers &amp; Call Centre Agents Payout Bank Accounts
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-3 px-3">User Name</th>
                    <th className="py-3 px-3">Role</th>
                    <th className="py-3 px-3">Bank Name</th>
                    <th className="py-3 px-3">Branch Name / Code</th>
                    <th className="py-3 px-3">Account Holder Name</th>
                    <th className="py-3 px-3">Account Number</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...referrers, ...agents].map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-3">
                        <strong className="text-slate-900 block">{u.full_name}</strong>
                        <span className="text-slate-500">@{u.username}</span>
                      </td>
                      <td className="py-3 px-3 uppercase font-bold text-[11px] text-blue-700">
                        {u.role === 'call_agent' ? `Call Agent (${u.agent_code || 'CCA'})` : 'Referrer'}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-800">
                        {u.bank_name || '—'}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {u.bank_branch || u.branch_name || '—'}
                      </td>
                      <td className="py-3 px-3 text-slate-800">
                        {u.bank_account_name || u.account_holder || '—'}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-slate-900">
                        {u.bank_account_no || u.account_number || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          SUB-TAB 4: FINANCIAL TRANSACTION LEDGER
      ====================================================================== */}
      {subTab === 'ledger' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-slate-900">
            Immutable Financial Transaction & Audit History
          </h2>
          {transactions.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No financial transactions recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-3 px-3">Transaction ID & Date</th>
                    <th className="py-3 px-3">User & Role</th>
                    <th className="py-3 px-3">Type</th>
                    <th className="py-3 px-3">Amount (LKR)</th>
                    <th className="py-3 px-3">Reason / Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-mono text-[11px] text-slate-800 block">{t.id}</span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(t.created_at).toLocaleString()}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <strong className="text-slate-900 block">{t.user_name}</strong>
                        <span className="uppercase text-[10px] text-slate-500">{t.user_role}</span>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-700">
                        {t.type.replace(/_/g, ' ').toUpperCase()}
                      </td>
                      <td
                        className={`py-3 px-3 font-bold ${
                          t.amount_lkr >= 0 ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {t.amount_lkr >= 0 ? `+Rs. ${t.amount_lkr}` : `-Rs. ${Math.abs(t.amount_lkr)}`}
                      </td>
                      <td className="py-3 px-3 text-slate-600">{t.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ======================================================================
          SUB-TAB 5: SYSTEM ELIGIBILITY & COMMISSION SETTINGS
      ====================================================================== */}
      {subTab === 'settings' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm max-w-2xl">
          <h2 className="text-lg font-bold text-slate-900">
            Configurable Eligibility, Commission & Withdrawal Thresholds
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Configure the rules enforced across the Call Centre Portal (`/staff001`) and Referrer Portal (`/referrer`).
          </p>

          <form onSubmit={handleSavePolicySettings} className="mt-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Required Confirmed Paid Ad Conversions (Agent Eligibility)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={reqConversions}
                  onChange={(e) => setReqConversions(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Required Active Service Period (Days)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={reqServiceDays}
                  onChange={(e) => setReqServiceDays(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Referrer Commission per Confirmed Paid Ad (LKR)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={referrerCommissionRate}
                  onChange={(e) => setReferrerCommissionRate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Minimum Withdrawal Amount (LKR)
                </label>
                <input
                  type="number"
                  min={100}
                  required
                  value={minWithdrawal}
                  onChange={(e) => setMinWithdrawal(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingPolicy}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
            >
              {savingPolicy ? 'Saving Settings...' : 'Save Eligibility & Commission Policy'}
            </button>
          </form>
        </div>
      )}

      {/* ======================================================================
          MODAL: PROCESS WITHDRAWAL REQUEST
      ====================================================================== */}
      {selectedPayout && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">
              Process Withdrawal: Rs. {selectedPayout.amount_lkr.toLocaleString()}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {selectedPayout.user_name || selectedPayout.referrer_name} · {selectedPayout.bank_name} (
              {selectedPayout.bank_account_no || selectedPayout.account_number})
            </p>
            <form onSubmit={handleSaveWithdrawalProcess} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Withdrawal Status</label>
                <select
                  value={nextWdStatus}
                  onChange={(e) => setNextWdStatus(e.target.value as WithdrawalStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold uppercase"
                >
                  {WITHDRAWAL_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, ' ').toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Bank Transfer / Payment Reference Number
                </label>
                <input
                  type="text"
                  value={paymentRefInput}
                  onChange={(e) => setPaymentRefInput(e.target.value)}
                  placeholder="e.g. SLIPS-20261111-9821"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Payment Receipt URL (Optional)
                </label>
                <input
                  type="text"
                  value={receiptUrlInput}
                  onChange={(e) => setReceiptUrlInput(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Admin Notes / Remarks</label>
                <textarea
                  rows={2}
                  value={adminNotesInput}
                  onChange={(e) => setAdminNotesInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedPayout(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processingWd}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold"
                >
                  {processingWd ? 'Updating...' : 'Save Withdrawal Status'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL: REVERSE CREDITED COMMISSION
      ====================================================================== */}
      {reversalTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">
              Reverse Referrer Commission: {reversalTarget.title}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Reversing this commission deducts the credited Rs. 500 from the referrer’s earned balance and logs a mandatory audit reason.
            </p>
            <form onSubmit={handleConfirmReversal} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Mandatory Reversal Reason *
                </label>
                <textarea
                  rows={3}
                  required
                  value={reversalReason}
                  onChange={(e) => setReversalReason(e.target.value)}
                  placeholder="Enter the reason for reversing this Paid Ad commission..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReversalTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reversing}
                  className="px-4 py-2 rounded-xl bg-red-600 text-white font-bold"
                >
                  {reversing ? 'Reversing...' : 'Confirm Reversal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL: PREVIEW EMPLOYER PAYMENT RECEIPT (IMAGE OR PDF)
      ====================================================================== */}
      {previewPayment && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Payment Receipt — {previewPayment.reference_no} ({previewPayment.employer_name})
                </h3>
                <p className="text-xs text-slate-500">
                  {previewPayment.receipt_file_name} · Rs. {Number(previewPayment.amount_lkr || 0).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewPayment.receipt_url}
                  download={previewPayment.receipt_file_name || 'receipt'}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewPayment(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl border border-slate-200 p-3 flex items-center justify-center max-h-[65vh] overflow-auto">
              {previewPayment.receipt_mime_type.includes('pdf') ||
              previewPayment.receipt_url.startsWith('data:application/pdf') ? (
                <iframe
                  src={previewPayment.receipt_url}
                  title={previewPayment.receipt_file_name}
                  className="w-full h-[55vh] rounded-lg bg-white"
                />
              ) : (
                <img
                  src={previewPayment.receipt_url}
                  alt={previewPayment.receipt_file_name}
                  className="max-w-full max-h-[60vh] object-contain rounded-lg"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL: REJECT EMPLOYER PAYMENT RECEIPT (MANDATORY REASON)
      ====================================================================== */}
      {rejectingPayment && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">
              Reject Payment Receipt ({rejectingPayment.reference_no})
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Provide a clear rejection reason so the employer can view it on /track and upload a valid receipt.
            </p>
            <form onSubmit={handleConfirmRejectEmployerPayment} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Mandatory Rejection Reason *
                </label>
                <textarea
                  rows={3}
                  required
                  value={paymentRejectReason}
                  onChange={(e) => setPaymentRejectReason(e.target.value)}
                  placeholder="e.g. Receipt image is cropped/unreadable or transfer amount does not match Rs. 1,000..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectingPayment(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={verifyingPaymentId === rejectingPayment.id}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer"
                >
                  {verifyingPaymentId === rejectingPayment.id ? 'Rejecting...' : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL: CONFIRM DELETE PLATFORM BANK ACCOUNT (NO window.confirm)
      ====================================================================== */}
      {confirmDeleteBank && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Delete Platform Bank Account?</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to remove <strong>{confirmDeleteBank.bank_name}</strong> ({confirmDeleteBank.account_number})? Employers will no longer see this account during checkout.
            </p>
            <div className="flex justify-end gap-2 pt-2 text-xs">
              <button
                type="button"
                onClick={() => setConfirmDeleteBank(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteBankAccount}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer"
              >
                Delete Bank Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
