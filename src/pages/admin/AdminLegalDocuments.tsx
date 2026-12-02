import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  Upload,
  Trash2,
  Download,
  Eye,
  Search,
  CheckCircle2,
  AlertCircle,
  Lock,
  Edit3,
  Check,
  X,
  FileCheck2,
  Paperclip,
  RefreshCw,
} from 'lucide-react';
import { AdminUser, LegalDocument } from '../../types';
import { apiClient } from '../../lib/api';

interface AdminLegalDocumentsProps {
  currentUser: AdminUser;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileBadge(mimeType: string, fileName: string): { label: string; color: string } {
  const lowerMime = (mimeType || '').toLowerCase();
  const lowerName = (fileName || '').toLowerCase();
  if (lowerMime.includes('pdf') || lowerName.endsWith('.pdf')) {
    return { label: 'PDF', color: 'bg-red-50 text-red-700 border-red-200' };
  }
  if (lowerMime.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(lowerName)) {
    return { label: 'IMAGE', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  }
  if (lowerMime.includes('word') || /\.(docx?|rtf)$/i.test(lowerName)) {
    return { label: 'WORD', color: 'bg-blue-50 text-blue-700 border-blue-200' };
  }
  return { label: 'FILE', color: 'bg-slate-100 text-slate-700 border-slate-200' };
}

function dataUrlToBlobUrl(dataUrl: string): string {
  try {
    if (!dataUrl.startsWith('data:')) return dataUrl;
    const [header, base64] = dataUrl.split(',');
    const mimeMatch = header.match(/data:([^;]+);/);
    const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    const binary = atob(base64 || '');
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mime });
    return URL.createObjectURL(blob);
  } catch {
    return dataUrl;
  }
}

