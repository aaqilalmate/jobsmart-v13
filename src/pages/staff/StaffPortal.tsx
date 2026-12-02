import React, { useEffect, useState, useMemo } from 'react';
import {
  PhoneCall,
  Building2,
  CheckCircle2,
  Clock,
  XCircle,
  TrendingUp,
  Wallet,
  ShieldCheck,
  LogOut,
  KeyRound,
  Landmark,
  ExternalLink,
  Search,
  Filter,
  FileText,
  Send,
  AlertCircle,
  Calendar,
  UserCheck,
  RefreshCw,
  Award,
  ArrowUpRight,
  Lock,
  Eye,
  EyeOff,
  Check,
  ChevronRight,
} from 'lucide-react';
import { apiClient } from '../../lib/api';
import {
  AdminUser,
  CompanyContact,
  AgentCallReport,
  ReferrerPayout,
  CallCentrePolicySettings,
  CallOutcomeOption,
  MandatoryQuestion1Option,
  MandatoryQuestion2Option,
} from '../../types';

interface StaffPortalProps {
  onNavigate: (path: string) => void;
}

const CALL_OUTCOME_OPTIONS: CallOutcomeOption[] = [
  'Call Answered',
  'No Answer',
  'Number Busy',
  'Wrong Number',
  'Call Back Later',
  'Employer Interested in Paid Ad',
  'Employer Agreed to Paid Advertisement',
  'Payment Pending',
  'Not Interested',
  'Vacancy Already Closed',
];

const MANDATORY_Q1_OPTIONS: MandatoryQuestion1Option[] = [
  'Yes',
  'No',
  'Interested / Pending Decision',
];

const MANDATORY_Q2_OPTIONS: MandatoryQuestion2Option[] = [
  'Yes',
  'No',
  'Requested More Information',
  'Follow-up Required',
];

