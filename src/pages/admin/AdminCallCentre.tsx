import React, { useEffect, useState, useMemo } from 'react';
import {
  PhoneCall,
  Users,
  Building2,
  Shuffle,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Edit3,
  Award,
  DollarSign,
  FileText,
  ExternalLink,
  ShieldCheck,
  UserPlus,
  Clock,
} from 'lucide-react';
import { apiClient } from '../../lib/api';
import {
  AdminUser,
  CompanyContact,
  AgentCallReport,
  CallCentrePolicySettings,
} from '../../types';

export const AdminCallCentre: React.FC = () => {
  const [subTab, setSubTab] = useState<'agents' | 'contacts' | 'reports' | 'eligibility'>('contacts');
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [agents, setAgents] = useState<AdminUser[]>([]);
  const [contacts, setContacts] = useState<CompanyContact[]>([]);
  const [reports, setReports] = useState<AgentCallReport[]>([]);
  const [policy, setPolicy] = useState<CallCentrePolicySettings | null>(null);

  // Agent Modal State
  const [showAgentModal, setShowAgentModal] = useState(false);
  const [editingAgentId, setEditingAgentId] = useState<string | undefined>(undefined);
  const [agentUsername, setAgentUsername] = useState('');
  const [agentFullName, setAgentFullName] = useState('');
  const [agentCode, setAgentCode] = useState('');
  const [agentPhone, setAgentPhone] = useState('');
  const [agentPassword, setAgentPassword] = useState('');
  const [agentStatus, setAgentStatus] = useState<'active' | 'deactivated' | 'suspended'>('active');
  const [savingAgent, setSavingAgent] = useState(false);

  // Contact Modal State
  const [showContactModal, setShowContactModal] = useState(false);
  const [editingContactId, setEditingContactId] = useState<string | undefined>(undefined);
  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [vacancyTitle, setVacancyTitle] = useState('');
  const [relatedVacancyUrl, setRelatedVacancyUrl] = useState('');
  const [referrerName, setReferrerName] = useState('');
  const [contactSource, setContactSource] = useState<CompanyContact['contact_source']>('Manual Entry');
  const [adminNotes, setAdminNotes] = useState('');
  const [assignedAgentId, setAssignedAgentId] = useState<string>('');
  const [savingContact, setSavingContact] = useState(false);

  // Contacts Filter & Bulk Selection
  const [contactSearch, setContactSearch] = useState('');
  const [contactAssignmentFilter, setContactAssignmentFilter] = useState('all');
  const [contactAgentFilter, setContactAgentFilter] = useState<string>('all');
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [bulkAssignAgentId, setBulkAssignAgentId] = useState<string>('');
  const [distributing, setDistributing] = useState(false);
  const [syncingVacancies, setSyncingVacancies] = useState(false);

  // Call Reports Filter & Feedback
  const [reportSearch, setReportSearch] = useState('');
  const [reportAgentFilter, setReportAgentFilter] = useState('all');
  const [reportConversionFilter, setReportConversionFilter] = useState('all');
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});

  // Eligibility & Performance Salary Credit Modal
  const [selectedEligibilityAgent, setSelectedEligibilityAgent] = useState<AdminUser | null>(null);
  const [creditEarningsAmount, setCreditEarningsAmount] = useState('');
  const [eligibilityReason, setEligibilityReason] = useState('');
  const [savingEligibility, setSavingEligibility] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [agentsList, contactsList, reportsList, policyData] = await Promise.all([
        apiClient.getCallCentreAgents(),
        apiClient.getCompanyContacts(),
        apiClient.getAgentCallReports(),
        apiClient.getCallCentrePolicy(),
      ]);
      setAgents(agentsList);
      setContacts(contactsList);
      setReports(reportsList);
      setPolicy(policyData);
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to load Call Centre data.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  // Per-agent computed metrics
  const agentMetricsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        assignedCount: number;
        callsCount: number;
        pendingCallsCount: number;
        confirmedConversionsCount: number;
        pendingVerificationCount: number;
        serviceDays: number;
        meetsConditions: boolean;
      }
    >();

    const reqConv = policy?.required_conversions || 30;
    const reqDays = policy?.required_service_days || 30;

    agents.forEach((a) => {
      const myContacts = contacts.filter((c) => c.assigned_agent_id === a.id);
      const myReports = reports.filter((r) => r.agent_id === a.id);
      const calledIds = new Set(myReports.map((r) => r.contact_id));
      const pendingCallsCount = myContacts.filter((c) => !calledIds.has(c.id)).length;

      const confirmedSet = new Set<string>();
      myContacts.forEach((c) => {
        if (c.conversion_confirmed_by_admin) confirmedSet.add(c.id);
      });
      myReports.forEach((r) => {
        if (r.conversion_status === 'confirmed') confirmedSet.add(r.contact_id);
      });

      const earliestIso =
        a.first_assigned_at ||
        myContacts
          .map((c) => c.assigned_at || c.date_added)
          .filter(Boolean)
          .sort()[0] ||
        null;

      let serviceDays = 0;
      if (earliestIso) {
        const ms = new Date(earliestIso).getTime();
        if (!Number.isNaN(ms)) {
          serviceDays = Math.max(0, Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24)));
        }
      }

      const confirmedConversionsCount = confirmedSet.size;
      const meetsConditions = confirmedConversionsCount >= reqConv && serviceDays >= reqDays;

      map.set(a.id, {
        assignedCount: myContacts.length,
        callsCount: myReports.length,
        pendingCallsCount,
        confirmedConversionsCount,
        pendingVerificationCount: myReports.filter((r) => r.conversion_status === 'pending_admin_verification').length,
        serviceDays,
        meetsConditions,
      });
    });

    return map;
  }, [agents, contacts, reports, policy]);

  // Handlers for Agent Creation / Editing
  const openCreateAgent = () => {
    setEditingAgentId(undefined);
    setAgentUsername('');
    setAgentFullName('');
    setAgentCode(`CCA-${String(agents.length + 1).padStart(3, '0')}`);
    setAgentPhone('');
    setAgentPassword('');
    setAgentStatus('active');
    setShowAgentModal(true);
  };

  const openEditAgent = (a: AdminUser) => {
    setEditingAgentId(a.id);
    setAgentUsername(a.username);
    setAgentFullName(a.full_name);
    setAgentCode(a.agent_code || '');
    setAgentPhone(a.phone || '');
    setAgentPassword('');
    setAgentStatus(a.account_status || (a.is_active ? 'active' : 'deactivated'));
    setShowAgentModal(true);
  };

  const handleSaveAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAgent(true);
    setBanner(null);
    try {
      const res = await apiClient.saveCallCentreAgent({
        id: editingAgentId,
        username: agentUsername,
        full_name: agentFullName,
        agent_code: agentCode,
        phone: agentPhone,
        password: agentPassword || undefined,
        account_status: agentStatus,
      });
      if (!res.success) {
        setBanner({ type: 'error', text: res.error || 'Failed to save agent.' });
      } else {
        setBanner({
          type: 'success',
          text: editingAgentId
            ? `Updated Call Centre Agent ${res.agent?.full_name}.`
            : `Created Call Centre Agent ${res.agent?.full_name} (${res.agent?.agent_code}) for /staff001.`,
        });
        setShowAgentModal(false);
        await loadAll();
      }
    } finally {
      setSavingAgent(false);
    }
  };

  const handleToggleAgentStatus = async (agentId: string, status: 'active' | 'deactivated' | 'suspended') => {
    const res = await apiClient.setCallCentreAgentStatus(agentId, status);
    if (res.success) {
      setBanner({ type: 'success', text: `Agent account status set to ${status.toUpperCase()}.` });
      await loadAll();
    } else {
      setBanner({ type: 'error', text: res.error || 'Failed to update status.' });
    }
  };

  const handleDeleteAgent = async (agentId: string, name: string) => {
    const res = await apiClient.deleteCallCentreAgent(agentId);
    if (res.success) {
      setBanner({ type: 'success', text: `Deleted Call Centre Agent ${name}.` });
      await loadAll();
    }
  };

  // Handlers for Company Contacts
  const openAddContact = () => {
    setEditingContactId(undefined);
    setCompanyName('');
    setContactPerson('');
    setContactNumber('');
    setEmailAddress('');
    setVacancyTitle('');
    setRelatedVacancyUrl('');
    setReferrerName('');
    setContactSource('Manual Entry');
    setAdminNotes('');
    setAssignedAgentId('');
    setShowContactModal(true);
  };

  const openEditContact = (c: CompanyContact) => {
    setEditingContactId(c.id);
    setCompanyName(c.company_name);
    setContactPerson(c.employer_contact_person || '');
    setContactNumber(c.contact_number);
    setEmailAddress(c.email_address || '');
    setVacancyTitle(c.vacancy_title);
    setRelatedVacancyUrl(c.related_vacancy_url || '');
    setReferrerName(c.referrer_name || '');
    setContactSource(c.contact_source);
    setAdminNotes(c.admin_notes || '');
    setAssignedAgentId(c.assigned_agent_id || '');
    setShowContactModal(true);
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingContact(true);
    setBanner(null);
    try {
      const selectedAgentObj = agents.find((a) => a.id === assignedAgentId);
      const res = await apiClient.saveCompanyContact({
        id: editingContactId,
        company_name: companyName,
        employer_contact_person: contactPerson || null,
        contact_number: contactNumber,
        email_address: emailAddress || null,
        vacancy_title: vacancyTitle,
        related_vacancy_url: relatedVacancyUrl || null,
        referrer_name: referrerName || null,
        contact_source: contactSource,
        admin_notes: adminNotes || null,
        assigned_agent_id: selectedAgentObj ? selectedAgentObj.id : null,
        assigned_agent_name: selectedAgentObj ? selectedAgentObj.full_name : null,
      });
      if (!res.success) {
        setBanner({ type: 'error', text: res.error || 'Failed to save contact.' });
      } else {
        setBanner({ type: 'success', text: `Saved company contact for ${companyName}.` });
        setShowContactModal(false);
        await loadAll();
      }
    } finally {
      setSavingContact(false);
    }
  };

  const handleSyncFromVacancies = async () => {
    setSyncingVacancies(true);
    setBanner(null);
    try {
      const res = await apiClient.syncCompanyContactsFromVacancies();
      if (!res.success) {
        setBanner({ type: 'error', text: res.error || 'Failed to sync contacts.' });
      } else {
        setBanner({
          type: 'success',
          text:
            res.addedCount > 0
              ? `Synced ${res.addedCount} new employer contacts from Job Vacancies & Ad Requests.`
              : 'All published vacancies and ad requests with phone numbers are already in Company Contacts.',
        });
        await loadAll();
      }
    } finally {
      setSyncingVacancies(false);
    }
  };

  const handleAutoDistribute = async () => {
    setDistributing(true);
    setBanner(null);
    try {
      const res = await apiClient.autoDistributeCompanyContacts('super_admin');
      if (!res.success) {
        setBanner({ type: 'error', text: res.error || 'Auto-distribution failed.' });
      } else {
        setBanner({
          type: 'success',
          text: `Randomly & evenly distributed ${res.distributedCount} unassigned company contacts across ${res.activeAgentsCount} active Call Centre Agent(s)!`,
        });
        await loadAll();
      }
    } finally {
      setDistributing(false);
    }
  };

  const handleBulkAssign = async () => {
    if (selectedContactIds.length === 0) return;
    const res = await apiClient.assignContactsToAgent(
      selectedContactIds,
      bulkAssignAgentId || null,
      'super_admin'
    );
    if (!res.success) {
      setBanner({ type: 'error', text: res.error || 'Bulk assignment failed.' });
    } else {
      setBanner({
        type: 'success',
        text: `Updated assignment for ${res.count} selected company contact(s).`,
      });
      setSelectedContactIds([]);
      await loadAll();
    }
  };

  const handleReviewConversion = async (
    reportId: string,
    status: 'confirmed' | 'rejected' | 'pending_admin_verification' | 'not_converted'
  ) => {
    const res = await apiClient.reviewCallReportAndConversion({
      reportId,
      conversionStatus: status,
      adminFeedback: feedbackDrafts[reportId],
      adminUsername: 'super_admin',
    });
    if (!res.success) {
      setBanner({ type: 'error', text: res.error || 'Failed to update conversion status.' });
    } else {
      setBanner({
        type: 'success',
        text:
          status === 'confirmed'
            ? 'Confirmed Paid Ad Conversion! The agent’s verified conversion counter has been incremented.'
            : `Updated call report conversion status to ${status}.`,
      });
      await loadAll();
    }
  };

  const handleSaveEligibilityAndEarnings = async (e: React.FormEvent, approve: boolean) => {
    e.preventDefault();
    if (!selectedEligibilityAgent) return;
    setSavingEligibility(true);
    setBanner(null);
    try {
      const res = await apiClient.approveAgentEligibilityAndCreditEarnings({
        agentId: selectedEligibilityAgent.id,
        approveEligibility: approve,
        addPerformanceEarningsLkr: Number(creditEarningsAmount || 0),
        reason: eligibilityReason,
        adminUsername: 'super_admin',
      });
      if (!res.success) {
        setBanner({ type: 'error', text: res.error || 'Failed to update eligibility.' });
      } else {
        setBanner({
          type: 'success',
          text: approve
            ? `Confirmed eligibility & credited Rs. ${Number(creditEarningsAmount || 0).toLocaleString()} to ${selectedEligibilityAgent.full_name}.`
            : `Set ${selectedEligibilityAgent.full_name} as Not Eligible (Balance Rs. 0).`,
        });
        setSelectedEligibilityAgent(null);
        setCreditEarningsAmount('');
        setEligibilityReason('');
        await loadAll();
      }
    } finally {
      setSavingEligibility(false);
    }
  };

  const filteredContacts = useMemo(() => {
    return contacts.filter((c) => {
      if (contactAssignmentFilter !== 'all' && c.assignment_status !== contactAssignmentFilter) return false;
      if (contactAgentFilter !== 'all') {
        if (contactAgentFilter === 'unassigned' && c.assigned_agent_id) return false;
        if (contactAgentFilter !== 'unassigned' && c.assigned_agent_id !== contactAgentFilter) return false;
      }
      if (contactSearch.trim()) {
        const q = contactSearch.toLowerCase().trim();
        const hay = `${c.company_name} ${c.employer_contact_person || ''} ${c.contact_number} ${c.vacancy_title} ${c.referrer_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [contacts, contactAssignmentFilter, contactAgentFilter, contactSearch]);

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (reportAgentFilter !== 'all' && r.agent_id !== reportAgentFilter) return false;
      if (reportConversionFilter !== 'all' && r.conversion_status !== reportConversionFilter) return false;
      if (reportSearch.trim()) {
        const q = reportSearch.toLowerCase().trim();
        const hay = `${r.company_name} ${r.contact_number} ${r.vacancy_title} ${r.agent_name} ${r.agent_comments}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reports, reportAgentFilter, reportConversionFilter, reportSearch]);

  const unassignedCount = contacts.filter((c) => !c.assigned_agent_id || c.assignment_status === 'unassigned').length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-400">
            <PhoneCall className="w-4 h-4" /> Call Centre Agent Management System (/staff001)
          </div>
          <h1 className="text-2xl font-bold mt-1">
            Company Contact Distribution, Call Reports & Agent Eligibility Hub
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Manage `/staff001` Call Centre Agent accounts, auto-distribute employer contacts, verify Mandatory Q1/Q2 call reports, and approve 30-conversion + 1-month eligibility.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/staff001"
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-700"
          >
            Open /staff001 Portal <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            onClick={loadAll}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh Hub
          </button>
        </div>
      </div>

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
          <button onClick={() => setBanner(null)} className="text-xs font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          {
            id: 'contacts',
            label: `Company Contacts & Auto-Distribution (${contacts.length})`,
            icon: Building2,
          },
          {
            id: 'agents',
            label: `Call Centre Agents (${agents.length})`,
            icon: Users,
          },
          {
            id: 'reports',
            label: `Call Reports & Conversion Verification (${reports.length})`,
            icon: FileText,
          },
          {
            id: 'eligibility',
            label: 'Agent Eligibility (30 Conversions + 1 Month) & Earnings',
            icon: Award,
          },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id as any)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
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
          SUB-TAB 1: COMPANY CONTACTS & AUTO-DISTRIBUTION
      ====================================================================== */}
      {subTab === 'contacts' && (
        <div className="space-y-4">
          {/* Action Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={openAddContact}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Add Company Contact
              </button>
              <button
                onClick={handleSyncFromVacancies}
                disabled={syncingVacancies}
                className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingVacancies ? 'animate-spin' : ''}`} />
                Sync Contacts from Vacancies & Requests
              </button>
              <button
                onClick={handleAutoDistribute}
                disabled={distributing || unassignedCount === 0}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
              >
                <Shuffle className="w-4 h-4" />
                Auto-Distribute Unassigned Contacts ({unassignedCount})
              </button>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={contactSearch}
                  onChange={(e) => setContactSearch(e.target.value)}
                  placeholder="Search company, phone, vacancy..."
                  className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <select
                value={contactAssignmentFilter}
                onChange={(e) => setContactAssignmentFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="unassigned">Unassigned</option>
                <option value="assigned">Assigned (Pending Call)</option>
                <option value="called">Called</option>
                <option value="follow_up">Follow-up Needed</option>
                <option value="converted_paid_ad">Confirmed Paid Ad Conversion</option>
                <option value="not_interested">Not Interested</option>
              </select>
              <select
                value={contactAgentFilter}
                onChange={(e) => setContactAgentFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="all">All Agents</option>
                <option value="unassigned">Unassigned Only</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.full_name} ({a.agent_code || a.username})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Bulk Assignment Bar */}
          {selectedContactIds.length > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="font-bold text-blue-900">
                {selectedContactIds.length} Company Contact(s) Selected
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={bulkAssignAgentId}
                  onChange={(e) => setBulkAssignAgentId(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-blue-300 bg-white font-semibold"
                >
                  <option value="">-- Unassign Selected --</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      Assign to: {a.full_name} ({a.agent_code})
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleBulkAssign}
                  className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white font-bold"
                >
                  Apply Assignment
                </button>
                <button
                  onClick={() => setSelectedContactIds([])}
                  className="px-3 py-1.5 rounded-lg border border-blue-200 text-blue-800"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Contacts Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {filteredContacts.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-sm">
                No company contacts found. Click &ldquo;Sync Contacts from Vacancies & Requests&rdquo; or &ldquo;Add Company Contact&rdquo; to populate.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                      <th className="py-3 px-3">
                        <input
                          type="checkbox"
                          checked={
                            filteredContacts.length > 0 &&
                            selectedContactIds.length === filteredContacts.length
                          }
                          onChange={(e) =>
                            setSelectedContactIds(
                              e.target.checked ? filteredContacts.map((c) => c.id) : []
                            )
                          }
                        />
                      </th>
                      <th className="py-3 px-3">Company & Contact</th>
                      <th className="py-3 px-3">Vacancy & Source</th>
                      <th className="py-3 px-3">Assigned Agent</th>
                      <th className="py-3 px-3">Status & Latest Call</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredContacts.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3">
                          <input
                            type="checkbox"
                            checked={selectedContactIds.includes(c.id)}
                            onChange={(e) =>
                              setSelectedContactIds((prev) =>
                                e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                              )
                            }
                          />
                        </td>
                        <td className="py-3 px-3">
                          <strong className="text-slate-900 block">{c.company_name}</strong>
                          <span className="font-mono text-blue-600 font-semibold">{c.contact_number}</span>
                          {c.employer_contact_person && (
                            <span className="block text-slate-500">{c.employer_contact_person}</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <strong className="text-slate-800 block">{c.vacancy_title}</strong>
                          <span className="text-[11px] text-slate-500">{c.contact_source}</span>
                          {c.referrer_name && (
                            <span className="block text-[11px] text-indigo-600">
                              Referrer: {c.referrer_name}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <select
                            value={c.assigned_agent_id || ''}
                            onChange={async (e) => {
                              await apiClient.assignContactsToAgent(
                                [c.id],
                                e.target.value || null,
                                'super_admin'
                              );
                              await loadAll();
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                          >
                            <option value="">Unassigned</option>
                            {agents.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.full_name} ({a.agent_code})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded font-bold uppercase text-[11px] ${
                              c.conversion_confirmed_by_admin
                                ? 'bg-emerald-100 text-emerald-800'
                                : c.assignment_status === 'unassigned'
                                ? 'bg-slate-100 text-slate-600'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {c.conversion_confirmed_by_admin
                              ? 'Confirmed Conversion'
                              : c.assignment_status.replace(/_/g, ' ')}
                          </span>
                          {c.latest_call_outcome && (
                            <span className="block text-[11px] text-slate-500 mt-0.5">
                              {c.latest_call_outcome}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right space-x-2">
                          <button
                            onClick={() => openEditContact(c)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                            title="Edit Contact"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={async () => {
                              await apiClient.deleteCompanyContact(c.id);
                              await loadAll();
                            }}
                            className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600"
                            title="Delete Contact"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
          SUB-TAB 2: CALL CENTRE AGENTS MANAGEMENT
      ====================================================================== */}
      {subTab === 'agents' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Call Centre Agent Accounts (/staff001)</h2>
              <p className="text-xs text-slate-500">
                Only Super Admin / Admin can create agent accounts. Agents sign in at <code>/staff001</code> and only see their own assigned companies.
              </p>
            </div>
            <button
              onClick={openCreateAgent}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <UserPlus className="w-4 h-4" /> Create New Call Centre Agent
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {agents.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-sm">
                No Call Centre Agents created yet. Click &ldquo;Create New Call Centre Agent&rdquo; to add your first agent.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                      <th className="py-3 px-3">Agent Name & ID</th>
                      <th className="py-3 px-3">Username & Phone</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Assigned / Calls</th>
                      <th className="py-3 px-3">Confirmed Conversions</th>
                      <th className="py-3 px-3">Service Days</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {agents.map((a) => {
                      const m = agentMetricsMap.get(a.id);
                      const status = a.account_status || (a.is_active ? 'active' : 'deactivated');
                      return (
                        <tr key={a.id} className="hover:bg-slate-50/80">
                          <td className="py-3 px-3">
                            <strong className="text-slate-900 block">{a.full_name}</strong>
                            <span className="font-mono text-[11px] text-blue-600 font-bold">
                              {a.agent_code || 'CCA'}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <span className="font-mono text-slate-800">@{a.username}</span>
                            {a.phone && <span className="block text-slate-500">{a.phone}</span>}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`px-2 py-0.5 rounded font-bold uppercase text-[11px] ${
                                status === 'active'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : status === 'suspended'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-red-100 text-red-700'
                              }`}
                            >
                              {status}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <strong>{m?.assignedCount ?? 0}</strong> assigned ·{' '}
                            <span className="text-blue-600 font-semibold">{m?.callsCount ?? 0} calls</span>
                          </td>
                          <td className="py-3 px-3">
                            <strong className="text-emerald-700">
                              {m?.confirmedConversionsCount ?? 0} / {policy?.required_conversions || 30}
                            </strong>
                          </td>
                          <td className="py-3 px-3">
                            <strong>{m?.serviceDays ?? 0}</strong> / {policy?.required_service_days || 30} days
                          </td>
                          <td className="py-3 px-3 text-right space-x-1.5">
                            <button
                              onClick={() => openEditAgent(a)}
                              className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                            >
                              Edit
                            </button>
                            {status !== 'active' ? (
                              <button
                                onClick={() => handleToggleAgentStatus(a.id, 'active')}
                                className="px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 font-semibold"
                              >
                                Activate
                              </button>
                            ) : (
                              <button
                                onClick={() => handleToggleAgentStatus(a.id, 'suspended')}
                                className="px-2.5 py-1 rounded bg-amber-100 text-amber-800 font-semibold"
                              >
                                Suspend
                              </button>
                            )}
                            <button
                              onClick={() => handleDeleteAgent(a.id, a.full_name)}
                              className="px-2.5 py-1 rounded bg-red-50 text-red-600 font-semibold"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================================
          SUB-TAB 3: CALL REPORTS & CONVERSION VERIFICATION
      ====================================================================== */}
      {subTab === 'reports' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Agent Call Reports & Paid Ad Conversion Verification
              </h2>
              <p className="text-xs text-slate-500">
                Verify employer payment before clicking &ldquo;Confirm Paid Conversion&rdquo;. Agent answers alone never auto-credit conversions.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={reportSearch}
                onChange={(e) => setReportSearch(e.target.value)}
                placeholder="Search company, agent, notes..."
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <select
                value={reportAgentFilter}
                onChange={(e) => setReportAgentFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="all">All Agents</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.full_name} ({a.agent_code})
                  </option>
                ))}
              </select>
              <select
                value={reportConversionFilter}
                onChange={(e) => setReportConversionFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
              >
                <option value="all">All Conversion Statuses</option>
                <option value="pending_admin_verification">Pending Admin Verification</option>
                <option value="confirmed">Confirmed Paid Conversion</option>
                <option value="not_converted">Not Converted</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {filteredReports.length === 0 ? (
              <div className="p-10 text-center text-slate-500 text-sm">
                No call reports match the selected filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                      <th className="py-3 px-3">Date & Agent</th>
                      <th className="py-3 px-3">Company & Vacancy</th>
                      <th className="py-3 px-3">Outcome & Mandatory Q1 / Q2</th>
                      <th className="py-3 px-3">Agent Comments & Admin Feedback</th>
                      <th className="py-3 px-3">Conversion Verification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredReports.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/80">
                        <td className="py-3 px-3 whitespace-nowrap">
                          <strong className="text-slate-900 block">{r.agent_name}</strong>
                          <span className="text-[11px] text-blue-600 font-mono">{r.agent_code}</span>
                          <span className="block text-[11px] text-slate-400">
                            {new Date(r.call_date_time || r.created_at).toLocaleString()}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <strong className="text-slate-900 block">{r.company_name}</strong>
                          <span className="text-slate-600">{r.vacancy_title}</span>
                          <span className="block font-mono text-blue-600">{r.contact_number}</span>
                        </td>
                        <td className="py-3 px-3 space-y-1">
                          <span className="font-bold text-slate-900 block">{r.call_outcome}</span>
                          <span className="inline-block px-2 py-0.5 rounded bg-blue-50 text-blue-800 text-[11px] mr-1">
                            Q1 (Accepted): <strong>{r.mandatory_q1_accepted_paid_ad}</strong>
                          </span>
                          <span className="inline-block px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 text-[11px]">
                            Q2 (Willing): <strong>{r.mandatory_q2_willing_to_publish_paid_ad}</strong>
                          </span>
                        </td>
                        <td className="py-3 px-3 max-w-xs space-y-1.5">
                          <p className="text-slate-700">{r.agent_comments}</p>
                          <input
                            type="text"
                            value={feedbackDrafts[r.id] ?? r.admin_feedback ?? ''}
                            onChange={(e) =>
                              setFeedbackDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))
                            }
                            placeholder="Add Admin feedback for agent..."
                            className="w-full px-2.5 py-1 rounded border border-slate-200 text-[11px]"
                          />
                        </td>
                        <td className="py-3 px-3 space-y-1.5">
                          <div>
                            <span
                              className={`inline-flex px-2 py-0.5 rounded font-bold uppercase text-[11px] ${
                                r.conversion_status === 'confirmed'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : r.conversion_status === 'pending_admin_verification'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {r.conversion_status.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {r.conversion_status !== 'confirmed' && (
                              <button
                                onClick={() => handleReviewConversion(r.id, 'confirmed')}
                                className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]"
                              >
                                Confirm Paid Conversion
                              </button>
                            )}
                            {r.conversion_status !== 'rejected' && (
                              <button
                                onClick={() => handleReviewConversion(r.id, 'rejected')}
                                className="px-2 py-1 rounded bg-red-50 hover:bg-red-100 text-red-700 font-semibold text-[11px]"
                              >
                                Reject
                              </button>
                            )}
                          </div>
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
          SUB-TAB 4: AGENT ELIGIBILITY & PERFORMANCE EARNINGS
      ====================================================================== */}
      {subTab === 'eligibility' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Call Centre Agent Payment Eligibility & Performance Salary Approval
            </h2>
            <p className="text-xs text-slate-500">
              Required by Policy: Minimum <strong>{policy?.required_conversions || 30} Admin-confirmed Paid Ad conversions</strong> AND minimum <strong>{policy?.required_service_days || 30} days (1 full month)</strong> from first contact assignment. Agent balance remains Rs. 0 until confirmed here.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-3 px-3">Agent</th>
                  <th className="py-3 px-3">Confirmed Conversions</th>
                  <th className="py-3 px-3">Active Service Period</th>
                  <th className="py-3 px-3">Eligibility Status</th>
                  <th className="py-3 px-3">Approved Earnings (LKR)</th>
                  <th className="py-3 px-3 text-right">Manage Eligibility & Salary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {agents.map((a) => {
                  const m = agentMetricsMap.get(a.id);
                  return (
                    <tr key={a.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-3">
                        <strong className="text-slate-900 block">{a.full_name}</strong>
                        <span className="font-mono text-blue-600">{a.agent_code}</span>
                      </td>
                      <td className="py-3 px-3">
                        <strong
                          className={
                            (m?.confirmedConversionsCount || 0) >= (policy?.required_conversions || 30)
                              ? 'text-emerald-700'
                              : 'text-slate-800'
                          }
                        >
                          {m?.confirmedConversionsCount || 0} / {policy?.required_conversions || 30}
                        </strong>
                      </td>
                      <td className="py-3 px-3">
                        <strong
                          className={
                            (m?.serviceDays || 0) >= (policy?.required_service_days || 30)
                              ? 'text-emerald-700'
                              : 'text-slate-800'
                          }
                        >
                          {m?.serviceDays || 0} / {policy?.required_service_days || 30} days
                        </strong>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2.5 py-1 rounded font-bold uppercase text-[11px] ${
                            a.eligibility_confirmed_by_admin
                              ? 'bg-emerald-100 text-emerald-800'
                              : m?.meetsConditions
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {a.eligibility_confirmed_by_admin
                            ? 'Eligible (Confirmed)'
                            : m?.meetsConditions
                            ? 'Conditions Met - Pending Admin'
                            : 'Not Eligible (Rs. 0)'}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900">
                        Rs. {(a.eligibility_confirmed_by_admin ? a.approved_earnings_lkr || 0 : 0).toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => {
                            setSelectedEligibilityAgent(a);
                            setCreditEarningsAmount('');
                            setEligibilityReason('');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                        >
                          Approve Eligibility / Credit Salary
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL: CREATE / EDIT CALL CENTRE AGENT
      ====================================================================== */}
      {showAgentModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">
              {editingAgentId ? 'Edit Call Centre Agent' : 'Create Call Centre Agent (/staff001)'}
            </h3>
            <form onSubmit={handleSaveAgent} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={agentFullName}
                  onChange={(e) => setAgentFullName(e.target.value)}
                  placeholder="e.g. Kasun Perera"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Unique Username *</label>
                  <input
                    type="text"
                    required
                    value={agentUsername}
                    onChange={(e) => setAgentUsername(e.target.value)}
                    placeholder="e.g. agent01"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Agent ID Code</label>
                  <input
                    type="text"
                    value={agentCode}
                    onChange={(e) => setAgentCode(e.target.value)}
                    placeholder="CCA-001"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={agentPhone}
                    onChange={(e) => setAgentPhone(e.target.value)}
                    placeholder="077..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Account Status</label>
                  <select
                    value={agentStatus}
                    onChange={(e) => setAgentStatus(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                    <option value="deactivated">Deactivated</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {editingAgentId ? 'Type anything here to email a password reset link' : 'Initial Password (min 8 chars) *'}
                </label>
                <input
                  type="text"
                  required={!editingAgentId}
                  value={agentPassword}
                  onChange={(e) => setAgentPassword(e.target.value)}
                  placeholder="Enter agent login password"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAgentModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAgent}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold"
                >
                  {savingAgent ? 'Saving...' : 'Save Agent Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL: ADD / EDIT COMPANY CONTACT
      ====================================================================== */}
      {showContactModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 my-8">
            <h3 className="text-lg font-bold text-slate-900">
              {editingContactId ? 'Edit Company Contact' : 'Add Company Contact'}
            </h3>
            <form onSubmit={handleSaveContact} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Company Name *</label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Contact Number *</label>
                  <input
                    type="text"
                    required
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Employer Contact Person</label>
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={emailAddress}
                    onChange={(e) => setEmailAddress(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Vacancy Title *</label>
                <input
                  type="text"
                  required
                  value={vacancyTitle}
                  onChange={(e) => setVacancyTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Related Vacancy URL</label>
                  <input
                    type="text"
                    value={relatedVacancyUrl}
                    onChange={(e) => setRelatedVacancyUrl(e.target.value)}
                    placeholder="https://jobsmart.lk/jobs/..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Referrer Name (If applicable)</label>
                  <input
                    type="text"
                    value={referrerName}
                    onChange={(e) => setReferrerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Contact Source</label>
                  <select
                    value={contactSource}
                    onChange={(e) => setContactSource(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="Manual Entry">Manual Entry</option>
                    <option value="Referrer Submission">Referrer Submission</option>
                    <option value="Approved Job Vacancy">Approved Job Vacancy</option>
                    <option value="Employer Ad Request">Employer Ad Request</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assign to Call Centre Agent</label>
                  <select
                    value={assignedAgentId}
                    onChange={(e) => setAssignedAgentId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">-- Unassigned --</option>
                    {agents.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.full_name} ({a.agent_code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Admin Notes</label>
                <textarea
                  rows={2}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowContactModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingContact}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold"
                >
                  {savingContact ? 'Saving...' : 'Save Company Contact'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================================
          MODAL: APPROVE AGENT ELIGIBILITY & CREDIT PERFORMANCE SALARY
      ====================================================================== */}
      {selectedEligibilityAgent && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">
              Eligibility & Performance Salary: {selectedEligibilityAgent.full_name}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Current Approved Earnings:{' '}
              <strong>Rs. {(selectedEligibilityAgent.approved_earnings_lkr || 0).toLocaleString()}</strong>
            </p>
            <form
              onSubmit={(e) => handleSaveEligibilityAndEarnings(e, true)}
              className="mt-4 space-y-3.5 text-xs"
            >
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Add Monthly / Performance Earnings to Agent Balance (LKR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={creditEarningsAmount}
                  onChange={(e) => setCreditEarningsAmount(e.target.value)}
                  placeholder="e.g. 25000"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Mandatory Audit Reason / Note *
                </label>
                <textarea
                  rows={2}
                  required
                  value={eligibilityReason}
                  onChange={(e) => setEligibilityReason(e.target.value)}
                  placeholder="e.g. Completed 30 confirmed Paid Ad conversions and 1-month service period"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="flex flex-wrap justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={(e) => handleSaveEligibilityAndEarnings(e as any, false)}
                  disabled={savingEligibility}
                  className="px-3 py-2 rounded-xl bg-red-50 text-red-700 font-semibold"
                >
                  Set Not Eligible (Rs. 0)
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedEligibilityAgent(null)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEligibility}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold"
                  >
                    {savingEligibility ? 'Saving...' : 'Confirm Eligible & Credit'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