export const AdminLegalDocuments: React.FC<AdminLegalDocumentsProps> = ({ currentUser }) => {
  const [documents, setDocuments] = useState<LegalDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Upload Form State
  const [documentName, setDocumentName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // List Controls State
  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Preview Modal State
  const [previewDoc, setPreviewDoc] = useState<LegalDocument | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);

  const isSuperAdmin = currentUser?.role === 'super_admin';

  const fetchDocuments = async () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    setLoadError(null);
    try {
      const list = await apiClient.getLegalDocuments(currentUser);
      setDocuments(list);
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load legal documents.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, [currentUser?.id, currentUser?.role]);

  useEffect(() => {
    if (!previewDoc) {
      setPreviewBlobUrl(null);
      return;
    }
    const url = dataUrlToBlobUrl(previewDoc.file_url);
    setPreviewBlobUrl(url);
    return () => {
      if (url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
    };
  }, [previewDoc]);

  if (!isSuperAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-8 text-center max-w-lg mx-auto my-12 space-y-3 shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Super Admin Access Only</h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          The Legal Documents vault is restricted exclusively to Super Admin accounts. Regular Administrators and custom roles do not have access to view or upload legal documents.
        </p>
      </div>
    );
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    setUploadSuccess(null);
    const file = e.target.files?.[0] || null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!file.type.startsWith('image/') && file.size > 680 * 1024) {
      setUploadError(
        `Selected file "${file.name}" is ${formatBytes(file.size)}. Non-image attachments must be 680 KB or smaller.`
      );
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setSelectedFile(file);
    if (!documentName.trim()) {
      const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      if (baseName) setDocumentName(baseName);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setUploadSuccess(null);

    if (!documentName.trim()) {
      setUploadError('Please enter a Document Name.');
      return;
    }
    if (!selectedFile) {
      setUploadError('Please select a file attachment to upload.');
      return;
    }

    setUploading(true);
    try {
      const res = await apiClient.uploadLegalDocument({
        documentName: documentName.trim(),
        file: selectedFile,
        currentUser,
      });
      if (!res.success || !res.document) {
        setUploadError(res.error || 'Failed to upload legal document.');
        return;
      }
      setDocuments((prev) => [res.document!, ...prev]);
      setUploadSuccess(`"${res.document.document_name}" uploaded securely to the Legal Documents Vault.`);
      setDocumentName('');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err: any) {
      setUploadError(err?.message || 'Error uploading legal document.');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = (docItem: LegalDocument) => {
    const url = dataUrlToBlobUrl(docItem.file_url);
    const link = document.createElement('a');
    link.href = url;
    link.download = docItem.file_name || `${docItem.document_name}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (url.startsWith('blob:')) {
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
  };

  const handleSaveRename = async (docId: string) => {
    if (!editingName.trim()) return;
    setSavingEdit(true);
    try {
      const res = await apiClient.updateLegalDocumentName(docId, editingName.trim(), currentUser);
      if (res.success && res.document) {
        setDocuments((prev) => prev.map((d) => (d.id === docId ? res.document! : d)));
        setEditingId(null);
      } else {
        setLoadError(res.error || 'Failed to rename document.');
      }
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to rename document.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (docId: string) => {
    setDeletingId(docId);
    try {
      const res = await apiClient.deleteLegalDocument(docId, currentUser);
      if (res.success) {
        setDocuments((prev) => prev.filter((d) => d.id !== docId));
        setConfirmDeleteId(null);
      } else {
        setLoadError(res.error || 'Failed to delete document.');
      }
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to delete document.');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredDocs = documents.filter((d) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      d.document_name.toLowerCase().includes(q) ||
      d.file_name.toLowerCase().includes(q) ||
      d.uploaded_by_name.toLowerCase().includes(q)
    );
  });

  const canInlinePreview = (docItem: LegalDocument) => {
    const mime = (docItem.mime_type || '').toLowerCase();
    const name = (docItem.file_name || '').toLowerCase();
    return (
      mime.startsWith('image/') ||
      mime.includes('pdf') ||
      mime.startsWith('text/') ||
      /\.(pdf|png|jpe?g|webp|gif|txt)$/i.test(name)
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-800">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300 bg-amber-950/70 border border-amber-800/70 px-2.5 py-1 rounded-md">
            <Lock className="w-3 h-3" />
            <span>Super Admin Restricted Vault</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Legal Documents
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
            Securely upload, store, preview, and manage official company registrations, compliance records, and legal attachments. Visible exclusively to Super Admin accounts.
          </p>
        </div>

        <div className="bg-slate-800/80 border border-slate-700 rounded-xl px-4 py-3 text-right shrink-0">
          <div className="text-[11px] text-slate-400 font-medium">Stored Documents</div>
          <div className="text-2xl font-extrabold text-white tabular-nums">
            {documents.length}
          </div>
        </div>
      </div>

      {/* Upload Legal Document Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Upload Legal Document</h2>
            <p className="text-xs text-slate-500">
              Provide a clear Document Name and attach the official document file (PDF, Word, Text, or Image).
            </p>
          </div>
        </div>

        {uploadError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{uploadError}</span>
          </div>
        )}

        {uploadSuccess && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{uploadSuccess}</span>
          </div>
        )}

        <form onSubmit={handleUploadSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Document Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
                Document Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={200}
                placeholder="e.g. Business Registration Certificate (BR)"
                value={documentName}
                onChange={(e) => setDocumentName(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600 focus:bg-white transition-colors"
              />
            </div>

            {/* Attachment */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
                Attachment <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-2">
                <label className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 border border-dashed border-slate-300 hover:border-blue-500 rounded-xl cursor-pointer transition-colors min-w-0">
                  <Paperclip className="w-4 h-4 text-blue-600 shrink-0" />
                  <span className="text-xs text-slate-700 truncate font-medium">
                    {selectedFile
                      ? `${selectedFile.name} (${formatBytes(selectedFile.size)})`
                      : 'Choose PDF, Word, Image, or Text file...'}
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                {selectedFile && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="p-2.5 rounded-xl border border-slate-200 text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    title="Remove selected attachment"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                Images are auto-compressed; PDF/Word/Text attachments up to 680 KB.
              </p>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-bold px-5 py-2.5 rounded-xl transition-colors cursor-pointer shadow-xs"
            >
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Uploading Document...' : 'Upload Legal Document'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Stored Documents List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileCheck2 className="w-5 h-5 text-blue-700" />
            <h2 className="text-base font-bold text-slate-900">Uploaded Legal Documents</h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search document name or file..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-600"
              />
            </div>
            <button
              type="button"
              onClick={fetchDocuments}
              disabled={loading}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
              title="Refresh documents"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loadError && (
          <div className="m-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-slate-100 animate-pulse rounded-xl" />
            ))}
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <FileText className="w-10 h-10 text-slate-300 mx-auto" />
            <div className="text-sm font-bold text-slate-700">
              {documents.length === 0 ? 'No legal documents uploaded yet' : 'No matching documents found'}
            </div>
            <p className="text-xs text-slate-500">
              {documents.length === 0
                ? 'Use the upload form above to securely store company legal records.'
                : 'Try adjusting your search query.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredDocs.map((docItem) => {
              const badge = getFileBadge(docItem.mime_type, docItem.file_name);
              const isEditing = editingId === docItem.id;
              const isConfirmingDelete = confirmDeleteId === docItem.id;

              return (
                <div
                  key={docItem.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      {isEditing ? (
                        <div className="flex items-center gap-2 max-w-md">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            maxLength={200}
                            className="flex-1 text-xs px-2.5 py-1.5 bg-white border border-blue-500 rounded-lg focus:outline-none"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveRename(docItem.id)}
                            disabled={savingEdit}
                            className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                            title="Save name"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
                            title="Cancel"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900 truncate">
                            {docItem.document_name}
                          </h3>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border ${badge.color}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        <span className="font-mono truncate max-w-xs">{docItem.file_name}</span>
                        <span>·</span>
                        <span>{formatBytes(docItem.file_size)}</span>
                        <span>·</span>
                        <span>Uploaded by {docItem.uploaded_by_name}</span>
                        <span>·</span>
                        <span>
                          {docItem.created_at
                            ? new Date(docItem.created_at).toLocaleDateString('en-LK', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                              })
                            : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {canInlinePreview(docItem) && (
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(docItem)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-blue-600" />
                        <span>View</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDownload(docItem)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Download</span>
                    </button>

                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(docItem.id);
                          setEditingName(docItem.document_name);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                        title="Rename document"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                        <span>Rename</span>
                      </button>
                    )}

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg px-2 py-1">
                        <span className="text-[11px] font-semibold text-red-700">Delete?</span>
                        <button
                          type="button"
                          onClick={() => handleDelete(docItem.id)}
                          disabled={deletingId === docItem.id}
                          className="text-[11px] font-bold bg-red-600 text-white px-2 py-0.5 rounded hover:bg-red-700 cursor-pointer"
                        >
                          {deletingId === docItem.id ? '...' : 'Yes'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[11px] font-semibold text-slate-600 px-1.5 py-0.5 hover:text-slate-900 cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(docItem.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-red-200 bg-red-50/50 hover:bg-red-50 text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* In-App Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 truncate">
                  {previewDoc.document_name}
                </h3>
                <p className="text-[11px] text-slate-500 font-mono truncate">
                  {previewDoc.file_name} · {formatBytes(previewDoc.file_size)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownload(previewDoc)}
                  className="inline-flex items-center gap-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold px-3.5 py-1.5 rounded-lg cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-100 overflow-auto p-4 flex items-center justify-center min-h-[420px]">
              {previewBlobUrl &&
              (previewDoc.mime_type.startsWith('image/') ||
                /\.(png|jpe?g|webp|gif)$/i.test(previewDoc.file_name)) ? (
                <img
                  src={previewBlobUrl}
                  alt={previewDoc.document_name}
                  className="max-w-full max-h-[72vh] object-contain rounded-lg shadow-sm bg-white"
                />
              ) : previewBlobUrl ? (
                <iframe
                  src={previewBlobUrl}
                  title={previewDoc.document_name}
                  className="w-full h-[70vh] rounded-lg border border-slate-200 bg-white"
                />
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
