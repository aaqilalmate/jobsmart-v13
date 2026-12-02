import React, { useState, useEffect } from 'react';
import {
  X,
  Palette,
  AlertCircle,
  Sparkles,
  CheckCircle2,
  FileImage,
  Eye,
  Download,
  ZoomIn,
  Upload,
} from 'lucide-react';
import { AdRequest, AdRequestFile, PosterVersion } from '../../types';
import { apiClient, getRequestVisualPosters, VisualPosterItem } from '../../lib/api';

interface AdminRequestModalProps {
  requestId: string;
  onClose: () => void;
  onUpdated: () => void;
}

export const AdminRequestModal: React.FC<AdminRequestModalProps> = ({
  requestId,
  onClose,
  onUpdated,
}) => {
  const [request, setRequest] = useState<AdRequest | null>(null);
  const [files, setFiles] = useState<AdRequestFile[]>([]);
  const [posterVersions, setPosterVersions] = useState<PosterVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [status, setStatus] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [internalNotes, setInternalNotes] = useState('');

  const [completedPosterFile, setCompletedPosterFile] = useState<File | null>(null);
  const [posterNotes, setPosterNotes] = useState('');
  const [uploadingPoster, setUploadingPoster] = useState(false);

  // Visual Poster Lightbox inside modal
  const [lightboxItem, setLightboxItem] = useState<VisualPosterItem | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await apiClient.getAdminRequestById(requestId);
      if (data && data.request) {
        setRequest(data.request);
        setFiles(data.files || []);
        setPosterVersions(data.posterVersions || []);
        setStatus(data.request.status);
        setPaymentStatus(data.request.payment_status);
        setPaymentReference(data.request.payment_reference || '');
        setPaymentNotes(data.request.payment_notes || '');
        setInternalNotes(data.request.internal_notes || '');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [requestId]);

  const handleSaveStatus = async () => {
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await apiClient.updateAdminRequest(requestId, {
        status: status as any,
        payment_status: paymentStatus as any,
        payment_reference: paymentReference,
        payment_notes: paymentNotes,
        internal_notes: internalNotes,
      });
      setSuccessMsg('Request status and payment details saved.');
      onUpdated();
      loadData();
    } catch (err: any) {
      setError(err.message || 'Error updating request');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPoster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completedPosterFile) return;

    setUploadingPoster(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await apiClient.uploadCompletedPoster(requestId, completedPosterFile, posterNotes);
      setCompletedPosterFile(null);
      setPosterNotes('');
      setSuccessMsg('Visual job poster saved to Firebase and ready for preview.');
      loadData();
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to upload completed poster');
    } finally {
      setUploadingPoster(false);
    }
  };

  const handleAttachEmployerFile = async (
    file: File | null,
    fileType: 'poster' | 'logo' | 'supporting' = 'poster',
    replaceFileId?: string
  ) => {
    if (!file) return;
    setUploadingPoster(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await apiClient.attachFileToAdRequest(requestId, file, fileType, replaceFileId);
      setSuccessMsg(`Real uploaded ${fileType} ("${file.name}") saved to Firebase.`);
      await loadData();
      onUpdated();
    } catch (err: any) {
      setError(err.message || 'Failed to save poster file to Firebase.');
    } finally {
      setUploadingPoster(false);
    }
  };

  const handleConvertToJob = async () => {
    setConverting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiClient.convertRequestToJob(requestId);
      if (!res.success) throw new Error(res.error || 'Failed to convert to vacancy');
      setSuccessMsg(`Vacancy published to live directory (slug: ${res.slug})`);
      onUpdated();
      loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setConverting(false);
    }
  };

  if (loading || !request) {
    return (
      <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 max-w-sm w-full text-center text-xs text-slate-500">
          Loading request details...
        </div>
      </div>
    );
  }

  const visualPosters = getRequestVisualPosters(request);
  const primaryPoster = visualPosters[0] || null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-4xl my-8 overflow-hidden shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-blue-700">
                {request.reference_no}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900">
                {request.package_type === 'free_web'
                  ? 'Free Website (Rs. 0)'
                  : request.package_type === 'featured_2400'
                  ? 'Featured Reach (Rs. 2,400/=)'
                  : 'Social Share (Rs. 1,000/=)'}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded capitalize bg-blue-100 text-blue-800">
                {request.has_poster || visualPosters.length > 0
                  ? 'Has Job Poster'
                  : 'Needs Poster Design'}
              </span>
            </div>
            <h2 className="text-base font-bold text-slate-900 truncate">
              {request.job_title} · {request.employer_name}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {primaryPoster && (
              <button
                type="button"
                onClick={() => setLightboxItem(primaryPoster)}
                className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <FileImage className="w-3.5 h-3.5" />
                <span>View Uploaded Poster</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-red-50 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-emerald-50 text-xs text-emerald-800 flex items-center gap-2 border border-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto text-xs">
          {/* Top Status & Payment Bar */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full text-xs font-semibold p-2 bg-white border border-slate-200 rounded-lg cursor-pointer"
              >
                <option value="pending_review">Pending Review</option>
                <option value="awaiting_payment">Awaiting Payment</option>
                <option value="approved">Approved</option>
                <option value="in_progress">In Progress (Design)</option>
                <option value="ready_to_publish">Ready to Publish</option>
                <option value="completed">Completed (Published)</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">Payment</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
                className="w-full text-xs font-semibold p-2 bg-white border border-slate-200 rounded-lg cursor-pointer"
              >
                <option value="unpaid">Unpaid</option>
                <option value="pending_verification">Pending Verification</option>
                <option value="paid">Paid</option>
                <option value="waived">Waived</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveStatus}
                className="w-full bg-blue-700 hover:bg-blue-800 text-white font-semibold text-xs py-2 px-3 rounded-lg cursor-pointer"
              >
                {saving ? 'Updating...' : 'Save Status'}
              </button>
            </div>
          </div>

          {/* Quick Publish Vacancy Action */}
          <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="font-bold text-blue-900">Publish to Live Directory</div>
              <div className="text-[11px] text-blue-700">
                Converts this request (along with any uploaded poster) directly into a live vacancy on Jobsmart.lk
              </div>
            </div>
            <button
              onClick={handleConvertToJob}
              disabled={converting}
              className="inline-flex items-center justify-center gap-1.5 bg-blue-700 hover:bg-blue-800 text-white font-semibold text-xs px-4 py-2 rounded-lg cursor-pointer shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{converting ? 'Publishing...' : 'Convert to Vacancy'}</span>
            </button>
          </div>

          {/* VISUAL UPLOADED JOB POSTER GALLERY */}
          {visualPosters.length > 0 && (
            <div className="p-5 rounded-2xl bg-slate-900 text-white space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileImage className="w-4 h-4 text-blue-400" />
                  <span className="font-bold text-sm">
                    Visual Uploaded Job Poster & Artwork ({visualPosters.length})
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  Click any poster image or button below to view full screen or download
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {visualPosters.map((item) => (
                  <div
                    key={item.id}
                    className="bg-slate-800/90 border border-slate-700 rounded-xl p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div
                      onClick={() => setLightboxItem(item)}
                      className="relative group rounded-lg overflow-hidden bg-slate-950 border border-slate-700 h-52 flex items-center justify-center cursor-pointer"
                    >
                      {item.url.startsWith('data:application/pdf') ? (
                        <div className="text-center p-4 space-y-2">
                          <FileImage className="w-10 h-10 text-blue-400 mx-auto" />
                          <div className="text-xs font-bold text-white">PDF Poster Document</div>
                          <div className="text-[11px] text-slate-400">{item.filename}</div>
                        </div>
                      ) : (
                        <img
                          src={item.url}
                          alt={item.filename}
                          className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      <div className="absolute inset-0 bg-slate-950/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <span className="inline-flex items-center gap-1.5 bg-blue-600 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-lg">
                          <ZoomIn className="w-4 h-4" />
                          <span>View Full Size</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{item.label}</div>
                        <div className="text-[11px] text-slate-400 truncate font-mono">
                          {item.filename}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setLightboxItem(item)}
                          className="inline-flex items-center gap-1 bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                        <a
                          href={item.url}
                          download={item.filename || `${request.reference_no}-poster.jpg`}
                          className="inline-flex items-center gap-1 bg-slate-700 hover:bg-slate-600 text-white font-semibold text-[11px] px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Submitted Request Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1.5">
              <div className="font-bold text-slate-900 pb-1 border-b">Employer & Contact</div>
              <div>
                Employer: <strong>{request.employer_name}</strong>
              </div>
              <div>
                Contact: <strong>{request.contact_person}</strong> ({request.phone})
              </div>
              <div>Email: {request.email}</div>
            </div>
            <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1.5">
              <div className="font-bold text-slate-900 pb-1 border-b">Vacancy Specs</div>
              <div>
                Title: <strong>{request.job_title}</strong>
              </div>
              <div>
                Location: {request.location} · {request.employment_type || 'Full-Time'}
              </div>
              <div>Salary: {request.salary_info || 'Negotiable'}</div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-2">
            <div className="font-bold text-slate-900 pb-1 border-b">Job Description</div>
            <p className="text-slate-700 whitespace-pre-line leading-relaxed">
              {request.job_description}
            </p>
          </div>

          {/* Poster Design Brief & Admin Poster Upload (Available for all requests) */}
          <div className="p-4 rounded-xl bg-purple-50 border border-purple-200 space-y-3">
            <div className="font-bold text-purple-900 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-purple-700" />
                <span>Poster Design Brief & Upload New/Final Poster</span>
              </span>
              <span className="text-[11px] font-semibold text-purple-700">
                Upload or replace visual job poster anytime
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-purple-900">
              <div>WhatsApp: {request.poster_whatsapp || request.phone}</div>
              <div>Email: {request.poster_email || request.email}</div>
              <div>Colors: {request.brand_colors || 'Default'}</div>
              <div>Notes: {request.design_instructions || 'None'}</div>
            </div>

            {/* Upload Completed Poster */}
            <form onSubmit={handleUploadPoster} className="pt-2 flex flex-col sm:flex-row gap-2">
              <input
                type="file"
                required
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setCompletedPosterFile(e.target.files?.[0] || null)}
                className="text-xs file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-purple-100 file:text-purple-800 file:font-semibold cursor-pointer"
              />
              <input
                type="text"
                placeholder="Poster version notes (optional)..."
                value={posterNotes}
                onChange={(e) => setPosterNotes(e.target.value)}
                className="text-xs p-2 bg-white border border-slate-200 rounded-lg flex-1"
              />
              <button
                type="submit"
                disabled={uploadingPoster || !completedPosterFile}
                className="inline-flex items-center justify-center gap-1.5 bg-purple-700 hover:bg-purple-800 text-white font-semibold text-xs px-4 py-2 rounded-lg cursor-pointer shrink-0 disabled:opacity-40"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingPoster ? 'Uploading...' : 'Save Visual Poster'}</span>
              </button>
            </form>

            {/* Versions list */}
            {posterVersions.length > 0 && (
              <div className="space-y-2 pt-2">
                {posterVersions.map((v) => {
                  const matchedVisual = visualPosters.find((vp) => vp.id === v.id);
                  return (
                    <div
                      key={v.id}
                      className="p-2.5 bg-white/80 rounded-lg flex flex-wrap items-center justify-between gap-2 text-purple-900 border border-purple-200"
                    >
                      <div className="flex items-center gap-2">
                        <FileImage className="w-4 h-4 text-purple-700 shrink-0" />
                        <span>
                          <strong>Version {v.version_number}</strong> (
                          {new Date(v.created_at).toLocaleDateString()}) —{' '}
                          <span className="font-mono text-purple-700">{v.file_path}</span>
                        </span>
                      </div>

                      {matchedVisual && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setLightboxItem(matchedVisual)}
                            className="inline-flex items-center gap-1 bg-purple-700 hover:bg-purple-800 text-white font-bold text-[11px] px-2.5 py-1 rounded-md cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>View Poster</span>
                          </button>
                          <a
                            href={matchedVisual.url}
                            download={v.file_path || `${request.reference_no}-v${v.version_number}.jpg`}
                            className="inline-flex items-center gap-1 bg-purple-100 hover:bg-purple-200 text-purple-900 font-semibold text-[11px] px-2.5 py-1 rounded-md cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>Download</span>
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Uploaded Files List with Visual Buttons */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-slate-900">
                Employer Uploaded Files ({files.length})
              </div>
              <label className="inline-flex items-center gap-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-[11px] px-3 py-1.5 rounded-lg cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingPoster ? 'Saving to Firebase...' : 'Attach Employer Poster to Firebase'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  disabled={uploadingPoster}
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    e.target.value = '';
                    handleAttachEmployerFile(f, 'poster');
                  }}
                  className="hidden"
                />
              </label>
            </div>

            {files.length === 0 ? (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-400">
                No raw files attached by employer. You can attach an employer poster above if received via WhatsApp/email.
              </div>
            ) : (
              files.map((f) => {
                const matchedVisual = visualPosters.find((vp) => vp.id === f.id);
                return (
                  <div
                    key={f.id}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {matchedVisual && !matchedVisual.url.startsWith('data:application/pdf') ? (
                        <img
                          src={matchedVisual.url}
                          alt={f.original_filename}
                          onClick={() => setLightboxItem(matchedVisual)}
                          className="w-14 h-14 rounded-lg object-cover border border-slate-300 bg-white cursor-pointer shrink-0 hover:opacity-90"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                          <FileImage className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="font-semibold text-slate-900 truncate">
                          {f.original_filename}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Type: <span className="uppercase font-semibold">{f.file_type}</span> ·{' '}
                          {Math.max(1, Math.round((f.file_size || 0) / 1024))} KB
                        </div>
                        {!matchedVisual && (
                          <div className="text-[11px] text-amber-700 font-medium">
                            Older submission recorded filename only (no image data stored in Firebase).
                          </div>
                        )}
                      </div>
                    </div>

                    {matchedVisual ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setLightboxItem(matchedVisual)}
                          className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Uploaded Poster</span>
                        </button>
                        <a
                          href={matchedVisual.url}
                          download={f.original_filename || `${request.reference_no}-poster.jpg`}
                          className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold text-xs px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </a>
                      </div>
                    ) : (
                      <label className="inline-flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs px-3 py-1.5 rounded-lg transition-colors cursor-pointer shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingPoster ? 'Uploading...' : 'Upload Real Poster to Firebase'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf"
                          disabled={uploadingPoster}
                          onChange={(e) => {
                            const selected = e.target.files?.[0] || null;
                            e.target.value = '';
                            handleAttachEmployerFile(
                              selected,
                              f.file_type === 'completed_poster' ? 'poster' : f.file_type,
                              f.id
                            );
                          }}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>

      {/* Full-Screen Visual Lightbox inside AdminRequestModal */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-4 text-white">
              <div className="min-w-0">
                <div className="text-xs font-bold text-blue-400">{lightboxItem.label}</div>
                <div className="text-sm font-bold truncate">{lightboxItem.filename}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={lightboxItem.url}
                  download={lightboxItem.filename || `${request.reference_no}-poster.jpg`}
                  className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxItem(null)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 flex items-center justify-center max-h-[75vh] overflow-y-auto bg-slate-950">
              {lightboxItem.url.startsWith('data:application/pdf') ? (
                <iframe
                  src={lightboxItem.url}
                  title={lightboxItem.filename}
                  className="w-full h-[550px] rounded-xl bg-white"
                />
              ) : (
                <img
                  src={lightboxItem.url}
                  alt={lightboxItem.filename}
                  className="max-w-full max-h-[68vh] object-contain rounded-xl shadow-2xl bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

