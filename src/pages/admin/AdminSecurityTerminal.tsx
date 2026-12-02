import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  KeyRound,
  Smartphone,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Lock,
  User,
  Mail,
  Phone,
  Database,
  Eye,
  EyeOff,
  Server,
  Users,
  Briefcase,
  Share2,
  FileText,
  Edit3,
  Plus,
  Trash2,
  HardDrive,
  Cloud,
  Save,
} from 'lucide-react';
import {
  AdminUser,
  DatabaseConnectionStatus,
  ExternalInfrastructureTerminal,
  InfrastructureProviderPreset,
  InfrastructureTerminalsSettings,
  PrimaryFirebaseEditableConfig,
} from '../../types';
import { apiClient } from '../../lib/api';

interface AdminSecurityTerminalProps {
  currentUser: AdminUser;
  onUserUpdated: (updatedUser: AdminUser) => void;
}

export const AdminSecurityTerminal: React.FC<AdminSecurityTerminalProps> = ({
  currentUser,
  onUserUpdated,
}) => {
  const [loading, setLoading] = useState(true);
  // Super Admin Self-Credentials form state
  const [credForm, setCredForm] = useState({
    username: currentUser.username || '',
    email: currentUser.email || '',
    full_name: currentUser.full_name || '',
    phone: currentUser.phone || '',
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: '',
  });
  const [credSaving, setCredSaving] = useState(false);
  const [credError, setCredError] = useState<string | null>(null);
  const [credSuccess, setCredSuccess] = useState<string | null>(null);

  // Super Admin Firebase Credentials & Live Hosted Data state
  const [fbStatus, setFbStatus] = useState<Awaited<
    ReturnType<typeof apiClient.getSuperAdminFirebaseSystemStatus>
  > | null>(null);
  const [fbSyncing, setFbSyncing] = useState(false);
  const [fbSyncMessage, setFbSyncMessage] = useState<string | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Editable Primary Firebase Config & External Storage/DB Terminals state
  const [infraSettings, setInfraSettings] =
    useState<InfrastructureTerminalsSettings | null>(null);
  const [editingPrimaryFb, setEditingPrimaryFb] = useState(false);
  const [primaryFbForm, setPrimaryFbForm] = useState<PrimaryFirebaseEditableConfig>({
    projectId: '',
    appId: '',
    apiKey: '',
    authDomain: '',
    firestoreDatabaseId: '',
    storageBucket: '',
    messagingSenderId: '',
  });
  const [savingPrimaryFb, setSavingPrimaryFb] = useState(false);

  // External Database & Cloud Storage Terminal Modal/Form state
  const [showTerminalForm, setShowTerminalForm] = useState(false);
  const [editingTerminalId, setEditingTerminalId] = useState<string | null>(null);
  const [terminalSaving, setTerminalSaving] = useState(false);
  const [terminalMsg, setTerminalMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [revealTerminalSecretId, setRevealTerminalSecretId] = useState<string | null>(
    null
  );
  const [terminalForm, setTerminalForm] = useState<{
    name: string;
    provider_preset: InfrastructureProviderPreset;
    purpose: 'image_storage' | 'database_replica' | 'hybrid';
    status: 'active' | 'standby' | 'disabled';
    endpoint_url: string;
    region: string;
    bucket_or_project_id: string;
    access_key_id: string;
    secret_access_key: string;
    public_cdn_url: string;
    notes: string;
  }>({
    name: '',
    provider_preset: 'aws_s3',
    purpose: 'image_storage',
    status: 'standby',
    endpoint_url: 'https://s3.ap-south-1.amazonaws.com',
    region: 'ap-south-1',
    bucket_or_project_id: '',
    access_key_id: '',
    secret_access_key: '',
    public_cdn_url: '',
    notes: '',
  });

  const [loadError, setLoadError] = useState<string | null>(null);

  // Panel 05: Backend Database Management & Safe Switching
  const [dbStatus, setDbStatus] = useState<DatabaseConnectionStatus | null>(null);
  const [dbMgmtMsg, setDbMgmtMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [dbTestingRw, setDbTestingRw] = useState(false);
  const [dbRwResult, setDbRwResult] = useState<{ readOk?: boolean; writeOk?: boolean; testedAt?: string; error?: string } | null>(null);
  const [dbValidating, setDbValidating] = useState(false);
  const [dbSwitching, setDbSwitching] = useState(false);
  const [dbBackingUp, setDbBackingUp] = useState(false);
  const [confirmSwitchTarget, setConfirmSwitchTarget] = useState<'primary' | 'replacement' | null>(null);
  const [replacementForm, setReplacementForm] = useState({
    label: 'Replacement Production Firebase DB',
    projectId: '',
    firestoreDatabaseId: '(default)',
    storageBucket: '',
    authDomain: '',
    apiKey: '',
    appId: '',
    messagingSenderId: '',
  });

  const formatSessionAwareError = (msg?: string) => {
    const lower = String(msg || '').toLowerCase();
    if (lower.includes('401') || lower.includes('403') || lower.includes('unauthorized') || lower.includes('session')) {
      return 'Server session token is missing or expired (e.g. after server restart). Please log out and sign back in.';
    }
    return msg || 'Operation failed.';
  };

  const loadSecurityProfile = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [res, sysStatus, infra, dbStatRes] = await Promise.all([
        apiClient.getSuperAdminSecurityProfile(currentUser.id),
        apiClient.getSuperAdminFirebaseSystemStatus(false),
        apiClient.getInfrastructureTerminalsSettings(),
        apiClient.getDatabaseManagementStatus().catch((e: any) => ({
          success: false,
          status: undefined,
          error: e?.message || 'Could not reach backend database manager.',
        })),
      ]);
      if (res.success && res.profile) {
        setCredForm((prev) => ({
          ...prev,
          username: res.profile!.username,
          email: res.profile!.email,
          full_name: res.profile!.full_name,
          phone: res.profile!.phone || '',
        }));
      }
      setFbStatus(sysStatus);
      setInfraSettings(infra);
      if (dbStatRes.success && dbStatRes.status) {
        setDbStatus(dbStatRes.status);
        if (dbStatRes.status.replacementConfig) {
          setReplacementForm({
            label: dbStatRes.status.replacementConfig.label || 'Replacement Firebase DB',
            projectId: dbStatRes.status.replacementConfig.projectId || '',
            firestoreDatabaseId: dbStatRes.status.replacementConfig.firestoreDatabaseId || '(default)',
            storageBucket: dbStatRes.status.replacementConfig.storageBucket || '',
            authDomain: dbStatRes.status.replacementConfig.authDomain || '',
            apiKey: dbStatRes.status.replacementConfig.apiKey || '',
            appId: dbStatRes.status.replacementConfig.appId || '',
            messagingSenderId: dbStatRes.status.replacementConfig.messagingSenderId || '',
          });
        }
      } else if (dbStatRes.error) {
        setDbMgmtMsg({ type: 'error', text: formatSessionAwareError(dbStatRes.error) });
      }
      const activePrimary = infra.primary_firebase_override || sysStatus.credentials;
      setPrimaryFbForm({
        projectId: activePrimary.projectId || sysStatus.credentials.projectId,
        appId: activePrimary.appId || sysStatus.credentials.appId,
        apiKey: activePrimary.apiKey || sysStatus.credentials.apiKey,
        authDomain: activePrimary.authDomain || sysStatus.credentials.authDomain,
        firestoreDatabaseId:
          activePrimary.firestoreDatabaseId || sysStatus.credentials.firestoreDatabaseId,
        storageBucket:
          activePrimary.storageBucket || sysStatus.credentials.storageBucket,
        messagingSenderId:
          activePrimary.messagingSenderId || sysStatus.credentials.messagingSenderId,
      });
    } catch (err: any) {
      console.error('Failed to load Super Admin security profile:', err);
      setLoadError(err?.message || 'Failed to load Super Admin security terminal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSecurityProfile();
  }, [currentUser.id]);

  const handleTestDbRw = async () => {
    setDbTestingRw(true);
    setDbMgmtMsg(null);
    try {
      const res = await apiClient.testDatabaseReadWrite();
      setDbRwResult({
        readOk: res.readOk,
        writeOk: res.writeOk,
        testedAt: res.testedAt || new Date().toISOString(),
        error: res.error,
      });
      if (!res.success) {
        setDbMgmtMsg({ type: 'error', text: formatSessionAwareError(res.error) });
      } else {
        setDbMgmtMsg({ type: 'success', text: 'Live Firestore read & write probe succeeded.' });
      }
    } finally {
      setDbTestingRw(false);
    }
  };

  const handleValidateReplacementDb = async (e: React.FormEvent) => {
    e.preventDefault();
    setDbValidating(true);
    setDbMgmtMsg(null);
    try {
      const res = await apiClient.validateReplacementDatabase(replacementForm);
      if (!res.success) {
        setDbMgmtMsg({ type: 'error', text: formatSessionAwareError(res.error) });
      } else {
        setDbMgmtMsg({ type: 'success', text: res.message || 'Replacement database validated cleanly.' });
        const refreshed = await apiClient.getDatabaseManagementStatus();
        if (refreshed.success && refreshed.status) setDbStatus(refreshed.status);
      }
    } finally {
      setDbValidating(false);
    }
  };

  const handleConfirmSwitchDatabase = async () => {
    if (!confirmSwitchTarget) return;
    setDbSwitching(true);
    setDbMgmtMsg(null);
    try {
      const res = await apiClient.switchActiveDatabase(confirmSwitchTarget, true);
      if (!res.success) {
        setDbMgmtMsg({ type: 'error', text: formatSessionAwareError(res.error) });
      } else {
        setDbMgmtMsg({
          type: 'success',
          text: `Active database switched to ${confirmSwitchTarget.toUpperCase()} target cleanly.`,
        });
        setConfirmSwitchTarget(null);
        const refreshed = await apiClient.getDatabaseManagementStatus();
        if (refreshed.success && refreshed.status) setDbStatus(refreshed.status);
      }
    } finally {
      setDbSwitching(false);
    }
  };

  const handleDownloadDbBackup = async () => {
    setDbBackingUp(true);
    setDbMgmtMsg(null);
    try {
      const res = await apiClient.downloadDatabaseBackup();
      if (!res.success) {
        setDbMgmtMsg({ type: 'error', text: formatSessionAwareError(res.error) });
      } else {
        setDbMgmtMsg({ type: 'success', text: 'Full production Firestore backup JSON downloaded.' });
        const refreshed = await apiClient.getDatabaseManagementStatus();
        if (refreshed.success && refreshed.status) setDbStatus(refreshed.status);
      }
    } finally {
      setDbBackingUp(false);
    }
  };

  const handleCopyField = async (label: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleForceSyncFirebaseData = async () => {
    setFbSyncing(true);
    setFbSyncMessage(null);
    try {
      const [superSync, freshStatus, blogSync, freshInfra] = await Promise.all([
        apiClient.removeLegacyPasswords(currentUser.username),
        apiClient.getSuperAdminFirebaseSystemStatus(true),
        apiClient.syncDraftBlogsFromFirebaseJobs(true),
        apiClient.getInfrastructureTerminalsSettings(),
      ]);
      if (!superSync.success) throw new Error(superSync.error);
      setFbStatus(freshStatus);
      setInfraSettings(freshInfra);
      const draftTotal =
        freshStatus.counts.blogPostsDraft ||
        blogSync.seededCount + blogSync.updatedCount;
      setFbSyncMessage(
        `Live Firebase sync complete: old stored passwords removed from ${superSync.cleanedAccounts.length} accounts, ${freshStatus.counts.jobsTotal} jobs (${freshStatus.counts.jobsPublished} active), ${freshStatus.counts.accountsTotal} accounts, ${freshStatus.counts.referralLinksTotal} referral links, and ${draftTotal} draft blogs synced.`
      );
    } catch (err: any) {
      setFbSyncMessage(
        err?.message || 'Could not complete live Firebase server sync.'
      );
    } finally {
      setFbSyncing(false);
    }
  };

  const handleSavePrimaryFirebaseConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrimaryFb(true);
    setFbSyncMessage(null);
    try {
      const res = await apiClient.savePrimaryFirebaseOverride(
        primaryFbForm,
        currentUser.username
      );
      if (!res.success || !res.settings) {
        throw new Error(res.error || 'Could not save Firebase credentials.');
      }
      setInfraSettings(res.settings);
      setEditingPrimaryFb(false);
      setFbSyncMessage(
        'Primary Firebase credentials saved and persisted in Firestore (settings/infrastructure_terminals).'
      );
    } catch (err: any) {
      setFbSyncMessage(err?.message || 'Failed to save Firebase credentials.');
    } finally {
      setSavingPrimaryFb(false);
    }
  };

  const handleSelectTerminalPreset = (preset: InfrastructureProviderPreset) => {
    if (preset === 'aws_s3') {
      setTerminalForm((prev) => ({
        ...prev,
        provider_preset: 'aws_s3',
        name: prev.name || 'AWS S3 Media & Poster Storage',
        purpose: 'image_storage',
        endpoint_url: 'https://s3.ap-south-1.amazonaws.com',
        region: 'ap-south-1',
      }));
    } else if (preset === 'cloudflare_r2') {
      setTerminalForm((prev) => ({
        ...prev,
        provider_preset: 'cloudflare_r2',
        name: prev.name || 'Cloudflare R2 Object Storage',
        purpose: 'image_storage',
        endpoint_url: 'https://<account_id>.r2.cloudflarestorage.com',
        region: 'auto',
      }));
    } else if (preset === 'secondary_firebase') {
      setTerminalForm((prev) => ({
        ...prev,
        provider_preset: 'secondary_firebase',
        name: prev.name || 'Secondary Firebase / Firestore Backup',
        purpose: 'hybrid',
        endpoint_url: 'https://firestore.googleapis.com',
        region: 'asia-south1',
      }));
    } else {
      setTerminalForm((prev) => ({
        ...prev,
        provider_preset: 'custom',
        name: prev.name || 'Custom Cloud DB / Storage Terminal',
        purpose: 'hybrid',
        endpoint_url: '',
        region: 'global',
      }));
    }
  };

  const handleOpenAddTerminal = (preset: InfrastructureProviderPreset = 'aws_s3') => {
    setEditingTerminalId(null);
    setTerminalMsg(null);
    setTerminalForm({
      name:
        preset === 'aws_s3'
          ? 'AWS S3 Media & Poster Storage'
          : preset === 'cloudflare_r2'
          ? 'Cloudflare R2 Object Storage'
          : preset === 'secondary_firebase'
          ? 'Secondary Firebase / Firestore Cluster'
          : 'Custom Cloud Database / Storage',
      provider_preset: preset,
      purpose: preset === 'secondary_firebase' ? 'hybrid' : 'image_storage',
      status: 'standby',
      endpoint_url:
        preset === 'aws_s3'
          ? 'https://s3.ap-south-1.amazonaws.com'
          : preset === 'cloudflare_r2'
          ? 'https://<account_id>.r2.cloudflarestorage.com'
          : preset === 'secondary_firebase'
          ? 'https://firestore.googleapis.com'
          : '',
      region:
        preset === 'aws_s3'
          ? 'ap-south-1'
          : preset === 'cloudflare_r2'
          ? 'auto'
          : 'asia-south1',
      bucket_or_project_id: '',
      access_key_id: '',
      secret_access_key: '',
      public_cdn_url: '',
      notes: '',
    });
    setShowTerminalForm(true);
  };

  const handleOpenEditTerminal = (term: ExternalInfrastructureTerminal) => {
    setEditingTerminalId(term.id);
    setTerminalMsg(null);
    setTerminalForm({
      name: term.name,
      provider_preset: term.provider_preset,
      purpose: term.purpose,
      status: term.status,
      endpoint_url: term.endpoint_url,
      region: term.region,
      bucket_or_project_id: term.bucket_or_project_id,
      access_key_id: term.access_key_id,
      secret_access_key: term.secret_access_key,
      public_cdn_url: term.public_cdn_url,
      notes: term.notes,
    });
    setShowTerminalForm(true);
  };

  const handleSaveTerminal = async (e: React.FormEvent) => {
    e.preventDefault();
    setTerminalSaving(true);
    setTerminalMsg(null);
    try {
      const res = await apiClient.saveExternalInfrastructureTerminal(
        {
          id: editingTerminalId || undefined,
          ...terminalForm,
        },
        currentUser.username
      );
      if (!res.success || !res.settings) {
        throw new Error(res.error || 'Failed to save infrastructure terminal.');
      }
      setInfraSettings(res.settings);
      setShowTerminalForm(false);
      setEditingTerminalId(null);
      setTerminalMsg({
        type: 'success',
        text: `Terminal "${terminalForm.name}" saved to Firebase (Status: ${terminalForm.status.toUpperCase()}).`,
      });
    } catch (err: any) {
      setTerminalMsg({
        type: 'error',
        text: err?.message || 'Could not save terminal.',
      });
    } finally {
      setTerminalSaving(false);
    }
  };

  const handleQuickStatusChange = async (
    term: ExternalInfrastructureTerminal,
    nextStatus: 'active' | 'standby' | 'disabled'
  ) => {
    setTerminalMsg(null);
    const res = await apiClient.saveExternalInfrastructureTerminal(
      { ...term, status: nextStatus },
      currentUser.username
    );
    if (res.success && res.settings) {
      setInfraSettings(res.settings);
      setTerminalMsg({
        type: 'success',
        text: `Terminal "${term.name}" status updated to ${nextStatus.toUpperCase()}.`,
      });
    }
  };

  const handleDeleteTerminal = async (term: ExternalInfrastructureTerminal) => {
    setTerminalMsg(null);
    const res = await apiClient.deleteExternalInfrastructureTerminal(
      term.id,
      currentUser.username
    );
    if (res.success && res.settings) {
      setInfraSettings(res.settings);
      setTerminalMsg({
        type: 'success',
        text: `Removed external terminal "${term.name}".`,
      });
    }
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredError(null);
    setCredSuccess(null);

    if (!credForm.currentPassword) {
      setCredError('Please enter your current Super Admin password to confirm changes.');
      return;
    }

    if (credForm.newPassword) {
      if (credForm.newPassword.length < 8) {
        setCredError('New password must be at least 8 characters long.');
        return;
      }
      if (credForm.newPassword !== credForm.confirmNewPassword) {
        setCredError('New password and confirmation do not match.');
        return;
      }
    }

    setCredSaving(true);
    try {
      const res = await apiClient.updateSuperAdminCredentials(currentUser.id, {
        currentPassword: credForm.currentPassword,
        username: credForm.username,
        email: credForm.email,
        full_name: credForm.full_name,
        phone: credForm.phone,
        newPassword: credForm.newPassword || undefined,
      });
      if (!res.success || !res.user) {
        throw new Error(res.error || 'Failed to update credentials.');
      }
      onUserUpdated(res.user);
      setCredForm((prev) => ({
        ...prev,
        username: res.user!.username,
        email: res.user!.email,
        full_name: res.user!.full_name,
        phone: res.user!.phone || '',
        currentPassword: '',
        newPassword: '',
        confirmNewPassword: '',
      }));
      setCredSuccess('Super Admin account credentials updated and synced to Firestore.');
    } catch (err: any) {
      setCredError(err.message || 'Could not update credentials.');
    } finally {
      setCredSaving(false);
    }
  };

  if (currentUser.role !== 'super_admin') {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
        <p className="text-sm font-bold text-slate-800">
          Restricted Terminal: Only Super Administrators can access 2-Step Verification & Security Settings.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Super Admin Account & Firebase Terminal
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage your Super Admin account (@{currentUser.username}), and inspect live Firebase database credentials & hosted system records.
          </p>
        </div>
      </div>

      {loadError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadSecurityProfile}
            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-400 font-mono">
          Loading Super Admin security terminal...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <h2 className="text-base font-bold text-slate-900">01. Sign-in security</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Logins are handled by Firebase Authentication. Passwords are never stored in the database or in the
                website code. To add a second sign-in step, set up multi-factor authentication in the Firebase console.
              </p>
            </div>

            {/* =============================================================== */}
            {/* PANEL 2: SUPER ADMIN CREDENTIALS MANAGER (5 COLS)               */}
            {/* =============================================================== */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    02. Super Admin Credentials Terminal
                  </h2>
                  <p className="text-xs text-slate-500">
                    Update your name, username, phone or password. The login email is changed in the Firebase console.
                  </p>
                </div>
              </div>

              {credError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{credError}</span>
                </div>
              )}

              {credSuccess && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                  <span>{credSuccess}</span>
                </div>
              )}

              <form onSubmit={handleSaveCredentials} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Super Admin Username *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={credForm.username}
                      onChange={(e) =>
                        setCredForm({ ...credForm, username: e.target.value })
                      }
                      className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Super Admin Login Email *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={credForm.email}
                      onChange={(e) =>
                        setCredForm({ ...credForm, email: e.target.value })
                      }
                      className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={credForm.full_name}
                      onChange={(e) =>
                        setCredForm({ ...credForm, full_name: e.target.value })
                      }
                      className="w-full text-xs px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Contact Phone
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={credForm.phone}
                        onChange={(e) =>
                          setCredForm({ ...credForm, phone: e.target.value })
                        }
                        className="w-full text-xs pl-8 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      New Password (leave blank to keep existing)
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        value={credForm.newPassword}
                        onChange={(e) =>
                          setCredForm({ ...credForm, newPassword: e.target.value })
                        }
                        placeholder="Min 8 characters if changing"
                        className="w-full text-xs pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                      />
                    </div>
                  </div>

                  {credForm.newPassword && (
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Confirm New Password *
                      </label>
                      <input
                        type="password"
                        required
                        value={credForm.confirmNewPassword}
                        onChange={(e) =>
                          setCredForm({
                            ...credForm,
                            confirmNewPassword: e.target.value,
                          })
                        }
                        placeholder="Re-enter new password"
                        className="w-full text-xs px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                      />
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-bold text-slate-900 block mb-1">
                      Current Super Admin Password (Required to Save) *
                    </label>
                    <input
                      type="password"
                      required
                      value={credForm.currentPassword}
                      onChange={(e) =>
                        setCredForm({
                          ...credForm,
                          currentPassword: e.target.value,
                        })
                      }
                      placeholder="Enter current password to authorize"
                      className="w-full text-xs px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={credSaving}
                  className="w-full inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs py-3 px-4 rounded-xl transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {credSaving
                      ? 'Saving Super Admin Credentials...'
                      : 'Save Super Admin Credentials'}
                  </span>
                </button>
              </form>
            </div>
          </div>

          {/* =============================================================== */}
          {/* PANEL 3: FIREBASE CREDENTIALS & HOSTED SYSTEM DATA (SUPER ADMIN) */}
          {/* =============================================================== */}
          {fbStatus && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                    <Database className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      03. Firebase Database Credentials & Hosted System Data Sync (Super Admin Only)
                    </h2>
                    <p className="text-xs text-slate-500">
                      Active cloud database connection for JobSmart.lk · Last synced:{' '}
                      <span className="font-mono text-slate-700">
                        {new Date(fbStatus.syncedAt).toLocaleString()}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyField(
                        'full-json',
                        JSON.stringify(fbStatus.credentials, null, 2)
                      )
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl transition-colors cursor-pointer"
                  >
                    {copiedField === 'full-json' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied Config JSON</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Firebase JSON</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={fbSyncing}
                    onClick={handleForceSyncFirebaseData}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${fbSyncing ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {fbSyncing
                        ? 'Syncing from Firebase Server...'
                        : 'Sync Live Data & Refresh 10 Draft Blogs'}
                    </span>
                  </button>
                </div>
              </div>

              {fbSyncMessage && (
                <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                    <span>{fbSyncMessage}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFbSyncMessage(null)}
                    className="text-blue-700 hover:text-blue-900 font-bold text-xs shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Live Hosted Firestore Collection Counts */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Hosted Jobs in Firebase</span>
                    <Briefcase className="w-4 h-4 text-blue-700" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
                    {fbStatus.counts.jobsTotal}
                  </div>
                  <div className="text-[11px] text-slate-600 font-mono">
                    {fbStatus.counts.jobsPublished} Active ·{' '}
                    {fbStatus.counts.jobsVerified} Verified ·{' '}
                    {fbStatus.counts.jobsPendingOrDraft} Pending
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>System & Referrer Accounts</span>
                    <Users className="w-4 h-4 text-emerald-700" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
                    {fbStatus.counts.accountsTotal}
                  </div>
                  <div className="text-[11px] text-slate-600 font-mono">
                    {fbStatus.counts.superAdminsCount} Super Admin ·{' '}
                    {fbStatus.counts.adminsCount} Admin ·{' '}
                    {fbStatus.counts.referrersCount} Referrers
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Referral Links & Clicks</span>
                    <Share2 className="w-4 h-4 text-indigo-700" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
                    {fbStatus.counts.referralLinksTotal} Links
                  </div>
                  <div className="text-[11px] text-slate-600 font-mono">
                    {fbStatus.counts.referralClicksTotal} Clicks ·{' '}
                    {fbStatus.counts.referrerPayoutsTotal} Payout Records
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>Blog & FAQ Posts</span>
                    <FileText className="w-4 h-4 text-amber-700" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
                    {fbStatus.counts.blogPostsTotal}
                  </div>
                  <div className="text-[11px] text-slate-600 font-mono">
                    {fbStatus.counts.blogPostsPublished} Published ·{' '}
                    {fbStatus.counts.blogPostsDraft} Drafts Ready to Edit
                  </div>
                </div>
              </div>

                {/* Active Firebase Credentials Table / Editor */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <Server className="w-3.5 h-3.5 text-slate-500" />
                    <span>
                      Active Primary Firebase Project & Database Credentials
                    </span>
                  </h3>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowApiKey((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      {showApiKey ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Mask API Key</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Reveal API Key</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditingPrimaryFb((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>
                        {editingPrimaryFb
                          ? 'Cancel Editing'
                          : 'Edit Primary Firebase Credentials'}
                      </span>
                    </button>
                  </div>
                </div>

                {editingPrimaryFb ? (
                  <form
                    onSubmit={handleSavePrimaryFirebaseConfig}
                    className="bg-slate-50 p-4 rounded-xl border border-blue-200 space-y-4"
                  >
                    <div className="text-xs font-semibold text-slate-700">
                      Edit Primary Firebase Connection Parameters (Stored in Firestore{' '}
                      <code className="font-mono text-blue-700">
                        settings/infrastructure_terminals
                      </code>
                      )
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                          Firebase Project ID *
                        </label>
                        <input
                          type="text"
                          required
                          value={primaryFbForm.projectId}
                          onChange={(e) =>
                            setPrimaryFbForm({
                              ...primaryFbForm,
                              projectId: e.target.value,
                            })
                          }
                          className="w-full text-xs font-mono px-3 py-2 bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                          Firestore Database ID *
                        </label>
                        <input
                          type="text"
                          required
                          value={primaryFbForm.firestoreDatabaseId}
                          onChange={(e) =>
                            setPrimaryFbForm({
                              ...primaryFbForm,
                              firestoreDatabaseId: e.target.value,
                            })
                          }
                          className="w-full text-xs font-mono px-3 py-2 bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                          Web API Key *
                        </label>
                        <input
                          type="text"
                          required
                          value={primaryFbForm.apiKey}
                          onChange={(e) =>
                            setPrimaryFbForm({
                              ...primaryFbForm,
                              apiKey: e.target.value,
                            })
                          }
                          className="w-full text-xs font-mono px-3 py-2 bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                          Auth Domain *
                        </label>
                        <input
                          type="text"
                          required
                          value={primaryFbForm.authDomain}
                          onChange={(e) =>
                            setPrimaryFbForm({
                              ...primaryFbForm,
                              authDomain: e.target.value,
                            })
                          }
                          className="w-full text-xs font-mono px-3 py-2 bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                          Storage Bucket
                        </label>
                        <input
                          type="text"
                          value={primaryFbForm.storageBucket}
                          onChange={(e) =>
                            setPrimaryFbForm({
                              ...primaryFbForm,
                              storageBucket: e.target.value,
                            })
                          }
                          className="w-full text-xs font-mono px-3 py-2 bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                          Firebase App ID *
                        </label>
                        <input
                          type="text"
                          required
                          value={primaryFbForm.appId}
                          onChange={(e) =>
                            setPrimaryFbForm({
                              ...primaryFbForm,
                              appId: e.target.value,
                            })
                          }
                          className="w-full text-xs font-mono px-3 py-2 bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold uppercase text-slate-500 block mb-1">
                          Messaging Sender ID
                        </label>
                        <input
                          type="text"
                          value={primaryFbForm.messagingSenderId}
                          onChange={(e) =>
                            setPrimaryFbForm({
                              ...primaryFbForm,
                              messagingSenderId: e.target.value,
                            })
                          }
                          className="w-full text-xs font-mono px-3 py-2 bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setEditingPrimaryFb(false)}
                        className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-2 rounded-lg"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingPrimaryFb}
                        className="inline-flex items-center gap-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold px-4 py-2 rounded-lg cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>
                          {savingPrimaryFb
                            ? 'Saving to Firebase...'
                            : 'Save Primary Firebase Credentials'}
                        </span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    {[
                      {
                        key: 'projectId',
                        label: 'Firebase Project ID',
                        value:
                          primaryFbForm.projectId ||
                          fbStatus.credentials.projectId,
                      },
                      {
                        key: 'firestoreDatabaseId',
                        label: 'Firestore Database ID',
                        value:
                          primaryFbForm.firestoreDatabaseId ||
                          fbStatus.credentials.firestoreDatabaseId,
                      },
                      {
                        key: 'apiKey',
                        label: 'Web API Key',
                        value: showApiKey
                          ? primaryFbForm.apiKey || fbStatus.credentials.apiKey
                          : `${(primaryFbForm.apiKey || fbStatus.credentials.apiKey).slice(0, 8)}••••••••••••••••••••${(primaryFbForm.apiKey || fbStatus.credentials.apiKey).slice(-4)}`,
                        rawValue:
                          primaryFbForm.apiKey || fbStatus.credentials.apiKey,
                      },
                      {
                        key: 'authDomain',
                        label: 'Auth Domain',
                        value:
                          primaryFbForm.authDomain ||
                          fbStatus.credentials.authDomain,
                      },
                      {
                        key: 'storageBucket',
                        label: 'Storage Bucket',
                        value:
                          primaryFbForm.storageBucket ||
                          fbStatus.credentials.storageBucket,
                      },
                      {
                        key: 'appId',
                        label: 'Firebase App ID',
                        value:
                          primaryFbForm.appId || fbStatus.credentials.appId,
                      },
                      {
                        key: 'messagingSenderId',
                        label: 'Messaging Sender ID',
                        value:
                          primaryFbForm.messagingSenderId ||
                          fbStatus.credentials.messagingSenderId,
                      },
                    ].map((item) => (
                      <div
                        key={item.key}
                        className="bg-white border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {item.label}
                          </div>
                          <div className="text-xs font-mono font-semibold text-slate-900 truncate select-all">
                            {item.value || '—'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyField(
                              item.key,
                              item.rawValue || item.value
                            )
                          }
                          className="text-slate-500 hover:text-slate-900 p-1.5 rounded-md hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
                          title={`Copy ${item.label}`}
                        >
                          {copiedField === item.key ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Permanent Super Admin Accounts Sync Banner */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>
                      Old stored passwords
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-600">
                    Removes passwords and two-factor keys saved in account records by earlier versions of the site.
                  </div>
                </div>
                <button
                  type="button"
                  disabled={fbSyncing}
                  onClick={handleForceSyncFirebaseData}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 px-3 py-2 rounded-lg transition-colors cursor-pointer shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${fbSyncing ? 'animate-spin' : ''}`} />
                  <span>Remove Old Stored Passwords</span>
                </button>
              </div>

              {/* Hosted Accounts & Referral Data Snapshot */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
                {/* Accounts List */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Hosted Accounts in Firestore ({fbStatus.accounts.length})
                  </h3>
                  <div className="border border-slate-200 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                        <tr>
                          <th className="py-2 px-3">Username / Name</th>
                          <th className="py-2 px-3">Role</th>
                          <th className="py-2 px-3">Portal</th>
                          <th className="py-2 px-3 text-right">Status / 2FA</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {fbStatus.accounts.map((acc) => (
                          <tr key={acc.id} className="hover:bg-slate-50">
                            <td className="py-2 px-3">
                              <div className="font-mono font-semibold text-slate-900">
                                @{acc.username}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                                {acc.full_name} ({acc.email})
                              </div>
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-700">
                              {acc.role}
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] text-blue-700 font-semibold">
                              {acc.portal_access || 'admin'}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                              {acc.is_active ? 'Active' : 'Suspended'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Referral Data & Live Jobs Snapshot */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Hosted Referral Tracking & Live Jobs Snapshot
                  </h3>
                  <div className="border border-slate-200 rounded-xl overflow-hidden max-h-60 overflow-y-auto">
                    {fbStatus.referralSummary.links.length > 0 ? (
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                          <tr>
                            <th className="py-2 px-3">Referral Code</th>
                            <th className="py-2 px-3">Referrer</th>
                            <th className="py-2 px-3">Campaign</th>
                            <th className="py-2 px-3 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {fbStatus.referralSummary.links.map((lnk) => (
                            <tr key={lnk.id} className="hover:bg-slate-50">
                              <td className="py-2 px-3 font-mono font-semibold text-blue-700">
                                {lnk.code}
                              </td>
                              <td className="py-2 px-3 text-slate-700 font-mono">
                                @{lnk.referrer_username}
                              </td>
                              <td className="py-2 px-3 text-slate-600 truncate max-w-[160px]">
                                {lnk.campaign_name}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700">
                                {lnk.status}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <div className="p-3 space-y-2">
                        <div className="text-[11px] font-semibold text-slate-500">
                          Recent Jobs Synced from Firebase ({fbStatus.recentJobs.length}):
                        </div>
                        {fbStatus.recentJobs.slice(0, 6).map((j) => (
                          <div
                            key={j.id}
                            className="flex items-center justify-between text-xs border-b border-slate-100 pb-1.5 last:border-0"
                          >
                            <div className="truncate pr-2">
                              <span className="font-semibold text-slate-900">
                                {j.title}
                              </span>{' '}
                              <span className="text-slate-500">
                                · {j.company_name} ({j.location_name})
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-emerald-700 shrink-0">
                              {j.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* PANEL 4: MULTI-DATABASE & CLOUD IMAGE STORAGE TERMINALS          */}
          {/* =============================================================== */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-900 text-white flex items-center justify-center shrink-0">
                  <HardDrive className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    04. Optional Database & Cloud Image Storage Terminals (AWS S3, Cloudflare R2, Secondary Firebase)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Connect or pre-configure external cloud buckets and secondary databases for high-volume poster images, logos, and future database scaling.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleOpenAddTerminal('aws_s3')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 px-3.5 py-2.5 rounded-xl transition-colors cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add Database / Storage Terminal</span>
              </button>
            </div>

            {terminalMsg && (
              <div
                className={`p-3.5 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                  terminalMsg.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <div className="flex items-start gap-2">
                  {terminalMsg.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  )}
                  <span>{terminalMsg.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setTerminalMsg(null)}
                  className="text-xs font-bold underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Quick Provider Preset Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                {
                  preset: 'aws_s3' as InfrastructureProviderPreset,
                  title: 'AWS S3 Cloud Storage',
                  subtitle: 'High-capacity job posters & company logos',
                },
                {
                  preset: 'cloudflare_r2' as InfrastructureProviderPreset,
                  title: 'Cloudflare R2 Storage',
                  subtitle: 'Zero-egress S3-compatible image CDN',
                },
                {
                  preset: 'secondary_firebase' as InfrastructureProviderPreset,
                  title: 'Secondary Firebase',
                  subtitle: 'Backup Firestore & Firebase Storage cluster',
                },
                {
                  preset: 'custom' as InfrastructureProviderPreset,
                  title: 'Custom DB or Storage',
                  subtitle: 'PostgreSQL, Supabase, DigitalOcean Spaces, etc.',
                },
              ].map((card) => (
                <div
                  key={card.preset}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        {card.title}
                      </span>
                      <Cloud className="w-4 h-4 text-blue-700 shrink-0" />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {card.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenAddTerminal(card.preset)}
                    className="w-full text-center text-[11px] font-bold text-blue-700 hover:text-blue-900 bg-white hover:bg-blue-50 border border-slate-200 py-1.5 px-2.5 rounded-lg transition-colors cursor-pointer"
                  >
                    + Configure {card.title.split(' ')[0]}
                  </button>
                </div>
              ))}
            </div>

            {/* Add / Edit Terminal Form */}
            {showTerminalForm && (
              <form
                onSubmit={handleSaveTerminal}
                className="bg-slate-50 border border-blue-200 rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {editingTerminalId
                        ? 'Edit Infrastructure Terminal'
                        : 'Configure New Database / Image Storage Terminal'}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Saved securely in Firestore (<code className="font-mono">settings/infrastructure_terminals</code>). Set status to <strong>Standby / Future Use</strong> to prepare now and activate anytime.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTerminalForm(false)}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-900"
                  >
                    Close
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                      Provider Preset *
                    </label>
                    <select
                      value={terminalForm.provider_preset}
                      onChange={(e) =>
                        handleSelectTerminalPreset(
                          e.target.value as InfrastructureProviderPreset
                        )
                      }
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg font-semibold"
                    >
                      <option value="aws_s3">AWS S3 Bucket</option>
                      <option value="cloudflare_r2">Cloudflare R2 Storage</option>
                      <option value="secondary_firebase">
                        Secondary Firebase Project
                      </option>
                      <option value="custom">Custom DB / Object Storage</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                      Terminal Label / Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={terminalForm.name}
                      onChange={(e) =>
                        setTerminalForm({ ...terminalForm, name: e.target.value })
                      }
                      placeholder="e.g., AWS S3 Poster Media Bucket"
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                      Terminal Role / Purpose *
                    </label>
                    <select
                      value={terminalForm.purpose}
                      onChange={(e) =>
                        setTerminalForm({
                          ...terminalForm,
                          purpose: e.target.value as any,
                        })
                      }
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg"
                    >
                      <option value="image_storage">
                        Cloud Image & Poster Storage
                      </option>
                      <option value="database_replica">
                        Secondary Database Replica
                      </option>
                      <option value="hybrid">
                        Hybrid (Database + Image Storage)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                      Operational Status *
                    </label>
                    <select
                      value={terminalForm.status}
                      onChange={(e) =>
                        setTerminalForm({
                          ...terminalForm,
                          status: e.target.value as any,
                        })
                      }
                      className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg font-semibold"
                    >
                      <option value="standby">
                        Standby (Configured for Future Use)
                      </option>
                      <option value="active">Active (Connected)</option>
                      <option value="disabled">Disabled</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                      Bucket Name or Project ID
                    </label>
                    <input
                      type="text"
                      value={terminalForm.bucket_or_project_id}
                      onChange={(e) =>
                        setTerminalForm({
                          ...terminalForm,
                          bucket_or_project_id: e.target.value,
                        })
                      }
                      placeholder="e.g., jobsmart-media-prod"
                      className="w-full text-xs font-mono px-3 py-2 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                      Region / Zone
                    </label>
                    <input
                      type="text"
                      value={terminalForm.region}
                      onChange={(e) =>
                        setTerminalForm({
                          ...terminalForm,
                          region: e.target.value,
                        })
                      }
                      placeholder="e.g., ap-south-1 or auto"
                      className="w-full text-xs font-mono px-3 py-2 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                      Endpoint URL
                    </label>
                    <input
                      type="text"
                      value={terminalForm.endpoint_url}
                      onChange={(e) =>
                        setTerminalForm({
                          ...terminalForm,
                          endpoint_url: e.target.value,
                        })
                      }
                      placeholder="https://s3.ap-south-1.amazonaws.com"
                      className="w-full text-xs font-mono px-3 py-2 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                      Access Key ID / API Key
                    </label>
                    <input
                      type="text"
                      value={terminalForm.access_key_id}
                      onChange={(e) =>
                        setTerminalForm({
                          ...terminalForm,
                          access_key_id: e.target.value,
                        })
                      }
                      placeholder="AKIA... or API Key"
                      className="w-full text-xs font-mono px-3 py-2 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                      Secret Access Key / Token
                    </label>
                    <input
                      type="password"
                      value={terminalForm.secret_access_key}
                      onChange={(e) =>
                        setTerminalForm({
                          ...terminalForm,
                          secret_access_key: e.target.value,
                        })
                      }
                      placeholder="Enter secret key or token"
                      className="w-full text-xs font-mono px-3 py-2 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                      Public CDN / Media Base URL (Optional)
                    </label>
                    <input
                      type="text"
                      value={terminalForm.public_cdn_url}
                      onChange={(e) =>
                        setTerminalForm({
                          ...terminalForm,
                          public_cdn_url: e.target.value,
                        })
                      }
                      placeholder="https://cdn.jobsmart.lk"
                      className="w-full text-xs font-mono px-3 py-2 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                    Configuration Notes / Scaling Instructions (Optional)
                  </label>
                  <input
                    type="text"
                    value={terminalForm.notes}
                    onChange={(e) =>
                      setTerminalForm({ ...terminalForm, notes: e.target.value })
                    }
                    placeholder="e.g., Reserved for high-resolution job posters when Firestore storage exceeds threshold"
                    className="w-full text-xs px-3 py-2 bg-white border border-slate-200 rounded-lg"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowTerminalForm(false)}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-2 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={terminalSaving}
                    className="inline-flex items-center gap-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold px-4 py-2 rounded-lg cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {terminalSaving
                        ? 'Saving Terminal...'
                        : editingTerminalId
                        ? 'Update Terminal in Firebase'
                        : 'Save Terminal to Firebase'}
                    </span>
                  </button>
                </div>
              </form>
            )}

            {/* Configured External Terminals Table */}
            {infraSettings && infraSettings.terminals.length > 0 ? (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                    <tr>
                      <th className="py-2.5 px-3">Terminal Name & Provider</th>
                      <th className="py-2.5 px-3">Purpose</th>
                      <th className="py-2.5 px-3">Bucket / Project & Region</th>
                      <th className="py-2.5 px-3">Credentials</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {infraSettings.terminals.map((term) => {
                      const isRevealed = revealTerminalSecretId === term.id;
                      return (
                        <tr key={term.id} className="hover:bg-slate-50">
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900">
                              {term.name}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {term.provider_preset.toUpperCase()} ·{' '}
                              {term.endpoint_url || 'Default Endpoint'}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-slate-700">
                            {term.purpose === 'image_storage'
                              ? 'Image & Poster Storage'
                              : term.purpose === 'database_replica'
                              ? 'Database Replica'
                              : 'Hybrid (DB + Media)'}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px]">
                            <div className="text-slate-900 font-semibold">
                              {term.bucket_or_project_id || '—'}
                            </div>
                            <div className="text-slate-500">
                              Region: {term.region || 'auto'}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px]">
                            <div className="text-slate-700">
                              Key: {term.access_key_id || 'Not set'}
                            </div>
                            <div className="flex items-center gap-1.5 text-slate-500">
                              <span>
                                Secret:{' '}
                                {term.secret_access_key
                                  ? isRevealed
                                    ? term.secret_access_key
                                    : '••••••••••••'
                                  : 'Not set'}
                              </span>
                              {term.secret_access_key && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealTerminalSecretId(
                                      isRevealed ? null : term.id
                                    )
                                  }
                                  className="text-blue-700 hover:underline text-[10px]"
                                >
                                  {isRevealed ? 'Hide' : 'Show'}
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <select
                              value={term.status}
                              onChange={(e) =>
                                handleQuickStatusChange(
                                  term,
                                  e.target.value as any
                                )
                              }
                              className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg border ${
                                term.status === 'active'
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                  : term.status === 'standby'
                                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                                  : 'bg-slate-100 border-slate-200 text-slate-600'
                              }`}
                            >
                              <option value="active">ACTIVE</option>
                              <option value="standby">STANDBY (Future)</option>
                              <option value="disabled">DISABLED</option>
                            </select>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenEditTerminal(term)}
                                className="text-blue-700 hover:text-blue-900 font-semibold inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTerminal(term)}
                                className="text-red-600 hover:text-red-800 font-semibold inline-flex items-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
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
              <div className="bg-slate-50 border border-dashed border-slate-200 rounded-xl p-6 text-center space-y-2">
                <div className="text-xs font-bold text-slate-700">
                  No Secondary Database or External Cloud Image Storage Terminals Configured Yet
                </div>
                <p className="text-[11px] text-slate-500 max-w-xl mx-auto">
                  All website data and uploaded images are currently stored in your Primary Firebase Firestore Database. Click any preset above (AWS S3, Cloudflare R2, Secondary Firebase, or Custom) to add a standby or active storage terminal for future expansion.
                </p>
              </div>
            )}
          </div>

          {/* =============================================================== */}
          {/* PANEL 5: BACKEND DATABASE MANAGEMENT, HEALTH & SAFE SWITCHING   */}
          {/* =============================================================== */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-900 text-white flex items-center justify-center shrink-0">
                  <Server className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    05. Backend Database Management, Health &amp; Safe Switching (Super Admin Only)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Inspect live backend connection health, run read/write probes, download full JSON backups, and validate or switch database targets safely.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={dbTestingRw}
                  onClick={handleTestDbRw}
                  className="inline-flex items-center gap-1.5 text-xs font-bold bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white px-3.5 py-2 rounded-xl cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${dbTestingRw ? 'animate-spin' : ''}`} />
                  <span>{dbTestingRw ? 'Probing...' : 'Test Read & Write'}</span>
                </button>
                <button
                  type="button"
                  disabled={dbBackingUp}
                  onClick={handleDownloadDbBackup}
                  className="inline-flex items-center gap-1.5 text-xs font-bold bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white px-3.5 py-2 rounded-xl cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>{dbBackingUp ? 'Exporting...' : 'Download Full Backup JSON'}</span>
                </button>
              </div>
            </div>

            {dbMgmtMsg && (
              <div
                className={`p-3.5 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                  dbMgmtMsg.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <div className="flex items-start gap-2">
                  {dbMgmtMsg.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  )}
                  <span>{dbMgmtMsg.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDbMgmtMsg(null)}
                  className="text-xs font-bold underline shrink-0 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {dbStatus && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Connection &amp; Health Status
                  </div>
                  <div className="font-bold text-slate-900 flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded uppercase text-[10px] ${
                        dbStatus.healthStatus === 'healthy'
                          ? 'bg-emerald-100 text-emerald-800'
                          : dbStatus.healthStatus === 'degraded'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {dbStatus.healthStatus}
                    </span>
                    <span className="font-mono">Active: {dbStatus.activeTarget.toUpperCase()}</span>
                  </div>
                  {dbRwResult && (
                    <div className="text-[11px] font-mono text-slate-600">
                      Read: {dbRwResult.readOk ? 'OK' : 'FAIL'} · Write: {dbRwResult.writeOk ? 'OK' : 'FAIL'}
                    </div>
                  )}
                  {dbStatus.lastError && (
                    <div className="text-[11px] text-red-700">{dbStatus.lastError}</div>
                  )}
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1">
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Active Primary Target
                  </div>
                  <div className="font-mono font-bold text-slate-900 truncate">
                    {dbStatus.primaryConfig.projectId}
                  </div>
                  <div className="font-mono text-[11px] text-slate-600 truncate">
                    DB: {dbStatus.primaryConfig.firestoreDatabaseId}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 truncate">
                    Bucket: {dbStatus.primaryConfig.storageBucket}
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1">
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Migration &amp; Backup Info
                  </div>
                  <div className="font-semibold text-slate-900 uppercase font-mono">
                    State: {dbStatus.migrationStatus.state}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Last Export:{' '}
                    {dbStatus.backupInfo.lastExportedAt
                      ? new Date(dbStatus.backupInfo.lastExportedAt).toLocaleString()
                      : 'Not exported in this runtime'}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    Collections: {dbStatus.backupInfo.collectionsCovered.length} covered
                  </div>
                </div>
              </div>
            )}

            <form
              onSubmit={handleValidateReplacementDb}
              className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Validate &amp; Switch Replacement Database Target
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Validate live read connectivity before switching. Existing production data in {fbStatus?.credentials.projectId || 'primary DB'} is never deleted.
                  </p>
                </div>
                {dbStatus && (
                  <div className="flex items-center gap-2">
                    {dbStatus.activeTarget === 'replacement' && (
                      <button
                        type="button"
                        onClick={() => setConfirmSwitchTarget('primary')}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-bold cursor-pointer"
                      >
                        Switch Back to Primary
                      </button>
                    )}
                    {dbStatus.replacementConfig && dbStatus.activeTarget === 'primary' && (
                      <button
                        type="button"
                        onClick={() => setConfirmSwitchTarget('replacement')}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                      >
                        Switch to Validated Replacement
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Label (e.g. Failover DB)"
                  value={replacementForm.label}
                  onChange={(e) => setReplacementForm({ ...replacementForm, label: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Firebase Project ID *"
                  value={replacementForm.projectId}
                  onChange={(e) => setReplacementForm({ ...replacementForm, projectId: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono"
                />
                <input
                  type="text"
                  required
                  placeholder="Firestore Database ID *"
                  value={replacementForm.firestoreDatabaseId}
                  onChange={(e) => setReplacementForm({ ...replacementForm, firestoreDatabaseId: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono"
                />
                <input
                  type="text"
                  required
                  placeholder="Storage Bucket *"
                  value={replacementForm.storageBucket}
                  onChange={(e) => setReplacementForm({ ...replacementForm, storageBucket: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono"
                />
                <input
                  type="text"
                  required
                  placeholder="Auth Domain *"
                  value={replacementForm.authDomain}
                  onChange={(e) => setReplacementForm({ ...replacementForm, authDomain: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono"
                />
                <input
                  type="text"
                  required
                  placeholder="Firebase Web API Key *"
                  value={replacementForm.apiKey}
                  onChange={(e) => setReplacementForm({ ...replacementForm, apiKey: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={dbValidating}
                  className="px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {dbValidating ? 'Validating Connection...' : 'Validate Replacement Database'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmSwitchTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              Confirm Active Database Switch?
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              You are about to switch the backend active database target to{' '}
              <strong className="uppercase">{confirmSwitchTarget}</strong>. Please ensure you have downloaded a backup JSON before switching. Existing data on the primary database will remain untouched.
            </p>
            <div className="flex justify-end gap-2 text-xs pt-2">
              <button
                type="button"
                onClick={() => setConfirmSwitchTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={dbSwitching}
                onClick={handleConfirmSwitchDatabase}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
              >
                {dbSwitching ? 'Switching...' : `Confirm Switch to ${confirmSwitchTarget.toUpperCase()}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