function maskAccountNumber(accNo?: string | null): string {
  if (!accNo) return 'Not configured';
  const clean = accNo.trim();
  if (clean.length <= 4) return clean;
  return `${'•'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

export const StaffPortal: React.FC<StaffPortalProps> = ({ onNavigate }) => {
  const [agent, setAgent] = useState<AdminUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  // Login state
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dashboard state
  const [loadingDash, setLoadingDash] = useState(false);
  const [assignedContacts, setAssignedContacts] = useState<CompanyContact[]>([]);
  const [callReports, setCallReports] = useState<AgentCallReport[]>([]);
  const [withdrawals, setWithdrawals] = useState<ReferrerPayout[]>([]);
  const [policy, setPolicy] = useState<CallCentrePolicySettings | null>(null);
  const [stats, setStats] = useState<{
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
  } | null>(null);

  const [activeTab, setActiveTab] = useState<'overview' | 'companies' | 'reports' | 'bank_withdrawals'>('overview');
  const [bannerMsg, setBannerMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Filters for Assigned Companies
  const [companySearch, setCompanySearch] = useState('');
  const [companyStatusFilter, setCompanyStatusFilter] = useState<string>('all');

  // Call Report Modal State
  const [selectedContact, setSelectedContact] = useState<CompanyContact | null>(null);
  const [callStatus, setCallStatus] = useState<
    'Completed' | 'No Answer' | 'Busy / Line Engaged' | 'Invalid Number' | 'Follow-up Scheduled'
  >('Completed');
  const [callDuration, setCallDuration] = useState('3 mins');
  const [callOutcome, setCallOutcome] = useState<CallOutcomeOption>('Call Answered');
  const [q1Answer, setQ1Answer] = useState<MandatoryQuestion1Option | ''>('');
  const [q2Answer, setQ2Answer] = useState<MandatoryQuestion2Option | ''>('');
  const [agentComments, setAgentComments] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  // Bank Details & Withdrawal State
  const [editingBank, setEditingBank] = useState(false);
  const [bankName, setBankName] = useState('');
  const [bankBranch, setBankBranch] = useState('');
  const [bankHolder, setBankHolder] = useState('');
  const [bankAccNo, setBankAccNo] = useState('');
  const [savingBank, setSavingBank] = useState(false);
  const [withdrawalAmountInput, setWithdrawalAmountInput] = useState('');
  const [requestingWithdrawal, setRequestingWithdrawal] = useState(false);

  // Password Change Modal
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const loadDashboard = async (agentId: string) => {
    setLoadingDash(true);
    try {
      const data = await apiClient.getCallAgentDashboard(agentId);
      if (data.agent) {
        setAgent(data.agent);
        setBankName(data.agent.bank_name || '');
        setBankBranch(data.agent.bank_branch || data.agent.branch_name || '');
        setBankHolder(data.agent.bank_account_name || data.agent.account_holder || '');
        setBankAccNo(data.agent.bank_account_no || data.agent.account_number || '');
      }
      setAssignedContacts(data.assignedContacts);
      setCallReports(data.callReports);
      setWithdrawals(data.withdrawals);
      setPolicy(data.policy);
      setStats(data.stats);
      if (data.stats.currentAvailableBalanceLkr > 0 && !withdrawalAmountInput) {
        setWithdrawalAmountInput(String(data.stats.currentAvailableBalanceLkr));
      }
    } catch (err: any) {
      setBannerMsg({ type: 'error', text: err?.message || 'Failed to load Call Centre dashboard.' });
    } finally {
      setLoadingDash(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    apiClient
      .getCallAgentMe()
      .then(({ user }) => {
        if (!mounted) return;
        if (user) {
          setAgent(user);
          loadDashboard(user.id);
        }
      })
      .catch((err: any) => {
        console.error('Call agent session check failed:', err);
        if (mounted) {
          setBannerMsg({
            type: 'error',
            text: err?.message || 'Unable to verify Call Centre session. Please sign in again.',
          });
        }
      })
      .finally(() => {
        if (mounted) {
          setAuthChecking(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      const res = await apiClient.callAgentLogin(usernameInput, passwordInput);
      if (!res.success || !res.user) {
        setLoginError(res.error || 'Invalid credentials.');
      } else {
        setAgent(res.user);
        setPasswordInput('');
        await loadDashboard(res.user.id);
      }
    } catch (err: any) {
      setLoginError(err?.message || 'Login failed.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await apiClient.callAgentLogout();
    setAgent(null);
    setStats(null);
    setAssignedContacts([]);
    setCallReports([]);
    setWithdrawals([]);
  };

  const openCallReportModal = (contact: CompanyContact) => {
    setSelectedContact(contact);
    setCallStatus('Completed');
    setCallDuration('3 mins');
    setCallOutcome(contact.latest_call_outcome || 'Call Answered');
    setQ1Answer(contact.latest_q1_answer || '');
    setQ2Answer(contact.latest_q2_answer || '');
    setAgentComments('');
    setFollowUpDate('');
  };

  const handleSubmitCallReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agent || !selectedContact) return;
    if (!q1Answer || !q2Answer) {
      setBannerMsg({
        type: 'error',
        text: 'Please answer both Mandatory Question 1 and Mandatory Question 2 before submitting the call report.',
      });
      return;
    }

    setSubmittingReport(true);
    setBannerMsg(null);
    try {
      const res = await apiClient.submitAgentCallReport({
        agent_id: agent.id,
        contact_id: selectedContact.id,
        call_status: callStatus,
        call_duration: callDuration,
        call_outcome: callOutcome,
        mandatory_q1_accepted_paid_ad: q1Answer,
        mandatory_q2_willing_to_publish_paid_ad: q2Answer,
        agent_comments: agentComments,
        follow_up_date: followUpDate || null,
      });

      if (!res.success) {
        setBannerMsg({ type: 'error', text: res.error || 'Failed to submit call report.' });
      } else {
        setBannerMsg({
          type: 'success',
          text: `Call report saved for ${selectedContact.company_name}. Note: Paid Ad conversions are credited once verified by Admin.`,
        });
        setSelectedContact(null);
        await loadDashboard(agent.id);
      }
    } finally {
      setSubmittingReport(false);
    }
  };

  const handleSaveBankDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agent) return;
    setSavingBank(true);
    setBannerMsg(null);
    try {
      const res = await apiClient.updateCallAgentBankDetails(agent.id, {
        bank_name: bankName,
        bank_branch: bankBranch,
        bank_account_name: bankHolder,
        bank_account_no: bankAccNo,
      });
      if (!res.success) {
        setBannerMsg({ type: 'error', text: res.error || 'Failed to save bank details.' });
      } else {
        setBannerMsg({ type: 'success', text: 'Your official bank account details have been saved and logged.' });
        setEditingBank(false);
        await loadDashboard(agent.id);
      }
    } finally {
      setSavingBank(false);
    }
  };

  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agent) return;
    const amount = Number(withdrawalAmountInput);
    setRequestingWithdrawal(true);
    setBannerMsg(null);
    try {
      const res = await apiClient.requestUserWithdrawal({
        userId: agent.id,
        userRole: 'call_agent',
        amountLkr: amount,
      });
      if (!res.success) {
        setBannerMsg({ type: 'error', text: res.error || 'Unable to submit withdrawal request.' });
      } else {
        setBannerMsg({
          type: 'success',
          text: `Withdrawal request for Rs. ${amount.toLocaleString()} submitted! The requested balance is now locked pending Admin review.`,
        });
        await loadDashboard(agent.id);
      }
    } finally {
      setRequestingWithdrawal(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agent) return;
    if (newPassword !== confirmNewPassword) {
      setBannerMsg({ type: 'error', text: 'New password and confirmation do not match.' });
      return;
    }
    setChangingPassword(true);
    setBannerMsg(null);
    try {
      const res = await apiClient.changeCallAgentPassword(agent.id, currentPassword, newPassword);
      if (!res.success) {
        setBannerMsg({ type: 'error', text: res.error || 'Failed to update password.' });
      } else {
        setBannerMsg({ type: 'success', text: 'Your password has been updated.' });
        setShowPasswordModal(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
      }
    } finally {
      setChangingPassword(false);
    }
  };

  const filteredContacts = useMemo(() => {
    return assignedContacts.filter((c) => {
      if (companyStatusFilter !== 'all' && c.assignment_status !== companyStatusFilter) {
        return false;
      }
      if (companySearch.trim()) {
        const q = companySearch.toLowerCase().trim();
        const hay = `${c.company_name} ${c.employer_contact_person || ''} ${c.contact_number} ${c.vacancy_title}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assignedContacts, companySearch, companyStatusFilter]);

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">
        <div className="flex items-center gap-3">
          <RefreshCw className="w-5 h-5 animate-spin text-blue-400" />
          <span className="text-sm font-medium tracking-wide">Loading Call Centre Agent Portal (/staff001)...</span>
        </div>
      </div>
    );
  }

  // ============================================================================
  // LOGIN VIEW (/staff001)
  // ============================================================================
  if (!agent) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between p-4 sm:p-8">
        <div className="max-w-6xl w-full mx-auto flex items-center justify-between">
          <button
            onClick={() => onNavigate('/')}
            className="flex items-center gap-2.5 text-left group"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center font-black text-white shadow-lg shadow-blue-600/30">
              JS
            </div>
            <div>
              <span className="font-bold text-lg text-white tracking-tight block leading-none">
                Jobsmart<span className="text-blue-400">.lk</span>
              </span>
              <span className="text-[11px] text-slate-400 uppercase tracking-widest font-semibold">
                Staff Portal · /staff001
              </span>
            </div>
          </button>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300">
            <Lock className="w-3.5 h-3.5 text-blue-400" /> Authorized Call Centre Staff Only
          </span>
        </div>

        <div className="max-w-md w-full mx-auto my-10 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl">
          <div className="w-12 h-12 rounded-xl bg-blue-600/15 border border-blue-500/30 flex items-center justify-center text-blue-400 mb-5">
            <PhoneCall className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Call Centre Agent Login
          </h1>
          <p className="text-sm text-slate-400 mt-1.5">
            Sign in with your assigned Agent ID or Username to access your assigned company contacts and call reporting workspace.
          </p>

          {loginError && (
            <div className="mt-4 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                Agent Username or Email
              </label>
              <input
                type="text"
                required
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="e.g. agent_username"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold text-sm transition flex items-center justify-center gap-2 shadow-lg shadow-blue-600/25"
            >
              {loginLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Authenticating...
                </>
              ) : (
                <>
                  Sign In to Staff Portal <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-800/80 text-xs text-slate-400 space-y-1.5">
            <p className="font-semibold text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Strict Access Control Policy
            </p>
            <p>
              Call Centre Agents cannot self-register. Accounts and credentials are provisioned exclusively by the Jobsmart.lk Super Admin.
            </p>
          </div>
        </div>

        <div className="text-center text-xs text-slate-500">
          © {new Date().getFullYear()} Jobsmart.lk · Call Centre Management System (/staff001)
        </div>
      </div>
    );
  }

  const conversionProgressPct = stats
    ? Math.min(100, Math.round((stats.successfulPaidConversions / Math.max(1, stats.requiredConversions)) * 100))
    : 0;
  const serviceDaysProgressPct = stats
    ? Math.min(100, Math.round((stats.completedServiceDays / Math.max(1, stats.requiredServiceDays)) * 100))
    : 0;

  // ============================================================================
  // AUTHENTICATED AGENT DASHBOARD (/staff001)
  // ============================================================================
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center font-black text-white">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base tracking-tight">Jobsmart.lk Call Centre Portal</span>
                <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-400/30">
                  {agent.agent_code || 'CCA-STAFF'}
                </span>
                <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  {(agent.account_status || 'active').toUpperCase()}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Agent: <strong className="text-slate-200">{agent.full_name}</strong> (@{agent.username})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => loadDashboard(agent.id)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingDash ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button
              onClick={() => setShowPasswordModal(true)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center gap-1.5"
            >
              <KeyRound className="w-3.5 h-3.5" /> Change Password
            </button>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/30 text-xs font-semibold flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto border-t border-slate-800/80">
          {[
            { id: 'overview', label: 'Dashboard & Eligibility', icon: TrendingUp },
            {
              id: 'companies',
              label: `Assigned Companies (${stats?.totalAssignedCompanies ?? 0})`,
              icon: Building2,
            },
            {
              id: 'reports',
              label: `Call Reports & History (${stats?.totalCallsMade ?? 0})`,
              icon: FileText,
            },
            { id: 'bank_withdrawals', label: 'Bank Account & Withdrawals', icon: Wallet },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap flex items-center gap-2 transition ${
                  active
                    ? 'border-blue-500 text-white bg-slate-800/60'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 flex-1 space-y-6">
        {bannerMsg && (
          <div
            className={`p-4 rounded-xl border text-sm flex items-center justify-between gap-3 ${
              bannerMsg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {bannerMsg.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />
              )}
              <span>{bannerMsg.text}</span>
            </div>
            <button
              onClick={() => setBannerMsg(null)}
              className="text-xs font-semibold underline opacity-75 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* ====================================================================
            TAB 1: OVERVIEW & PAYMENT ELIGIBILITY PROGRESS
        ==================================================================== */}
        {activeTab === 'overview' && stats && (
          <div className="space-y-6">
            {/* Agent Identity & Balance Banner */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                      Official Call Centre Agent Profile
                    </span>
                    <h2 className="text-2xl font-bold text-slate-900 mt-1">{agent.full_name}</h2>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-600">
                      <span>
                        Agent ID: <strong className="text-slate-900">{agent.agent_code || 'CCA-001'}</strong>
                      </span>
                      <span>•</span>
                      <span>
                        Account Status:{' '}
                        <strong className="text-emerald-700 uppercase">
                          {agent.account_status || 'Active'}
                        </strong>
                      </span>
                      <span>•</span>
                      <span>
                        First Contact Assigned:{' '}
                        <strong className="text-slate-900">
                          {agent.first_assigned_at
                            ? new Date(agent.first_assigned_at).toLocaleDateString()
                            : 'Awaiting first assignment'}
                        </strong>
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveTab('companies')}
                    className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2 shadow-sm"
                  >
                    <PhoneCall className="w-4 h-4" /> Start Calling Assigned Companies
                  </button>
                </div>

                {/* KPI Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 mt-6">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <span className="text-xs text-slate-500 block">Total Assigned Companies</span>
                    <span className="text-2xl font-bold text-slate-900 mt-1 block">
                      {stats.totalAssignedCompanies}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <span className="text-xs text-slate-500 block">Total Calls Made</span>
                    <span className="text-2xl font-bold text-blue-600 mt-1 block">
                      {stats.totalCallsMade}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80">
                    <span className="text-xs text-amber-800 block">Pending Calls</span>
                    <span className="text-2xl font-bold text-amber-700 mt-1 block">
                      {stats.pendingCalls}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
                    <span className="text-xs text-emerald-800 block">Confirmed Paid Ad Conversions</span>
                    <span className="text-2xl font-bold text-emerald-700 mt-1 block">
                      {stats.successfulPaidConversions}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <span className="text-xs text-slate-500 block">Failed / Not Interested</span>
                    <span className="text-xl font-bold text-slate-700 mt-1 block">
                      {stats.failedOrNotInterestedCalls}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <span className="text-xs text-slate-500 block">Follow-up Scheduled</span>
                    <span className="text-xl font-bold text-indigo-600 mt-1 block">
                      {stats.followUpCalls}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <span className="text-xs text-slate-500 block">Monthly Calls (This Month)</span>
                    <span className="text-xl font-bold text-slate-900 mt-1 block">
                      {stats.monthlyCallsCount}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                    <span className="text-xs text-slate-500 block">Monthly Conversions</span>
                    <span className="text-xl font-bold text-emerald-600 mt-1 block">
                      {stats.monthlyConversionsCount}
                    </span>
                  </div>
                </div>
              </div>

              {/* Balance & Eligibility Summary Card */}
              <div className="bg-slate-900 text-white rounded-2xl p-6 flex flex-col justify-between shadow-sm">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider font-semibold text-slate-400">
                      Current Available Balance
                    </span>
                    <Wallet className="w-5 h-5 text-blue-400" />
                  </div>
                  <div className="text-3xl font-black text-white mt-2">
                    Rs. {stats.currentAvailableBalanceLkr.toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                  </div>
                  <div className="mt-2">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md ${
                        stats.paymentEligibilityStatus === 'Eligible'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : stats.paymentEligibilityStatus === 'Eligible (Pending Admin Confirmation)'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : 'bg-slate-800 text-slate-300 border border-slate-700'
                      }`}
                    >
                      <Award className="w-3.5 h-3.5" />
                      Payment Eligibility: {stats.paymentEligibilityStatus}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-3 leading-relaxed">
                    Your balance remains <strong className="text-white">Rs. 0.00</strong> until you complete at least{' '}
                    <strong className="text-white">{stats.requiredConversions} Admin-confirmed Paid Ad conversions</strong> and{' '}
                    <strong className="text-white">1 full month ({stats.requiredServiceDays} days)</strong> of active service, confirmed by the Super Admin.
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800 space-y-2 text-xs">
                  <div className="flex justify-between text-slate-400">
                    <span>Approved Performance Earnings:</span>
                    <span className="font-semibold text-white">Rs. {stats.approvedEarningsLkr.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Locked in Active Withdrawals:</span>
                    <span className="font-semibold text-amber-300">Rs. {stats.lockedWithdrawalLkr.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Total Paid Out:</span>
                    <span className="font-semibold text-emerald-300">Rs. {stats.totalWithdrawnLkr.toLocaleString()}</span>
                  </div>
                  <button
                    onClick={() => setActiveTab('bank_withdrawals')}
                    className="w-full mt-3 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs transition"
                  >
                    Manage Bank Account & Withdrawals
                  </button>
                </div>
              </div>
            </div>

            {/* Payment Eligibility Progress Section (Explicit Prompt Requirement) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Payment Eligibility Progress</h3>
                  <p className="text-xs text-slate-500">
                    Both conditions below must be satisfied and verified by the Super Admin before monthly performance payout eligibility is unlocked.
                  </p>
                </div>
                {stats.pendingConversionVerifications > 0 && (
                  <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                    {stats.pendingConversionVerifications} Call Report(s) Awaiting Admin Payment Verification
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Condition 1: 30 Conversions */}
                <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold text-slate-900">
                      Condition 1: Confirmed Paid Ad Conversions
                    </span>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-blue-100 text-blue-800">
                      {stats.successfulPaidConversions} / {stats.requiredConversions}
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden my-3">
                    <div
                      className="h-full bg-blue-600 transition-all duration-500"
                      style={{ width: `${conversionProgressPct}%` }}
                    />
                  </div>
                  <ul className="text-xs text-slate-600 space-y-1.5 mt-3">
                    <li className="flex justify-between">
                      <span>Required successful paid ad conversions:</span>
                      <strong className="text-slate-900">{stats.requiredConversions}</strong>
                    </li>
                    <li className="flex justify-between">
                      <span>Completed successful conversions (Admin-verified):</span>
                      <strong className="text-emerald-700">{stats.successfulPaidConversions}</strong>
                    </li>
                    <li className="flex justify-between">
                      <span>Remaining conversions:</span>
                      <strong className="text-amber-700">{stats.remainingConversions}</strong>
                    </li>
                  </ul>
                </div>

                {/* Condition 2: 1 Month Service Period */}
                <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold text-slate-900">
                      Condition 2: Minimum 1-Month Active Service Period
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded ${
                        stats.servicePeriodCompleted
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {stats.servicePeriodCompleted ? 'Completed' : 'Pending'}
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden my-3">
                    <div
                      className="h-full bg-emerald-600 transition-all duration-500"
                      style={{ width: `${serviceDaysProgressPct}%` }}
                    />
                  </div>
                  <ul className="text-xs text-slate-600 space-y-1.5 mt-3">
                    <li className="flex justify-between">
                      <span>Required service period:</span>
                      <strong className="text-slate-900">1 month ({stats.requiredServiceDays} days)</strong>
                    </li>
                    <li className="flex justify-between">
                      <span>Completed service days since first assignment:</span>
                      <strong className="text-slate-900">{stats.completedServiceDays} day(s)</strong>
                    </li>
                    <li className="flex justify-between">
                      <span>Service period status:</span>
                      <strong className={stats.servicePeriodCompleted ? 'text-emerald-700' : 'text-amber-700'}>
                        {stats.servicePeriodCompleted ? 'Completed' : 'Pending'}
                      </strong>
                    </li>
                    <li className="flex justify-between">
                      <span>Payment eligibility:</span>
                      <strong
                        className={
                          stats.paymentEligibilityStatus === 'Eligible'
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }
                      >
                        {stats.paymentEligibilityStatus}
                      </strong>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            TAB 2: ASSIGNED COMPANIES & QUICK CALLING
        ==================================================================== */}
        {activeTab === 'companies' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">My Assigned Company Contacts</h2>
                <p className="text-xs text-slate-500">
                  Tap a phone number to call on mobile, or click &ldquo;Submit Call Report&rdquo; after speaking with the employer.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={companySearch}
                    onChange={(e) => setCompanySearch(e.target.value)}
                    placeholder="Search company, phone, vacancy..."
                    className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
                <select
                  value={companyStatusFilter}
                  onChange={(e) => setCompanyStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white focus:outline-none focus:border-blue-500"
                >
                  <option value="all">All Statuses ({assignedContacts.length})</option>
                  <option value="assigned">Pending Call</option>
                  <option value="called">Called</option>
                  <option value="follow_up">Follow-up Needed</option>
                  <option value="converted_paid_ad">Confirmed Paid Ad Conversion</option>
                  <option value="not_interested">Not Interested / Closed</option>
                </select>
              </div>
            </div>

            {filteredContacts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
                <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <h3 className="text-base font-bold text-slate-800">No Assigned Companies Found</h3>
                <p className="text-xs text-slate-500 mt-1">
                  When the Super Admin assigns or auto-distributes company contacts to your account, they will appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredContacts.map((contact) => {
                  const contactReports = callReports.filter((r) => r.contact_id === contact.id);
                  return (
                    <div
                      key={contact.id}
                      className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-600">
                              {contact.contact_source}
                            </span>
                            <h3 className="text-base font-bold text-slate-900 mt-0.5">
                              {contact.company_name}
                            </h3>
                            <p className="text-xs font-medium text-slate-600 mt-0.5">
                              Vacancy: <strong className="text-slate-900">{contact.vacancy_title}</strong>
                            </p>
                          </div>
                          <span
                            className={`text-[11px] font-bold px-2.5 py-1 rounded-md uppercase ${
                              contact.conversion_confirmed_by_admin
                                ? 'bg-emerald-100 text-emerald-800'
                                : contact.assignment_status === 'follow_up'
                                ? 'bg-amber-100 text-amber-800'
                                : contact.assignment_status === 'not_interested'
                                ? 'bg-red-100 text-red-700'
                                : contact.assignment_status === 'called'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {contact.conversion_confirmed_by_admin
                              ? 'Confirmed Paid Conversion'
                              : contact.assignment_status.replace(/_/g, ' ')}
                          </span>
                        </div>

                        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600 bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                          <div>
                            <span className="text-slate-400 block">Contact Person:</span>
                            <strong className="text-slate-800">
                              {contact.employer_contact_person || 'HR / Hiring Manager'}
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Phone Number (Tap to Call):</span>
                            <a
                              href={`tel:${contact.contact_number}`}
                              className="font-bold text-blue-600 hover:underline inline-flex items-center gap-1"
                            >
                              <PhoneCall className="w-3.5 h-3.5" /> {contact.contact_number}
                            </a>
                          </div>
                          {contact.email_address && (
                            <div>
                              <span className="text-slate-400 block">Email:</span>
                              <span className="text-slate-800">{contact.email_address}</span>
                            </div>
                          )}
                          <div>
                            <span className="text-slate-400 block">Assigned Date:</span>
                            <span className="text-slate-800">
                              {contact.assigned_at
                                ? new Date(contact.assigned_at).toLocaleDateString()
                                : new Date(contact.date_added).toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                        {contact.latest_call_outcome && (
                          <div className="mt-3 text-xs text-slate-600 space-y-1">
                            <div>
                              Latest Call Outcome:{' '}
                              <strong className="text-slate-900">{contact.latest_call_outcome}</strong>
                            </div>
                            <div className="flex flex-wrap gap-2 text-[11px]">
                              {contact.latest_q1_answer && (
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                  Q1 (Accepted Paid Ad): <strong>{contact.latest_q1_answer}</strong>
                                </span>
                              )}
                              {contact.latest_q2_answer && (
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                  Q2 (Willing to Publish): <strong>{contact.latest_q2_answer}</strong>
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                        <div className="flex items-center gap-2">
                          <a
                            href={`tel:${contact.contact_number}`}
                            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <PhoneCall className="w-3.5 h-3.5" /> Call Now
                          </a>
                          {contact.related_vacancy_url && (
                            <a
                              href={contact.related_vacancy_url}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              Vacancy <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>

                        <button
                          onClick={() => openCallReportModal(contact)}
                          className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <FileText className="w-3.5 h-3.5" /> Submit Call Report ({contactReports.length})
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ====================================================================
            TAB 3: CALL REPORTS & HISTORY
        ==================================================================== */}
        {activeTab === 'reports' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">My Submitted Call Reports & Admin Feedback</h2>
              <p className="text-xs text-slate-500">
                Complete audit log of your employer calls, mandatory Question 1 & Question 2 responses, and Admin conversion verification status.
              </p>
            </div>

            {callReports.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-sm">
                You have not submitted any call reports yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase">
                      <th className="py-3 px-3">Date / Time</th>
                      <th className="py-3 px-3">Company & Vacancy</th>
                      <th className="py-3 px-3">Call Outcome</th>
                      <th className="py-3 px-3">Q1: Accepted Paid Ad?</th>
                      <th className="py-3 px-3">Q2: Willing to Publish?</th>
                      <th className="py-3 px-3">Comments & Admin Feedback</th>
                      <th className="py-3 px-3">Admin Verification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {callReports.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                          {new Date(r.call_date_time || r.created_at).toLocaleString()}
                          {r.call_duration && (
                            <span className="block text-[11px] text-slate-400">{r.call_duration}</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <strong className="text-slate-900 block">{r.company_name}</strong>
                          <span className="text-slate-500">{r.vacancy_title}</span>
                          <span className="block text-blue-600 font-mono">{r.contact_number}</span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-semibold text-slate-800">{r.call_outcome}</span>
                          <span className="block text-[11px] text-slate-400">{r.call_status}</span>
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-800">
                          {r.mandatory_q1_accepted_paid_ad}
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-800">
                          {r.mandatory_q2_willing_to_publish_paid_ad}
                        </td>
                        <td className="py-3 px-3 max-w-xs">
                          <p className="text-slate-700">{r.agent_comments || '—'}</p>
                          {r.follow_up_date && (
                            <span className="text-[11px] text-indigo-600 font-semibold block mt-1">
                              Follow-up: {r.follow_up_date}
                            </span>
                          )}
                          {r.admin_feedback && (
                            <div className="mt-1.5 p-2 rounded bg-blue-50 border border-blue-200 text-blue-900 text-[11px]">
                              <strong>Admin Feedback:</strong> {r.admin_feedback}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex px-2.5 py-1 rounded-md font-bold text-[11px] uppercase ${
                              r.conversion_status === 'confirmed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : r.conversion_status === 'pending_admin_verification'
                                ? 'bg-amber-100 text-amber-800'
                                : r.conversion_status === 'rejected'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {r.conversion_status.replace(/_/g, ' ')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ====================================================================
            TAB 4: BANK ACCOUNT DETAILS & WITHDRAWALS
        ==================================================================== */}
        {activeTab === 'bank_withdrawals' && stats && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Bank Account Details Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Landmark className="w-5 h-5 text-blue-600" />
                  <h2 className="text-lg font-bold text-slate-900">Official Bank Account Details</h2>
                </div>
                {!editingBank && (
                  <button
                    onClick={() => setEditingBank(true)}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    {agent.bank_name ? 'Edit Bank Details' : 'Add Bank Details'}
                  </button>
                )}
              </div>

              {!editingBank && agent.bank_name ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Bank Name:</span>
                    <strong className="text-slate-900">{agent.bank_name}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Branch Name / Code:</span>
                    <strong className="text-slate-900">{agent.bank_branch || agent.branch_name}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Account Holder Name:</span>
                    <strong className="text-slate-900">{agent.bank_account_name || agent.account_holder}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Account Number (Masked):</span>
                    <strong className="font-mono text-slate-900">
                      {maskAccountNumber(agent.bank_account_no || agent.account_number)}
                    </strong>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveBankDetails} className="space-y-3.5 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Bank Name *</label>
                    <input
                      type="text"
                      required
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="e.g. Commercial Bank / Bank of Ceylon / Sampath Bank"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Branch Name / Branch Code *</label>
                    <input
                      type="text"
                      required
                      value={bankBranch}
                      onChange={(e) => setBankBranch(e.target.value)}
                      placeholder="e.g. Colombo Fort (001)"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Account Holder Name *</label>
                    <input
                      type="text"
                      required
                      value={bankHolder}
                      onChange={(e) => setBankHolder(e.target.value)}
                      placeholder="Full name as shown on bank passbook"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Account Number *</label>
                    <input
                      type="text"
                      required
                      value={bankAccNo}
                      onChange={(e) => setBankAccNo(e.target.value)}
                      placeholder="Enter account number"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                    />
                  </div>
                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="submit"
                      disabled={savingBank}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                    >
                      {savingBank ? 'Saving...' : 'Save Bank Account'}
                    </button>
                    {agent.bank_name && (
                      <button
                        type="button"
                        onClick={() => setEditingBank(false)}
                        className="px-3 py-2 rounded-xl border border-slate-200 text-slate-600"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              )}

              {/* Request Withdrawal Form */}
              <div className="pt-4 border-t border-slate-200">
                <h3 className="text-sm font-bold text-slate-900 mb-1">Submit a Withdrawal Request</h3>
                <p className="text-xs text-slate-500 mb-3">
                  Minimum withdrawal: <strong>Rs. {(policy?.min_withdrawal_lkr || 500).toLocaleString()}</strong>. Requested funds are immediately reserved so duplicate requests cannot be created.
                </p>

                <form onSubmit={handleRequestWithdrawal} className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="number"
                    min={policy?.min_withdrawal_lkr || 500}
                    max={ Math.max(policy?.min_withdrawal_lkr || 500, stats.currentAvailableBalanceLkr) }
                    value={withdrawalAmountInput}
                    onChange={(e) => setWithdrawalAmountInput(e.target.value)}
                    placeholder="Amount in LKR"
                    disabled={stats.paymentEligibilityStatus !== 'Eligible' || stats.currentAvailableBalanceLkr <= 0}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold w-44 disabled:bg-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={
                      requestingWithdrawal ||
                      stats.paymentEligibilityStatus !== 'Eligible' ||
                      stats.currentAvailableBalanceLkr < (policy?.min_withdrawal_lkr || 500)
                    }
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-semibold"
                  >
                    {requestingWithdrawal ? 'Submitting...' : 'Request Withdrawal'}
                  </button>
                </form>
              </div>
            </div>

            {/* Withdrawal History */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Withdrawal History</h2>
              {withdrawals.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">No withdrawal requests submitted yet.</p>
              ) : (
                <div className="space-y-3">
                  {withdrawals.map((w) => (
                    <div
                      key={w.id}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="font-bold text-slate-900 text-sm">
                          Rs. {w.amount_lkr.toLocaleString()}
                        </div>
                        <div className="text-slate-500">
                          {w.bank_name} ({w.bank_branch || w.branch_name}) · {maskAccountNumber(w.bank_account_no || w.account_number)}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Requested: {new Date(w.requested_at).toLocaleString()}
                        </div>
                        {w.payment_reference && (
                          <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                            Payment Ref: {w.payment_reference}
                          </div>
                        )}
                        {(w.admin_notes || w.notes) && (
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            Note: {w.admin_notes || w.notes}
                          </div>
                        )}
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-md font-bold uppercase text-[11px] ${
                          w.status === 'paid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : w.status === 'rejected'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {w.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ======================================================================
          MODAL: SUBMIT CALL REPORT (WITH MANDATORY QUESTIONS 1 & 2)
      ====================================================================== */}
      {selectedContact && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 my-8">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  Call Report Submission
                </span>
                <h3 className="text-lg font-bold text-slate-900">{selectedContact.company_name}</h3>
                <p className="text-xs text-slate-500">
                  Vacancy: <strong>{selectedContact.vacancy_title}</strong> · Phone:{' '}
                  <strong className="text-blue-600">{selectedContact.contact_number}</strong>
                </p>
              </div>
              <button
                onClick={() => setSelectedContact(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitCallReport} className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Call Status *</label>
                  <select
                    value={callStatus}
                    onChange={(e) => setCallStatus(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="Completed">Completed</option>
                    <option value="No Answer">No Answer</option>
                    <option value="Busy / Line Engaged">Busy / Line Engaged</option>
                    <option value="Invalid Number">Invalid Number</option>
                    <option value="Follow-up Scheduled">Follow-up Scheduled</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Call Duration</label>
                  <input
                    type="text"
                    value={callDuration}
                    onChange={(e) => setCallDuration(e.target.value)}
                    placeholder="e.g. 4 mins"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Follow-up Date (Optional)</label>
                  <input
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Call Outcome *</label>
                <select
                  value={callOutcome}
                  onChange={(e) => setCallOutcome(e.target.value as CallOutcomeOption)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  {CALL_OUTCOME_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              {/* Mandatory Question 1 */}
              <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
                <label className="block font-bold text-slate-900">
                  Mandatory Question 1: Did the employer accept the paid vacancy advertisement? *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {MANDATORY_Q1_OPTIONS.map((opt) => (
                    <label
                      key={opt}
                      className={`px-3 py-2 rounded-lg border cursor-pointer flex items-center gap-2 font-semibold ${
                        q1Answer === opt
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="mandatory_q1"
                        value={opt}
                        checked={q1Answer === opt}
                        onChange={() => setQ1Answer(opt)}
                        className="sr-only"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Mandatory Question 2 */}
              <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                <label className="block font-bold text-slate-900">
                  Mandatory Question 2: Is the employer willing to publish a paid vacancy advertisement on Jobsmart.lk? *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {MANDATORY_Q2_OPTIONS.map((opt) => (
                    <label
                      key={opt}
                      className={`px-3 py-2 rounded-lg border cursor-pointer flex items-center gap-2 font-semibold ${
                        q2Answer === opt
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="mandatory_q2"
                        value={opt}
                        checked={q2Answer === opt}
                        onChange={() => setQ2Answer(opt)}
                        className="sr-only"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Agent Comments / Conversation Summary / Objection Reason / Payment Promises *
                </label>
                <textarea
                  rows={3}
                  required
                  value={agentComments}
                  onChange={(e) => setAgentComments(e.target.value)}
                  placeholder="Write detailed notes about your conversation with the employer, follow-up date, or payment confirmation details..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedContact(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                >
                  {submittingReport ? 'Submitting Report...' : 'Submit Call Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL: CHANGE PASSWORD
      ====================================================================== */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">Change Agent Password</h3>
            <form onSubmit={handleChangePassword} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Current Password</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Confirm New Password</label>
                <input
                  type="password"
                  required
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold"
                >
                  {changingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
