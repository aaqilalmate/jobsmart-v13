import React, { useState, useEffect } from 'react';
import {
  Search,
  Palette,
  FileImage,
  RefreshCw,
  Eye,
  Download,
  X,
  ZoomIn,
} from 'lucide-react';
import { AdRequest } from '../../types';
import { AdminRequestModal } from './AdminRequestModal';
import { apiClient, getRequestVisualPosters, VisualPosterItem } from '../../lib/api';

export const AdminRequests: React.FC = () => {
  const [requests, setRequests] = useState<AdRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [posterFilter, setPosterFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [posterViewerReq, setPosterViewerReq] = useState<AdRequest | null>(null);
  const [activePosterIndex, setActivePosterIndex] = useState(0);

  const loadRequests = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await apiClient.getAdminRequests({
        q: search.trim(),
        status: statusFilter,
        payment_status: paymentFilter,
        has_poster: posterFilter,
        page,
        limit: 25,
      });
      if (data && data.requests) {
        setRequests(data.requests);
        setTotal(data.pagination.total);
      }
    } catch (err: any) {
      console.error('Failed to load requests:', err);
      setLoadError(err?.message || 'Failed to load advertisement requests. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, [search, statusFilter, paymentFilter, posterFilter, page]);

  const openPosterViewer = (req: AdRequest, initialIdx = 0) => {
    setPosterViewerReq(req);
    setActivePosterIndex(initialIdx);
  };

  const viewerItems: VisualPosterItem[] = posterViewerReq
    ? getRequestVisualPosters(posterViewerReq)
    : [];
  const currentViewerItem = viewerItems[activePosterIndex] || viewerItems[0] || null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Advertisement Requests & Poster Queue
          </h1>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            Total {total} submissions from employers · Click &ldquo;View Poster&rdquo; to inspect uploaded job posters
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap gap-3 items-center justify-between">
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search ref, employer, title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full text-xs pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none"
          >
            <option value="all">All Workflow Statuses</option>
            <option value="pending_review">Pending Review</option>
            <option value="awaiting_payment">Awaiting Payment</option>
            <option value="approved">Approved</option>
            <option value="in_progress">In Progress (Design)</option>
            <option value="ready_to_publish">Ready to Publish</option>
            <option value="completed">Completed</option>
            <option value="rejected">Rejected</option>
          </select>

          {/* Payment filter */}
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none"
          >
            <option value="all">All Payments</option>
            <option value="unpaid">Unpaid</option>
            <option value="pending_verification">Pending Verification</option>
            <option value="paid">Paid</option>
            <option value="waived">Waived</option>
          </select>

          {/* Poster status */}
          <select
            value={posterFilter}
            onChange={(e) => setPosterFilter(e.target.value)}
            className="text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none"
          >
            <option value="all">All Poster Options</option>
            <option value="1">Employer Has Poster</option>
            <option value="0">Needs Poster Design</option>
          </select>

          <button
            onClick={loadRequests}
            className="p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loadError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-3">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={loadRequests}
            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Requests Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Ref & Job Title</th>
                <th className="py-3 px-4">Employer & Contact</th>
                <th className="py-3 px-4">Package & Job Poster</th>
                <th className="py-3 px-4">Submitted</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Workflow Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-400">
                    Loading requests...
                  </td>
                </tr>
              ) : requests.length > 0 ? (
                requests.map((r) => {
                  const visualPosters = getRequestVisualPosters(r);
                  const primaryPoster = visualPosters[0] || null;

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-blue-700">{r.reference_no}</div>
                        <div className="font-semibold text-slate-900 line-clamp-1">{r.job_title}</div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{r.employer_name}</div>
                        <div className="text-[11px] text-slate-500">
                          {r.contact_person} · {r.phone}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap space-y-1.5">
                        <div>
                          {r.package_type === 'free_web' ? (
                            <span className="inline-block text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                              Free Website (Rs. 0)
                            </span>
                          ) : r.package_type === 'featured_2400' ? (
                            <span className="inline-block text-[10px] font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded">
                              Featured Reach (Rs. 2,400)
                            </span>
                          ) : (
                            <span className="inline-block text-[10px] font-bold text-blue-800 bg-blue-100 px-2 py-0.5 rounded">
                              Social Share (Rs. 1,000)
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {primaryPoster ? (
                            <div className="flex items-center gap-2">
                              {!primaryPoster.url.startsWith('data:application/pdf') && (
                                <img
                                  src={primaryPoster.url}
                                  alt={primaryPoster.filename}
                                  onClick={() => openPosterViewer(r, 0)}
                                  className="w-8 h-8 rounded object-cover border border-slate-300 bg-white cursor-pointer shrink-0 hover:opacity-90"
                                  title="Click to view uploaded job poster"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => openPosterViewer(r, 0)}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                                title="View Uploaded Job Poster"
                              >
                                <ZoomIn className="w-3 h-3" />
                                <span>View Poster ({visualPosters.length})</span>
                              </button>
                            </div>
                          ) : Array.isArray(r.files) && r.files.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => setSelectedRequestId(r.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                              title="Older submission with filename only — click to attach real poster file in Firebase"
                            >
                              <FileImage className="w-3.5 h-3.5" />
                              <span>Attach Real Poster</span>
                            </button>
                          ) : r.has_poster ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                              <FileImage className="w-3.5 h-3.5" />
                              <span>No Poster Attached</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-purple-700">
                              <Palette className="w-3.5 h-3.5" />
                              <span>Design / Edit Needed</span>
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-slate-500 font-mono">
                        {new Date(r.created_at).toLocaleDateString('en-GB')}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded capitalize ${
                            r.payment_status === 'paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : r.payment_status === 'pending_verification'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {r.payment_status.replace('_', ' ')}
                        </span>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded capitalize ${
                            r.status === 'pending_review'
                              ? 'bg-amber-100 text-amber-800'
                              : r.status === 'in_progress'
                              ? 'bg-purple-100 text-purple-800'
                              : r.status === 'ready_to_publish'
                              ? 'bg-blue-100 text-blue-800'
                              : r.status === 'completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {r.status.replace('_', ' ')}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {primaryPoster && (
                            <button
                              type="button"
                              onClick={() => openPosterViewer(r, 0)}
                              className="inline-flex items-center gap-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer"
                              title="Visual Preview of Uploaded Job Poster"
                            >
                              <FileImage className="w-3.5 h-3.5" />
                              <span>View Poster</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedRequestId(r.id)}
                            className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspect & Manage</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    No requests found matching your filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Request Inspection Modal */}
      {selectedRequestId && (
        <AdminRequestModal
          requestId={selectedRequestId}
          onClose={() => setSelectedRequestId(null)}
          onUpdated={() => {
            loadRequests();
          }}
        />
      )}

      {/* Visual Job Poster Lightbox Modal */}
      {posterViewerReq && currentViewerItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setPosterViewerReq(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl border border-slate-200 my-8"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 bg-slate-900 text-white flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-400">
                    {posterViewerReq.reference_no}
                  </span>
                  <span className="text-[11px] bg-blue-600/30 text-blue-200 border border-blue-500/40 px-2 py-0.5 rounded font-semibold">
                    {currentViewerItem.label}
                  </span>
                </div>
                <h3 className="text-sm sm:text-base font-bold text-white truncate mt-0.5">
                  {posterViewerReq.job_title} · {posterViewerReq.employer_name}
                </h3>
                <p className="text-[11px] text-slate-400 truncate">
                  File: {currentViewerItem.filename}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={currentViewerItem.url}
                  download={currentViewerItem.filename || `${posterViewerReq.reference_no}-poster.jpg`}
                  className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3.5 py-2 rounded-xl transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Poster</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPosterViewerReq(null)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Multiple Files / Versions Switcher */}
            {viewerItems.length > 1 && (
              <div className="px-5 py-2.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-slate-500 mr-1">
                  Visual Assets ({viewerItems.length}):
                </span>
                {viewerItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActivePosterIndex(idx)}
                    className={`text-xs font-semibold px-3 py-1 rounded-lg border transition-colors cursor-pointer ${
                      idx === activePosterIndex
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {item.label} ({item.filename})
                  </button>
                ))}
              </div>
            )}

            {/* Visual Image / PDF Canvas */}
            <div className="p-6 bg-slate-900/95 flex flex-col items-center justify-center min-h-[380px] max-h-[72vh] overflow-y-auto">
              {currentViewerItem.url.startsWith('data:application/pdf') ? (
                <iframe
                  src={currentViewerItem.url}
                  title={currentViewerItem.filename}
                  className="w-full h-[550px] rounded-xl bg-white border border-slate-700"
                />
              ) : (
                <img
                  src={currentViewerItem.url}
                  alt={currentViewerItem.filename}
                  className="max-w-full max-h-[64vh] object-contain rounded-xl shadow-2xl border border-slate-700 bg-white"
                />
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                Contact: <strong className="text-slate-800">{posterViewerReq.contact_person}</strong> ({posterViewerReq.phone})
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const reqId = posterViewerReq.id;
                    setPosterViewerReq(null);
                    setSelectedRequestId(reqId);
                  }}
                  className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Open Full Request & Manage</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPosterViewerReq(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

