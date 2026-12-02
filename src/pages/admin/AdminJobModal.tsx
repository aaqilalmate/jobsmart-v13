import React, { useState, useEffect } from 'react';
import {
  X,
  Save,
  AlertCircle,
  FileImage,
  Eye,
  Download,
  Sparkles,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Loader2,
  ClipboardPaste,
  BadgeCheck,
} from 'lucide-react';
import {
  JobCategory,
  Location,
  Job,
  DuplicateMatchedJobSnapshot,
  AdminUser,
  CustomRole,
  JobAssignmentHistoryItem,
} from '../../types';
import {
  apiClient,
  hasJobPermission,
  isJobDeadlineExpired,
  isFutureDeadlineDate,
} from '../../lib/api';
import { NaturalImageUploader } from '../../components/Image16x9Uploader';

interface AdminJobModalProps {
  jobId: string | null; // null means new job
  onClose: () => void;
  onSaved: () => void;
}

export const AdminJobModal: React.FC<AdminJobModalProps> = ({ jobId, onClose, onSaved }) => {
  const [categories, setCategories] = useState<JobCategory[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [referrers, setReferrers] = useState<AdminUser[]>([]);
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);
  const [customRoles, setCustomRoles] = useState<CustomRole[]>([]);
  const [assignmentHistory, setAssignmentHistory] = useState<JobAssignmentHistoryItem[]>([]);
  const [, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showFullPoster, setShowFullPoster] = useState(false);
  const [originalStatus, setOriginalStatus] = useState<string | null>(null);

  // Smart Paste State (Admin Form Only — Never Auto-Publishes)
  const [aiDrawerOpen, setAiDrawerOpen] = useState(!jobId);
  const [rawPasteText, setRawPasteText] = useState('');
  const [extractingAi, setExtractingAi] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const [showMultiDistricts, setShowMultiDistricts] = useState(false);
  const [duplicateWarningModal, setDuplicateWarningModal] = useState<{
    savedJob: Job;
    score: number;
    reasons: string[];
    matched: DuplicateMatchedJobSnapshot;
  } | null>(null);
  const [resolvingDuplicate, setResolvingDuplicate] = useState(false);

  const [form, setForm] = useState({
    title: '',
    company_name: '',
    category_id: '',
    location_id: '',
    city: '',
    additional_districts: [] as string[],
    is_all_island: false,
    employment_type: 'Full-Time',
    workplace_type: 'On-site',
    salary_min: '',
    salary_max: '',
    salary_currency: 'LKR',
    salary_visible: true,
    description: '',
    responsibilities: '',
    requirements: '',
    experience_level: 'Mid Level (2-4 years)',
    application_method: 'whatsapp',
    career_url: '',
    whatsapp_number: '+94720312630',
    contact_email: '',
    external_instructions: '',
    deadline: '',
    featured: false,
    is_verified: false,
    status: 'draft',
    poster_url: '' as string | null,
    image_url: '' as string | null,
    referred_by_id: '' as string,
    referred_by_name: '' as string,
    referred_by_email: '' as string,
  });

  const canPublishJob = !currentUser || hasJobPermission(currentUser, 'publish', customRoles);
  const canVerifyJob = !currentUser || hasJobPermission(currentUser, 'verify', customRoles);

  useEffect(() => {
    async function init() {
      setLoading(true);
      try {
        const [cats, locs, usersList, me, rolesList] = await Promise.all([
          apiClient.getCategories(),
          apiClient.getLocations(),
          apiClient.getAdminUsers().catch(() => []),
          apiClient.getAdminMe().catch(() => null),
          apiClient.getCustomRoles().catch(() => []),
        ]);
        if (cats) setCategories(cats);
        if (locs) setLocations(locs);
        if (me) setCurrentUser(me);
        if (rolesList) setCustomRoles(rolesList);
        if (Array.isArray(usersList)) {
          setReferrers(
            usersList.filter(
              (u) =>
                (u.role === 'referrer' || u.portal_access === 'referrer') &&
                Boolean(u.is_active)
            )
          );
        }

        if (jobId) {
          const j = await apiClient.getAdminJobById(jobId);
          if (j) {
            setOriginalStatus(j.status || 'draft');
            setAssignmentHistory(Array.isArray(j.assignment_history) ? j.assignment_history : []);
            const addDist = Array.isArray(j.additional_districts) ? j.additional_districts : [];
            if (addDist.length > 0 || j.is_all_island) {
              setShowMultiDistricts(true);
            }
            setForm({
              title: j.title || '',
              company_name: j.company_name || '',
              category_id: j.category_id || '',
              location_id: j.location_id || '',
              city: j.city || '',
              additional_districts: addDist,
              is_all_island: Boolean(j.is_all_island),
              employment_type: j.employment_type || 'Full-Time',
              workplace_type: j.workplace_type || 'On-site',
              salary_min: j.salary_min ? j.salary_min.toString() : '',
              salary_max: j.salary_max ? j.salary_max.toString() : '',
              salary_currency: j.salary_currency || 'LKR',
              salary_visible: Boolean(j.salary_visible),
              description: j.description || '',
              responsibilities: j.responsibilities || '',
              requirements: j.requirements || '',
              experience_level: j.experience_level || '',
              application_method: j.application_method || 'whatsapp',
              career_url: j.career_url || '',
              whatsapp_number: j.whatsapp_number || '',
              contact_email: j.contact_email || '',
              external_instructions: j.external_instructions || '',
              deadline: j.deadline ? j.deadline.split('T')[0] : '',
              featured: Boolean(j.featured),
              is_verified: Boolean(j.is_verified),
              status: j.status || 'draft',
              poster_url: j.image_url || j.poster_url || null,
              image_url: j.image_url || j.poster_url || null,
              referred_by_id: j.referred_by_id || j.referrer_id || '',
              referred_by_name: j.referred_by_name || j.referrer_name || '',
              referred_by_email: j.referred_by_email || '',
            });
          }
        } else if (cats && cats.length > 0 && locs && locs.length > 0) {
          setForm((prev) => ({
            ...prev,
            category_id: prev.category_id || cats[0].id,
            location_id: prev.location_id || locs[0].id,
          }));
        }
      } catch (err) {
        console.error('Failed to init job modal:', err);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [jobId]);

  const handleSmartPaste = async () => {
    if (!rawPasteText || rawPasteText.trim().length < 15) {
      setError('Please paste an authorized job description (at least 15 characters) before extracting.');
      return;
    }

    setExtractingAi(true);
    setError(null);
    setAiNotice(null);

    try {
      const result = await apiClient.extractJobFromText(rawPasteText);
      if (!result.success || !result.extracted) {
        setError(result.error || 'Could not extract job details. Please try again or fill manually.');
        return;
      }

      const ext = result.extracted;
      const matchedCat =
        categories.find(
          (c) =>
            c.id.toLowerCase() === String(ext.category_id || '').toLowerCase() ||
            c.slug.toLowerCase() === String(ext.category_id || '').toLowerCase() ||
            c.name.toLowerCase() === String(ext.category_id || '').toLowerCase()
        ) || categories[0];

      const matchedLoc =
        locations.find(
          (l) =>
            l.id.toLowerCase() === String(ext.location_id || '').toLowerCase() ||
            l.slug.toLowerCase() === String(ext.location_id || '').toLowerCase() ||
            l.name.toLowerCase() === String(ext.location_id || '').toLowerCase()
        ) || locations[0];

      setForm((prev) => ({
        ...prev,
        title: ext.title || prev.title,
        company_name: ext.company_name || prev.company_name,
        category_id: matchedCat?.id || prev.category_id,
        location_id: matchedLoc?.id || prev.location_id,
        employment_type: ext.employment_type || prev.employment_type,
        workplace_type: ext.workplace_type || prev.workplace_type,
        salary_min:
          ext.salary_min && Number(ext.salary_min) > 0 ? String(ext.salary_min) : prev.salary_min,
        salary_max:
          ext.salary_max && Number(ext.salary_max) > 0 ? String(ext.salary_max) : prev.salary_max,
        salary_currency: ext.salary_currency || prev.salary_currency || 'LKR',
        salary_visible:
          typeof ext.salary_visible === 'boolean' ? ext.salary_visible : prev.salary_visible,
        description: ext.description || prev.description,
        responsibilities: ext.responsibilities || prev.responsibilities,
        requirements: ext.requirements || prev.requirements,
        experience_level: ext.experience_level || prev.experience_level,
        application_method: ext.application_method || prev.application_method,
        whatsapp_number: ext.whatsapp_number || prev.whatsapp_number,
        contact_email: ext.contact_email || prev.contact_email,
        career_url: ext.career_url || prev.career_url,
        external_instructions: ext.external_instructions || prev.external_instructions,
        deadline: ext.deadline ? String(ext.deadline).split('T')[0] : prev.deadline,
        // Never publish automatically: always set to draft for Admin review
        status: 'draft',
      }));

      setAiNotice(
        'Fields extracted into the form as Draft. Please review and edit all details below before saving.'
      );
      setAiDrawerOpen(false);
    } catch (err: any) {
      setError(err?.message || 'Error extracting job description.');
    } finally {
      setExtractingAi(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.company_name || !form.description) {
      setError('Title, Company Name, and Description are required.');
      return;
    }

    // Validate future expiry date when publishing or republishing an expired/archived job
    if (form.status === 'published') {
      if (form.deadline && isJobDeadlineExpired(form.deadline)) {
        setError(
          `Cannot publish a vacancy with a past deadline (${form.deadline}). Please select a valid future deadline date or save as Draft/Expired.`
        );
        return;
      }
      if (
        (originalStatus === 'expired' || originalStatus === 'archived') &&
        !isFutureDeadlineDate(form.deadline)
      ) {
        setError(
          'To republish an Expired or Archived vacancy, please specify a valid future Application Deadline date.'
        );
        return;
      }
    }

    setSaving(true);
    setError(null);

    try {
      const selectedRef = referrers.find((r) => r.id === form.referred_by_id);
      const result = await apiClient.saveAdminJob(jobId, {
        ...form,
        salary_min: form.salary_min ? parseFloat(form.salary_min) : null,
        salary_max: form.salary_max ? parseFloat(form.salary_max) : null,
        salary_visible: form.salary_visible ? 1 : 0,
        featured: canVerifyJob ? (form.featured ? 1 : 0) : undefined,
        is_verified: canVerifyJob ? Boolean(form.is_verified) : undefined,
        status: canPublishJob ? form.status : originalStatus || 'draft',
        image_url: form.image_url || form.poster_url || null,
        poster_url: form.image_url || form.poster_url || null,
        referred_by_id: form.referred_by_id || null,
        referred_by_name: selectedRef?.full_name || form.referred_by_name || null,
        referred_by_email: selectedRef?.email || form.referred_by_email || null,
      });

      if (!result.success) {
        throw new Error(result.error || 'Failed to save job');
      }

      const anyRes = result as any;
      if (anyRes.duplicateDetected && anyRes.duplicateMatch?.matchedSnapshot && result.job) {
        setDuplicateWarningModal({
          savedJob: result.job,
          score: anyRes.duplicateMatch.score || 85,
          reasons: anyRes.duplicateMatch.reasons || ['Likely duplicate of an existing job'],
          matched: anyRes.duplicateMatch.matchedSnapshot,
        });
        return;
      }

      onSaved();
    } catch (err: any) {
      setError(err.message || 'Error saving vacancy.');
    } finally {
      setSaving(false);
    }
  };

  const handleInstantDuplicateResolution = async (
    action: 'keep_pending' | 'confirm_duplicate' | 'mark_not_duplicate' | 'mark_not_duplicate_and_publish'
  ) => {
    if (!duplicateWarningModal) return;
    if (action === 'keep_pending') {
      setDuplicateWarningModal(null);
      onSaved();
      return;
    }
    setResolvingDuplicate(true);
    try {
      await apiClient.resolveJobDuplicateReview(duplicateWarningModal.savedJob.id, action);
      setDuplicateWarningModal(null);
      onSaved();
    } catch (err: any) {
      setError(err?.message || 'Failed to resolve duplicate review.');
    } finally {
      setResolvingDuplicate(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-3xl my-8 overflow-hidden shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-slate-50">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {jobId ? 'Edit Job Vacancy' : 'Create New Job Vacancy'}
            </h2>
            <p className="text-xs text-slate-500">
              Fill in vacancy details manually or extract from an authorized job description for review.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-red-50 text-xs text-red-700 flex items-center gap-2 border border-red-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {aiNotice && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-blue-50 text-xs text-blue-800 flex items-center justify-between gap-2 border border-blue-200">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
              <span>{aiNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setAiNotice(null)}
              className="text-[11px] font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Smart Paste Drawer (Strictly in Admin Job Form) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 overflow-hidden">
            <button
              type="button"
              onClick={() => setAiDrawerOpen(!aiDrawerOpen)}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-100/80 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    Paste Authorized Job Description (Smart Paste)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Extracts structured fields into this form as a Draft for manual review — never publishes automatically
                  </div>
                </div>
              </div>
              {aiDrawerOpen ? (
                <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
              )}
            </button>

            {aiDrawerOpen && (
              <div className="p-4 pt-2 border-t border-slate-200 space-y-3 bg-white">
                <textarea
                  rows={4}
                  value={rawPasteText}
                  onChange={(e) => setRawPasteText(e.target.value)}
                  placeholder="Paste the raw authorized job advertisement text here (including title, company, requirements, salary, WhatsApp/email, and closing date)..."
                  className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    Processed securely on the server · Sets status to Draft for review
                  </span>
                  <div className="flex items-center gap-2">
                    {rawPasteText && (
                      <button
                        type="button"
                        onClick={() => setRawPasteText('')}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        Clear Text
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={extractingAi || !rawPasteText.trim()}
                      onClick={handleSmartPaste}
                      className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
                    >
                      {extractingAi ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Extracting Fields...</span>
                        </>
                      ) : (
                        <>
                          <ClipboardPaste className="w-3.5 h-3.5" />
                          <span>Extract into Form Fields</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Job Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Senior Software Engineer"
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Company Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.company_name}
                onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                placeholder="e.g. Virtusa Sri Lanka"
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Industry Category
              </label>
              <select
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 cursor-pointer"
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
                value={form.workplace_type}
                onChange={(e) => {
                  const nextWp = e.target.value as any;
                  setForm((prev) => ({
                    ...prev,
                    workplace_type: nextWp,
                    location_id:
                      nextWp === 'Remote' && !prev.location_id
                        ? 'online'
                        : nextWp !== 'Remote' && prev.location_id === 'online'
                        ? locations[0]?.id || 'loc_01'
                        : prev.location_id,
                  }));
                }}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              >
                <option value="On-site">On-site</option>
                <option value="Hybrid">Hybrid</option>
                <option value="Remote">Remote / Online Work (Visible in All Districts)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Primary Location District{' '}
                {form.workplace_type === 'Remote' && (
                  <span className="text-emerald-700 font-normal">(Optional for Online)</span>
                )}
              </label>
              <select
                value={form.location_id}
                onChange={(e) => setForm({ ...form, location_id: e.target.value })}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                {form.workplace_type === 'Remote' && (
                  <option value="online">
                    Online / All Districts (No Specific District Required)
                  </option>
                )}
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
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
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="e.g. Dehiwala, Bambalapitiya, Kandy City"
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Employment Type
              </label>
              <select
                value={form.employment_type}
                onChange={(e) => setForm({ ...form, employment_type: e.target.value as any })}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              >
                <option value="Full-Time">Full-Time</option>
                <option value="Part-Time">Part-Time</option>
                <option value="Contract">Contract</option>
                <option value="Internship">Internship</option>
                <option value="Temporary">Temporary</option>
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
                    {form.workplace_type === 'Remote'
                      ? 'Online / Remote works automatically appear in all district filtered searches.'
                      : 'Select additional districts if this vacancy has branches across multiple districts.'}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_all_island}
                      onChange={(e) =>
                        setForm((prev) => ({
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
                      : `+ Select Branch Districts (${form.additional_districts.length})`}
                  </button>
                </div>
              </div>

              {showMultiDistricts && (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 pt-2 border-t border-slate-200">
                  {locations
                    .filter((l) => l.id !== form.location_id)
                    .map((loc) => {
                      const checked =
                        form.is_all_island ||
                        form.additional_districts.includes(loc.id);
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
                              setForm((prev) => {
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
                Min Salary (LKR)
              </label>
              <input
                type="number"
                value={form.salary_min}
                onChange={(e) => setForm({ ...form, salary_min: e.target.value })}
                placeholder="e.g. 150000"
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Max Salary (LKR)
              </label>
              <input
                type="number"
                value={form.salary_max}
                onChange={(e) => setForm({ ...form, salary_max: e.target.value })}
                placeholder="e.g. 250000"
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Application Deadline
                {(originalStatus === 'expired' || originalStatus === 'archived') &&
                  form.status === 'published' && (
                    <span className="text-amber-600 ml-1">(Future Date Required)</span>
                  )}
              </label>
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500 font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Experience Level
              </label>
              <input
                type="text"
                value={form.experience_level}
                onChange={(e) => setForm({ ...form, experience_level: e.target.value })}
                placeholder="e.g. 2+ years"
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Job Description <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={4}
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Responsibilities
              </label>
              <textarea
                rows={3}
                value={form.responsibilities}
                onChange={(e) => setForm({ ...form, responsibilities: e.target.value })}
                placeholder="List key daily responsibilities..."
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Requirements
              </label>
              <textarea
                rows={3}
                value={form.requirements}
                onChange={(e) => setForm({ ...form, requirements: e.target.value })}
                placeholder="Qualifications and skills required..."
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* Application Routing */}
          <div className="p-4 bg-slate-50 rounded-xl space-y-4 border border-slate-200">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Application Channels
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                  WhatsApp Number
                </label>
                <input
                  type="text"
                  value={form.whatsapp_number}
                  onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })}
                  placeholder="+94720312630"
                  className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                  Career Portal URL
                </label>
                <input
                  type="url"
                  value={form.career_url}
                  onChange={(e) => setForm({ ...form, career_url: e.target.value })}
                  placeholder="https://company.lk/careers"
                  className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                  Contact Email
                </label>
                <input
                  type="email"
                  value={form.contact_email}
                  onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                  placeholder="careers@company.lk"
                  className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* Publishing & Admin Verification Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Publication Status
              </label>
              <select
                value={form.status}
                disabled={!canPublishJob}
                onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold disabled:opacity-60"
              >
                <option value="draft">Draft (Review Required)</option>
                <option value="pending_approval">Pending Review</option>
                <option value="published">Published (Live)</option>
                <option value="expired">Expired (Hidden Publicly)</option>
                <option value="archived">Archived (Private Vault)</option>
              </select>
            </div>

            <div className="flex items-center pt-6">
              <label className="flex items-center gap-2 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-lg cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canVerifyJob}
                  checked={form.is_verified}
                  onChange={(e) => setForm({ ...form, is_verified: e.target.checked })}
                  className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                />
                <BadgeCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Verified Job Badge</span>
              </label>
            </div>

            <div className="flex items-center pt-6">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canVerifyJob}
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                  className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4"
                />
                <span>Mark as Featured Vacancy</span>
              </label>
            </div>

            <div className="flex items-center pt-6">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.salary_visible}
                  onChange={(e) => setForm({ ...form, salary_visible: e.target.checked })}
                  className="rounded text-blue-600 focus:ring-blue-500 h-4 w-4"
                />
                <span>Show Salary Publicly</span>
              </label>
            </div>
          </div>

          {/* Referrer Attribution & Audit History */}
          <div className="p-4 bg-slate-50 rounded-xl space-y-3 border border-slate-200">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <h4 className="text-xs font-bold text-slate-900">
                  Assigned Referrer Attribution (Optional)
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Assign, change, or clear the referrer credited with this vacancy. Every change is logged below.
                </p>
              </div>
              <div>
                <select
                  value={form.referred_by_id}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const chosen = referrers.find((r) => r.id === nextId);
                    setForm((prev) => ({
                      ...prev,
                      referred_by_id: nextId,
                      referred_by_name: chosen?.full_name || '',
                      referred_by_email: chosen?.email || '',
                    }));
                  }}
                  className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-lg font-semibold"
                >
                  <option value="">No Referrer Assigned (Direct Admin / Employer)</option>
                  {referrers.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.full_name} (@{r.username} · {r.email})
                    </option>
                  ))}
                  {form.referred_by_id &&
                    !referrers.some((r) => r.id === form.referred_by_id) && (
                      <option value={form.referred_by_id}>
                        {form.referred_by_name || form.referred_by_id}
                      </option>
                    )}
                </select>
              </div>
            </div>

            {assignmentHistory.length > 0 && (
              <div className="pt-2 border-t border-slate-200/80 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-700">
                  Assignment Audit Trail ({assignmentHistory.length})
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1 text-[11px] text-slate-600">
                  {assignmentHistory.map((h, i) => (
                    <div
                      key={i}
                      className="flex flex-wrap items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200/70"
                    >
                      <span>
                        <strong className="uppercase">{h.action}</strong>:{' '}
                        {h.previous_referrer_name || 'None'} →{' '}
                        <strong>{h.new_referrer_name || 'None'}</strong>
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        by @{h.assigned_by} · {new Date(h.assigned_at).toLocaleString('en-GB')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Optional Natural Aspect Job Image Upload & Visual Preview */}
          <div className="p-4 bg-slate-50 rounded-xl space-y-3 border border-slate-200">
            <NaturalImageUploader
              label="Optional Job Image / Poster"
              helperText="Upload any landscape, square, or portrait poster/banner for this vacancy. Preserves its original aspect ratio cleanly without cropping."
              value={form.image_url || form.poster_url}
              onChange={(dataUrl) =>
                setForm((prev) => ({
                  ...prev,
                  image_url: dataUrl,
                  poster_url: dataUrl,
                }))
              }
            />
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-6 py-2.5 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : jobId ? 'Update Vacancy' : 'Save Vacancy'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Full-Screen Poster Lightbox inside AdminJobModal */}
      {showFullPoster && form.poster_url && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowFullPoster(false)}
        >
          <div
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-800 flex items-center justify-between text-white">
              <div className="font-bold text-sm truncate">
                {form.title || 'Job Poster'} · {form.company_name}
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={form.poster_url}
                  download={`${form.title || 'job'}-poster.jpg`}
                  className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Poster</span>
                </a>
                <button
                  type="button"
                  onClick={() => setShowFullPoster(false)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-6 flex items-center justify-center max-h-[75vh] overflow-y-auto bg-slate-950">
              <img
                src={form.poster_url}
                alt={form.title || 'Job Poster'}
                className="max-w-full max-h-[68vh] object-contain rounded-xl bg-white"
              />
            </div>
          </div>
        </div>
      )}

      {/* Instant Duplicate Job Detection Warning Modal */}
      {duplicateWarningModal && (
        <div className="fixed inset-0 z-[70] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-amber-300 max-w-2xl w-full overflow-hidden shadow-2xl">
            <div className="p-4 bg-amber-500 text-slate-950 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-slate-950 shrink-0" />
                <div>
                  <h3 className="text-sm font-extrabold">
                    Likely Duplicate Job Detected ({duplicateWarningModal.score}% Match)
                  </h3>
                  <p className="text-[11px] font-semibold text-slate-900">
                    Held in Pending Admin Approval with Duplicate Flag · Hidden from Public Viewers
                  </p>
                </div>
              </div>
            </div>

            <div className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 space-y-1.5">
                <div className="font-bold">
                  Why this submission was flagged for manual Admin review:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {duplicateWarningModal.reasons.map((r, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded-md bg-white border border-amber-300 font-bold text-[11px] text-amber-900"
                    >
                      {r}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-amber-800 pt-1">
                  The 1st original job and its referrer attribution remain untouched. Choose how to handle this new submission below:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                    New Submission (Held as Pending)
                  </div>
                  <div className="font-bold text-slate-900 text-sm">
                    {duplicateWarningModal.savedJob.title}
                  </div>
                  <div className="text-slate-600 font-semibold">
                    {duplicateWarningModal.savedJob.company_name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Location: {duplicateWarningModal.savedJob.location_name}
                    {duplicateWarningModal.savedJob.city ? ` (${duplicateWarningModal.savedJob.city})` : ''}
                  </div>
                  <div className="text-[11px] font-mono text-slate-600">
                    Contact: {duplicateWarningModal.savedJob.whatsapp_number || duplicateWarningModal.savedJob.contact_email || 'N/A'}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                    1st / Original Existing Job ({duplicateWarningModal.matched.status})
                  </div>
                  <div className="font-bold text-slate-900 text-sm">
                    {duplicateWarningModal.matched.title}
                  </div>
                  <div className="text-slate-700 font-semibold">
                    {duplicateWarningModal.matched.company_name}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    Location: {duplicateWarningModal.matched.location_name || 'N/A'}
                    {duplicateWarningModal.matched.city ? ` (${duplicateWarningModal.matched.city})` : ''}
                  </div>
                  <div className="text-[11px] font-mono text-slate-600">
                    Contact: {duplicateWarningModal.matched.whatsapp_number || duplicateWarningModal.matched.contact_email || 'N/A'}
                  </div>
                  {duplicateWarningModal.matched.referrer_name && (
                    <div className="text-[11px] font-bold text-emerald-800">
                      Original Referrer: {duplicateWarningModal.matched.referrer_name} (Protected)
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  disabled={resolvingDuplicate}
                  onClick={() => handleInstantDuplicateResolution('confirm_duplicate')}
                  className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs cursor-pointer"
                >
                  Confirm Duplicate (Cancel New & Keep 1st Job)
                </button>
                <button
                  type="button"
                  disabled={resolvingDuplicate}
                  onClick={() => handleInstantDuplicateResolution('keep_pending')}
                  className="px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-xs cursor-pointer"
                >
                  Keep in Pending Duplicate Review
                </button>
                <button
                  type="button"
                  disabled={resolvingDuplicate}
                  onClick={() =>
                    handleInstantDuplicateResolution(
                      form.status === 'published' ? 'mark_not_duplicate_and_publish' : 'mark_not_duplicate'
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer"
                >
                  {form.status === 'published'
                    ? 'Not a Duplicate (Publish Live)'
                    : 'Not a Duplicate (Clear Flag)'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
