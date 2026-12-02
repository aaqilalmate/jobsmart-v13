import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Sparkles,
  Edit,
  Copy,
  Trash2,
  Eye,
  RefreshCw,
  Check,
  Coins,
  FileImage,
  Download,
  Upload,
  Archive,
  Calendar,
  FileSpreadsheet,
  X,
  RotateCcw,
  AlertCircle,
  BadgeCheck,
} from 'lucide-react';
import { Job, AdminUser, CustomRole } from '../../types';
import { AdminJobModal } from './AdminJobModal';
import { AdminBulkImportModal } from './AdminBulkImportModal';
import {
  apiClient,
  hasJobPermission,
  isFutureDeadlineDate,
  isJobDeadlineExpired,
} from '../../lib/api';
import { exportJobsToFile, downloadBlankImportTemplate } from '../../lib/jobImportExport';

interface AdminJobsProps {
  onNavigatePublic: (path: string) => void;
  initialVaultMode?: boolean;
}

export const AdminJobs: React.FC<AdminJobsProps> = ({
  onNavigatePublic,
  initialVaultMode = false,
}) => {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);
  const [customRoles, setCustomRoles] = useState<CustomRole[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(
    initialVaultMode ? 'expired_or_archived' : 'all'
  );
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [filteredIds, setFilteredIds] = useState<string[]>([]);

  // Selection state for portable export
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Modals state
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [posterViewerJob, setPosterViewerJob] = useState<Job | null>(null);

  // Republish expired/archived job modal state
  const [republishTargetJob, setRepublishTargetJob] = useState<Job | null>(null);
  const [republishDeadline, setRepublishDeadline] = useState('');
  const [republishError, setRepublishError] = useState<string | null>(null);
  const [republishing, setRepublishing] = useState(false);

  // Admin-only Duplicate Job Comparison & Resolution Modal State
  const [duplicateReviewJob, setDuplicateReviewJob] = useState<Job | null>(null);
  const [resolvingDuplicate, setResolvingDuplicate] = useState(false);

  useEffect(() => {
    Promise.all([apiClient.getAdminMe(), apiClient.getCustomRoles()])
      .then(([me, roles]) => {
        if (me) setCurrentUser(me);
        if (roles) setCustomRoles(roles);
      })
      .catch(() => {});
  }, []);

  const canCreateJob = !currentUser || hasJobPermission(currentUser, 'create', customRoles);
  const canEditJob = !currentUser || hasJobPermission(currentUser, 'edit', customRoles);
  const canPublishJob = !currentUser || hasJobPermission(currentUser, 'publish', customRoles);
  const canVerifyJob = !currentUser || hasJobPermission(currentUser, 'verify', customRoles);
  const canDeleteJob = !currentUser || hasJobPermission(currentUser, 'delete', customRoles);

  // Sync filter if switching between main Jobs tab and Vault tab
  useEffect(() => {
    setStatusFilter(initialVaultMode ? 'expired_or_archived' : 'all');
    setPage(1);
    setSelectedIds(new Set());
  }, [initialVaultMode]);

  const loadJobs = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await apiClient.getAdminJobs({
        q: search.trim(),
        status: statusFilter,
        page,
        limit: 25,
      });
      if (data && data.jobs) {
        setJobs(data.jobs);
        setTotal(data.pagination.total);
        setTotalPages(data.pagination.totalPages || 1);
        setFilteredIds(data.filteredIds || data.jobs.map((j) => j.id));
      }
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load job vacancies from Firestore.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, [search, statusFilter, page]);

  const toggleFeatured = async (id: string, current: boolean) => {
    try {
      await apiClient.toggleAdminJobFeatured(id, current);
      loadJobs();
    } catch (err) {
      console.error(err);
    }
  };

  const toggleVerified = async (id: string, current: boolean) => {
    try {
      await apiClient.toggleAdminJobVerified(id, current);
      loadJobs();
    } catch (err) {
      console.error(err);
    }
  };

  const toggleAnalyticsShare = async (
    jobId: string,
    target: 'submitter' | 'referrer',
    nextState: boolean
  ) => {
    try {
      await apiClient.toggleJobAnalyticsSharing(jobId, target, nextState);
      setJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                share_analytics_with_submitter:
                  target === 'submitter' ? nextState : j.share_analytics_with_submitter,
                share_analytics_with_referrer:
                  target === 'referrer' ? nextState : j.share_analytics_with_referrer,
              }
            : j
        )
      );
    } catch (err) {
      console.error(err);
    }
  };

  const openRepublishModal = (job: Job) => {
    const defaultFuture = new Date();
    defaultFuture.setDate(defaultFuture.getDate() + 30);
    const yyyy = defaultFuture.getFullYear();
    const mm = String(defaultFuture.getMonth() + 1).padStart(2, '0');
    const dd = String(defaultFuture.getDate()).padStart(2, '0');
    setRepublishTargetJob(job);
    setRepublishDeadline(`${yyyy}-${mm}-${dd}`);
    setRepublishError(null);
  };

  const handleConfirmRepublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!republishTargetJob) return;
    if (!isFutureDeadlineDate(republishDeadline)) {
      setRepublishError('Please select a valid future expiry deadline date (after today).');
      return;
    }
    setRepublishing(true);
    setRepublishError(null);
    try {
      await apiClient.republishAdminJob(republishTargetJob.id, republishDeadline);
      setRepublishTargetJob(null);
      loadJobs();
    } catch (err: any) {
      setRepublishError(err?.message || 'Failed to republish vacancy.');
    } finally {
      setRepublishing(false);
    }
  };

  const updateStatus = async (job: Job, newStatus: string) => {
    try {
      // If republishing an expired or archived job, or if its deadline is expired, require a valid future deadline
      if (
        newStatus === 'published' &&
        (job.status === 'expired' ||
          job.status === 'archived' ||
          isJobDeadlineExpired(job.deadline))
      ) {
        openRepublishModal(job);
        return;
      }

      if (newStatus === 'published' && job.status === 'pending_approval') {
        await apiClient.approveReferrerJob(job.id);
      } else {
        await apiClient.updateAdminJobStatus(job.id, newStatus);
      }
      loadJobs();
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleResolveDuplicate = async (
    jobId: string,
    resolution: 'confirm_duplicate' | 'mark_not_duplicate' | 'mark_not_duplicate_and_publish'
  ) => {
    setResolvingDuplicate(true);
    try {
      await apiClient.resolveJobDuplicateReview(jobId, resolution);
      setDuplicateReviewJob(null);
      await loadJobs();
    } catch (err) {
      console.error('Failed to resolve duplicate job:', err);
    } finally {
      setResolvingDuplicate(false);
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      await apiClient.duplicateAdminJob(id);
      loadJobs();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiClient.deleteAdminJob(id);
      setConfirmDeleteId(null);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      loadJobs();
    } catch (err) {
      console.error(err);
    }
  };

  // Selection helpers
  const pageJobIds = jobs.map((j) => j.id);
  const allPageSelected =
    pageJobIds.length > 0 && pageJobIds.every((id) => selectedIds.has(id));

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        pageJobIds.forEach((id) => next.delete(id));
      } else {
        pageJobIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const selectAllFiltered = () => {
    setSelectedIds(new Set(filteredIds));
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  // Multi-mode Export Handler
  const handleExport = async (
    scope: 'selected' | 'filtered' | 'all',
    format: 'csv' | 'xlsx'
  ) => {
    setExporting(true);
    try {
      let jobsToExport: Job[] = [];
      let label = 'all';

      if (scope === 'selected') {
        jobsToExport = await apiClient.getAllAdminJobsForExport({
          selectedIds: Array.from(selectedIds),
        });
        label = `selected-${ jobsToExport.length }`;
      } else if (scope === 'filtered') {
        jobsToExport = await apiClient.getAllAdminJobsForExport({
          q: search.trim(),
          status: statusFilter,
        });
        label = `filtered-${ statusFilter }`;
      } else {
        jobsToExport = await apiClient.getAllAdminJobsForExport({
          status: 'all',
        });
        label = 'all-permitted';
      }

      exportJobsToFile(jobsToExport, format, `jobsmart-${label}`);
      setIsExportMenuOpen(false);
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {initialVaultMode
                ? 'Expired & Archived Vacancy Vault'
                : 'Job Vacancies Management'}
            </h1>
            {initialVaultMode && (
              <span className="text-[11px] font-bold bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-md border border-amber-200">
                Private Admin Vault
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {initialVaultMode
              ? `Preserving ${total} expired or archived vacancies (hidden from public search — review & republish with a future deadline)`
              : `Total ${total} matching vacancies in Firebase Firestore`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Bulk Import CSV / Excel Button */}
          {canCreateJob && (
            <button
              type="button"
              onClick={() => setIsBulkImportOpen(true)}
              className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-semibold text-xs px-3.5 py-2.5 rounded-xl shadow-2xs transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4 text-blue-600" />
              <span>Bulk Import (CSV / Excel)</span>
            </button>
          )}

          {/* Portable Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsExportMenuOpen((prev) => !prev)}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-semibold text-xs px-3.5 py-2.5 rounded-xl shadow-2xs transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-emerald-600" />
              <span>
                {exporting
                  ? 'Exporting...'
                  : selectedIds.size > 0
                  ? `Export (${selectedIds.size} Selected)`
                  : 'Export Jobs (CSV / Excel)'}
              </span>
            </button>

            {isExportMenuOpen && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-slate-200 shadow-xl z-30 p-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="font-bold text-slate-900 flex items-center gap-1.5">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    Portable Jobsmart Export
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsExportMenuOpen(false)}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Exported files include all required Jobsmart fields and can be directly re-imported into any compatible Jobsmart site.
                </p>

                {/* 1. Export Selected Jobs */}
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">
                      Selected Vacancies ({selectedIds.size})
                    </span>
                    {selectedIds.size === 0 && (
                      <span className="text-[10px] text-slate-400">Select rows first</span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={selectedIds.size === 0 || exporting}
                      onClick={() => handleExport('selected', 'xlsx')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold text-[11px] cursor-pointer"
                    >
                      Excel (.xlsx)
                    </button>
                    <button
                      type="button"
                      disabled={selectedIds.size === 0 || exporting}
                      onClick={() => handleExport('selected', 'csv')}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:opacity-40 text-white font-bold text-[11px] cursor-pointer"
                    >
                      CSV (.csv)
                    </button>
                  </div>
                </div>

                {/* 2. Export All Filtered Jobs */}
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">
                      All Filtered Vacancies ({total})
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      {statusFilter}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={total === 0 || exporting}
                      onClick={() => handleExport('filtered', 'xlsx')}
                      className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold text-[11px] cursor-pointer"
                    >
                      Excel (.xlsx)
                    </button>
                    <button
                      type="button"
                      disabled={total === 0 || exporting}
                      onClick={() => handleExport('filtered', 'csv')}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:opacity-40 text-white font-bold text-[11px] cursor-pointer"
                    >
                      CSV (.csv)
                    </button>
                  </div>
                </div>

                {/* 3. Export All Permitted Jobs */}
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">
                      All Permitted Vacancies
                    </span>
                    <span className="text-[10px] text-slate-500">Complete Backup</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => handleExport('all', 'xlsx')}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] cursor-pointer"
                    >
                      Excel (.xlsx)
                    </button>
                    <button
                      type="button"
                      disabled={exporting}
                      onClick={() => handleExport('all', 'csv')}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-800 text-white font-bold text-[11px] cursor-pointer"
                    >
                      CSV (.csv)
                    </button>
                  </div>
                </div>

                {/* 4. Blank Reusable Template */}
                <div className="pt-1 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">Blank Import Template:</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => downloadBlankImportTemplate('xlsx')}
                      className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      .xlsx
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => downloadBlankImportTemplate('csv')}
                      className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                    >
                      .csv
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {canCreateJob && (
            <button
              onClick={() => {
                setSelectedJobId(null);
                setIsModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-4 py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Vacancy</span>
            </button>
          )}
        </div>
      </div>

      {loadError && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            type="button"
            onClick={loadJobs}
            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </button>
        </div>
      )}

      {/* Vault Info Banner when viewing Expired/Archived */}
      {(initialVaultMode ||
        statusFilter === 'expired_or_archived' ||
        statusFilter === 'expired' ||
        statusFilter === 'archived') && (
        <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-start gap-2.5">
            <Archive className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Non-Destructive Expiry & Private Archive Vault:</span>{' '}
              Vacancies whose application deadline has passed are automatically transitioned to{' '}
              <span className="font-mono font-semibold">expired</span> and hidden from public listings without deleting their Firestore record. To republish an expired or archived job, click{' '}
              <span className="font-bold">Republish</span> and assign a valid future expiry deadline.
            </div>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search title, company, category..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full text-xs pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none cursor-pointer font-medium"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published (Live)</option>
            <option value="pending_approval">Pending Review / Approval</option>
            <option value="flagged_duplicates">Flagged Duplicates (Review Required)</option>
            <option value="draft">Draft</option>
            <option value="expired_or_archived">Expired & Archived Vault (Both)</option>
            <option value="expired">Expired Only</option>
            <option value="archived">Archived Only</option>
            <option value="rejected">Rejected</option>
          </select>

          <button
            onClick={loadJobs}
            className="p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 cursor-pointer"
            title="Refresh & Sync Expired Jobs"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Multi-Select Action Banner */}
      {selectedIds.size > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-blue-950">
            <span className="font-bold">
              {selectedIds.size} {selectedIds.size === 1 ? 'vacancy' : 'vacancies'} selected
            </span>
            {selectedIds.size < filteredIds.length && (
              <button
                type="button"
                onClick={selectAllFiltered}
                className="text-blue-700 font-bold underline hover:text-blue-900 cursor-pointer"
              >
                Select all {filteredIds.length} filtered vacancies across pages
              </button>
            )}
            <button
              type="button"
              onClick={clearSelection}
              className="text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Clear selection
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleExport('selected', 'xlsx')}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Selected (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('selected', 'csv')}
              className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white font-bold px-3 py-1.5 rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Selected (.csv)</span>
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 pl-4 pr-2 w-9">
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    onChange={toggleSelectPage}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    title="Select all rows on this page"
                  />
                </th>
                <th className="py-3 px-4">Title & Company</th>
                <th className="py-3 px-4">Category & Location</th>
                <th className="py-3 px-4">Views / CTR & Share</th>
                <th className="py-3 px-4">Expiry Deadline</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-center">Verified / Featured</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-slate-400">
                    Loading vacancies...
                  </td>
                </tr>
              ) : jobs.length > 0 ? (
                jobs.map((job) => {
                  const isRowSelected = selectedIds.has(job.id);
                  const deadlineExpired = isJobDeadlineExpired(job.deadline);
                  const isVaultJob = job.status === 'expired' || job.status === 'archived';
                  const uViews = job.unique_views_count ?? job.views_count ?? 0;
                  const uApplies = job.unique_apply_clicks_count ?? job.apply_clicks_count ?? 0;
                  const ctrPct =
                    uViews > 0 ? Math.min(100, Math.round((uApplies / uViews) * 1000) / 10) : 0;

                  return (
                    <tr
                      key={job.id}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        isRowSelected ? 'bg-blue-50/40' : ''
                      }`}
                    >
                      <td className="py-3 pl-4 pr-2">
                        <input
                          type="checkbox"
                          checked={isRowSelected}
                          onChange={() => toggleSelectRow(job.id)}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 line-clamp-1">{job.title}</div>
                        <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                          <span>{job.company_name}</span>
                          <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded">
                            {job.employment_type}
                          </span>
                          {job.referrer_name && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded border border-emerald-200">
                              <Coins className="w-2.5 h-2.5" />
                              <span>Ref: {job.referrer_name}</span>
                            </span>
                          )}
                        </div>
                        {job.is_flagged_duplicate && job.duplicate_review_status !== 'cleared' && (
                          <div className="mt-1.5 p-2 rounded-lg bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-amber-900">
                              <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span>
                                {job.duplicate_review_status === 'confirmed_duplicate'
                                  ? 'Confirmed Duplicate (Cancelled)'
                                  : `Likely Duplicate (${job.duplicate_match_score || 85}% Match)`}
                              </span>
                              {job.duplicate_matched_snapshot && (
                                <span className="font-normal text-amber-800">
                                  · Matches "{job.duplicate_matched_snapshot.title}" ({job.duplicate_matched_snapshot.company_name})
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setDuplicateReviewJob(job)}
                              className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold cursor-pointer"
                            >
                              Compare & Resolve
                            </button>
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-700">{job.category_name}</div>
                        <div className="text-[11px] text-slate-400">{job.location_name}</div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono text-[11px] font-bold text-slate-900">
                          {uViews} views · {uApplies} clicks ({ctrPct}%)
                        </div>
                        <div className="flex items-center gap-1 mt-1">
                          <button
                            type="button"
                            onClick={() =>
                              toggleAnalyticsShare(
                                job.id,
                                'submitter',
                                !job.share_analytics_with_submitter
                              )
                            }
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded border cursor-pointer transition-colors ${
                              job.share_analytics_with_submitter
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                            }`}
                            title="Toggle showing live job analytics to the Job Submitter on /track"
                          >
                            Submitter: {job.share_analytics_with_submitter ? 'ON' : 'OFF'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              toggleAnalyticsShare(
                                job.id,
                                'referrer',
                                !job.share_analytics_with_referrer
                              )
                            }
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded border cursor-pointer transition-colors ${
                              job.share_analytics_with_referrer
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                            }`}
                            title="Toggle showing live job analytics to the Preferred Referrer on /referrer"
                          >
                            Referrer: {job.share_analytics_with_referrer ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap font-mono text-[11px]">
                        {job.deadline ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold ${
                              deadlineExpired
                                ? 'bg-amber-100 text-amber-900 border border-amber-200'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            <Calendar className="w-3 h-3" />
                            <span>{String(job.deadline).slice(0, 10)}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">No deadline</span>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <select
                            value={job.status}
                            disabled={!canPublishJob}
                            onChange={(e) => updateStatus(job, e.target.value)}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border-0 focus:outline-none ${
                              canPublishJob ? 'cursor-pointer' : 'opacity-65 cursor-not-allowed'
                            } ${
                              job.status === 'published'
                                ? 'bg-emerald-100 text-emerald-800'
                                : job.status === 'pending_approval'
                                ? 'bg-amber-100 text-amber-800'
                                : job.status === 'draft'
                                ? 'bg-slate-100 text-slate-700'
                                : job.status === 'expired'
                                ? 'bg-amber-100 text-amber-900'
                                : job.status === 'archived'
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            <option value="published">Published</option>
                            <option value="pending_approval">Pending Review</option>
                            <option value="draft">Draft</option>
                            <option value="expired">Expired</option>
                            <option value="archived">Archived</option>
                            <option value="rejected">Rejected</option>
                          </select>

                          {job.status === 'pending_approval' && canPublishJob && (
                            <button
                              onClick={() => updateStatus(job, 'published')}
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold rounded cursor-pointer"
                              title="Approve & Publish"
                            >
                              <Check className="w-3 h-3" />
                              <span>Approve</span>
                            </button>
                          )}

                          {isVaultJob && canPublishJob && (
                            <button
                              type="button"
                              onClick={() => openRepublishModal(job)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold rounded cursor-pointer"
                              title="Review & Republish with a valid future deadline"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Republish</span>
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!canVerifyJob}
                            onClick={() => toggleVerified(job.id, Boolean(job.is_verified))}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                              canVerifyJob ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'
                            } ${
                              job.is_verified
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                : 'bg-slate-50 text-slate-400 border-slate-200 hover:text-slate-600'
                            }`}
                            title="Admin Control: Mark or unmark job as Verified"
                          >
                            <BadgeCheck className="w-3.5 h-3.5" />
                            <span>{job.is_verified ? 'Verified' : 'Unverified'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={!canVerifyJob}
                            onClick={() => toggleFeatured(job.id, Boolean(job.featured))}
                            className={`p-1 rounded transition-colors ${
                              canVerifyJob ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
                            } ${
                              job.featured
                                ? 'text-amber-500 hover:text-amber-600'
                                : 'text-slate-300 hover:text-slate-400'
                            }`}
                            title="Toggle Featured"
                          >
                            <Sparkles className="w-4 h-4" />
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === job.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => handleDelete(job.id)}
                              className="px-2 py-1 bg-red-600 text-white text-[10px] font-bold rounded cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 bg-slate-100 text-slate-600 text-[10px] font-semibold rounded cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1">
                            {job.poster_url && (
                              <button
                                type="button"
                                onClick={() => setPosterViewerJob(job)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-[11px] cursor-pointer mr-1"
                                title="View Uploaded Job Poster"
                              >
                                <FileImage className="w-3.5 h-3.5" />
                                <span>Poster</span>
                              </button>
                            )}
                            {job.status === 'published' && (
                              <button
                                onClick={() => onNavigatePublic(`/jobs/${job.slug}`)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                                title="View on public site"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canEditJob && (
                              <button
                                onClick={() => {
                                  setSelectedJobId(job.id);
                                  setIsModalOpen(true);
                                }}
                                className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50 cursor-pointer"
                                title="Review & Edit"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {job.status !== 'archived' && canPublishJob && (
                              <button
                                onClick={() => updateStatus(job, 'archived')}
                                className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 cursor-pointer"
                                title="Move to Private Archive Vault"
                              >
                                <Archive className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canCreateJob && (
                              <button
                                onClick={() => handleDuplicate(job.id)}
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                                title="Duplicate as draft"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canDeleteJob && (
                              <button
                                onClick={() => setConfirmDeleteId(job.id)}
                                className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 cursor-pointer"
                                title="Delete permanently"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    No vacancies found for this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span className="font-mono">
              Page {page} of {totalPages} ({total} total records)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40 font-semibold hover:bg-slate-100 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 rounded-lg bg-white border border-slate-200 disabled:opacity-40 font-semibold hover:bg-slate-100 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Vacancy Modal (includes Smart Paste) */}
      {isModalOpen && (
        <AdminJobModal
          jobId={selectedJobId}
          onClose={() => setIsModalOpen(false)}
          onSaved={() => {
            setIsModalOpen(false);
            loadJobs();
          }}
        />
      )}

      {/* Bulk CSV / Excel Import Wizard Modal */}
      {isBulkImportOpen && (
        <AdminBulkImportModal
          onClose={() => setIsBulkImportOpen(false)}
          onImported={() => {
            setIsBulkImportOpen(false);
            loadJobs();
          }}
        />
      )}

      {/* Republish Expired / Archived Job Modal */}
      {republishTargetJob && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full overflow-hidden shadow-2xl">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-blue-400" />
                <h3 className="text-sm font-bold">Republish Vacancy from Vault</h3>
              </div>
              <button
                type="button"
                onClick={() => setRepublishTargetJob(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmRepublish} className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="font-bold text-slate-900 text-sm">
                  {republishTargetJob.title}
                </div>
                <div className="text-slate-500 mt-0.5">
                  {republishTargetJob.company_name} · Current status:{' '}
                  <span className="font-mono font-bold uppercase text-amber-700">
                    {republishTargetJob.status}
                  </span>
                </div>
                {republishTargetJob.deadline && (
                  <div className="text-[11px] font-mono text-slate-400 mt-1">
                    Previous expiry date: {String(republishTargetJob.deadline).slice(0, 10)}
                  </div>
                )}
              </div>

              {republishError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-medium flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{republishError}</span>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  New Future Application Expiry Date *
                </label>
                <input
                  type="date"
                  required
                  value={republishDeadline}
                  onChange={(e) => setRepublishDeadline(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-xs focus:outline-none focus:border-blue-600"
                />
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Expired or archived jobs require an explicit future expiry date before they are restored to public search listings.
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    const id = republishTargetJob.id;
                    setRepublishTargetJob(null);
                    setSelectedJobId(id);
                    setIsModalOpen(true);
                  }}
                  className="text-blue-600 hover:underline font-bold cursor-pointer"
                >
                  Open Full Form to Edit Details First
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRepublishTargetJob(null)}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={republishing}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    {republishing ? 'Republishing...' : 'Confirm & Republish'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Visual Poster Lightbox Modal */}
      {posterViewerJob && posterViewerJob.poster_url && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPosterViewerJob(null)}
        >
          <div
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-800 flex items-center justify-between text-white">
              <div className="min-w-0">
                <div className="text-xs font-bold text-blue-400">Job Vacancy Poster</div>
                <div className="text-sm font-bold truncate">
                  {posterViewerJob.title} · {posterViewerJob.company_name}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={posterViewerJob.poster_url}
                  download={`${posterViewerJob.slug || 'job'}-poster.jpg`}
                  className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Poster</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPosterViewerJob(null)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-6 flex items-center justify-center max-h-[75vh] overflow-y-auto bg-slate-950">
              <img
                src={posterViewerJob.poster_url}
                alt={posterViewerJob.title}
                className="max-w-full max-h-[68vh] object-contain rounded-xl bg-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* Admin-Only Duplicate Comparison & Resolution Modal */}
      {duplicateReviewJob && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDuplicateReviewJob(null)}
        >
          <div
            className="bg-white rounded-2xl border border-amber-300 max-w-3xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-amber-500 text-slate-950 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-slate-950 shrink-0" />
                <div>
                  <h3 className="text-sm font-extrabold">
                    Admin Duplicate-Job Review ({duplicateReviewJob.duplicate_match_score || 85}% Similarity Match)
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-900">
                    Visible to Admins Only · Submitter sees status as Pending · Never shown to Public Viewers
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDuplicateReviewJob(null)}
                className="p-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 text-slate-950 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs max-h-[78vh] overflow-y-auto">
              {Array.isArray(duplicateReviewJob.duplicate_match_reasons) &&
                duplicateReviewJob.duplicate_match_reasons.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                    <div className="font-bold text-amber-950">
                      Detected Matching Signals (Normalized & Similarity Check):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {duplicateReviewJob.duplicate_match_reasons.map((reason, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-0.5 rounded-md bg-white border border-amber-300 font-bold text-[11px] text-amber-900"
                        >
                          {reason}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* New Flagged Submission */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                      New Submission (Flagged)
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {new Date(duplicateReviewJob.created_at).toLocaleString('en-GB')}
                    </span>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Job Title</div>
                    <div className="font-extrabold text-slate-900 text-sm">
                      {duplicateReviewJob.title}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Company</div>
                    <div className="font-bold text-slate-800">
                      {duplicateReviewJob.company_name}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-bold">Location</div>
                    <div className="text-slate-700">
                      {duplicateReviewJob.location_name}
                      {duplicateReviewJob.city ? ` · ${duplicateReviewJob.city}` : ''}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-bold">
                      Contact Details
                    </div>
                    <div className="font-mono text-[11px] text-slate-700">
                      WhatsApp/Phone: {duplicateReviewJob.whatsapp_number || 'N/A'}
                      <br />
                      Email: {duplicateReviewJob.contact_email || 'N/A'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-bold">
                      Submitter / Referrer
                    </div>
                    <div className="font-bold text-blue-700">
                      {duplicateReviewJob.referred_by_name ||
                        duplicateReviewJob.referrer_name ||
                        'Admin / Staff Submission'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase font-bold">
                      Description Excerpt
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-4 bg-white p-2 rounded border border-slate-200">
                      {duplicateReviewJob.description}
                    </p>
                  </div>
                </div>

                {/* Original Existing Job */}
                <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-emerald-200 pb-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                      1st / Original Job (Protected)
                    </span>
                    <span className="font-mono text-[10px] text-emerald-700">
                      {duplicateReviewJob.duplicate_matched_snapshot?.created_at
                        ? new Date(
                            duplicateReviewJob.duplicate_matched_snapshot.created_at
                          ).toLocaleString('en-GB')
                        : 'Existing Record'}
                    </span>
                  </div>
                  {duplicateReviewJob.duplicate_matched_snapshot ? (
                    <>
                      <div>
                        <div className="text-[10px] text-emerald-700 uppercase font-bold">
                          Job Title
                        </div>
                        <div className="font-extrabold text-slate-900 text-sm">
                          {duplicateReviewJob.duplicate_matched_snapshot.title}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-emerald-700 uppercase font-bold">
                          Company
                        </div>
                        <div className="font-bold text-slate-800">
                          {duplicateReviewJob.duplicate_matched_snapshot.company_name}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-emerald-700 uppercase font-bold">
                          Location & Status
                        </div>
                        <div className="text-slate-700">
                          {duplicateReviewJob.duplicate_matched_snapshot.location_name || 'N/A'}
                          {duplicateReviewJob.duplicate_matched_snapshot.city
                            ? ` · ${duplicateReviewJob.duplicate_matched_snapshot.city}`
                            : ''}{' '}
                          ·{' '}
                          <span className="font-mono font-bold uppercase text-emerald-800">
                            {duplicateReviewJob.duplicate_matched_snapshot.status}
                          </span>
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-emerald-700 uppercase font-bold">
                          Contact Details
                        </div>
                        <div className="font-mono text-[11px] text-slate-700">
                          WhatsApp/Phone:{' '}
                          {duplicateReviewJob.duplicate_matched_snapshot.whatsapp_number || 'N/A'}
                          <br />
                          Email:{' '}
                          {duplicateReviewJob.duplicate_matched_snapshot.contact_email || 'N/A'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-emerald-700 uppercase font-bold">
                          1st Uploader / Original Referrer
                        </div>
                        <div className="font-bold text-emerald-800">
                          {duplicateReviewJob.duplicate_matched_snapshot.referrer_name ||
                            'Direct / Admin Upload (Unchanged)'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-emerald-700 uppercase font-bold">
                          Description Excerpt
                        </div>
                        <p className="text-[11px] text-slate-600 line-clamp-4 bg-white p-2 rounded border border-emerald-200">
                          {duplicateReviewJob.duplicate_matched_snapshot.description_excerpt ||
                            'Matched against existing listing.'}
                        </p>
                      </div>
                    </>
                  ) : (
                    <div className="text-slate-500 py-6 text-center">
                      Matched Job ID: {duplicateReviewJob.duplicate_of_job_id || 'Existing Listing'}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-100 text-[11px] text-slate-700">
                <strong>Resolution Policy:</strong> If you confirm this is a duplicate, the new submission is cancelled and the original job and its 1st referrer assignment remain completely unchanged. If it is not a duplicate, the flag is cleared and this submission continues with its own submitter/referrer assignment.
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  disabled={resolvingDuplicate}
                  onClick={() =>
                    handleResolveDuplicate(duplicateReviewJob.id, 'confirm_duplicate')
                  }
                  className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer"
                >
                  Confirm Duplicate (Cancel New & Keep 1st Job Unchanged)
                </button>
                <button
                  type="button"
                  disabled={resolvingDuplicate}
                  onClick={() =>
                    handleResolveDuplicate(duplicateReviewJob.id, 'mark_not_duplicate')
                  }
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white font-bold text-xs cursor-pointer"
                >
                  Not a Duplicate (Keep in Workflow)
                </button>
                <button
                  type="button"
                  disabled={resolvingDuplicate}
                  onClick={() =>
                    handleResolveDuplicate(
                      duplicateReviewJob.id,
                      'mark_not_duplicate_and_publish'
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer"
                >
                  Not a Duplicate & Publish Live Now
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
