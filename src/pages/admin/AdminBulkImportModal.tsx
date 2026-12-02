import React, { useState, useEffect } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  Download,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Edit3,
  Check,
} from 'lucide-react';
import { Job, JobCategory, Location } from '../../types';
import { apiClient } from '../../lib/api';
import {
  CANONICAL_JOB_COLUMNS,
  ValidatedImportRow,
  parseImportFile,
  validateAndAnalyzeImportRows,
  downloadBlankImportTemplate,
  downloadValidationErrorReport,
} from '../../lib/jobImportExport';

interface AdminBulkImportModalProps {
  onClose: () => void;
  onImported: () => void;
}

export const AdminBulkImportModal: React.FC<AdminBulkImportModalProps> = ({
  onClose,
  onImported,
}) => {
  const [step, setStep] = useState<'upload' | 'mapping' | 'preview' | 'importing' | 'done'>(
    'upload'
  );
  const [fileName, setFileName] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, any>[]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [validatedRows, setValidatedRows] = useState<ValidatedImportRow[]>([]);
  const [targetStatus, setTargetStatus] = useState<'draft' | 'pending_approval'>('draft');
  const [defaultDuplicateAction, setDefaultDuplicateAction] = useState<'skip' | 'import_draft'>(
    'skip'
  );

  const [existingJobs, setExistingJobs] = useState<Job[]>([]);
  const [categories, setCategories] = useState<JobCategory[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Inline row editor state in Preview table
  const [editingRowNumber, setEditingRowNumber] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<{
    title: string;
    company_name: string;
    description: string;
    deadline: string;
  }>({ title: '', company_name: '', description: '', deadline: '' });

  // Import execution progress
  const [progress, setProgress] = useState<{ processed: number; total: number }>({
    processed: 0,
    total: 0,
  });
  const [importSummary, setImportSummary] = useState<{
    importedCount: number;
    skippedCount: number;
    batchCount: number;
  } | null>(null);

  useEffect(() => {
    async function loadReferenceData() {
      try {
        const [jobs, cats, locs] = await Promise.all([
          apiClient.getAllAdminJobsForExport(),
          apiClient.getCategories(),
          apiClient.getLocations(),
        ]);
        setExistingJobs(jobs);
        setCategories(cats);
        setLocations(locs);
      } catch (err) {
        console.error('Failed to load reference data for bulk import:', err);
      }
    }
    loadReferenceData();
  }, []);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    try {
      const parsed = await parseImportFile(file);
      setFileName(file.name);
      setHeaders(parsed.headers);
      setRawRows(parsed.rawRows);
      setColumnMapping(parsed.suggestedMapping);
      setStep('mapping');
    } catch (err: any) {
      setError(err?.message || 'Failed to parse spreadsheet file. Please upload a valid CSV or Excel (.xlsx) file.');
    }
  };

  const proceedToPreview = () => {
    if (!columnMapping['title'] || !columnMapping['company_name'] || !columnMapping['description']) {
      setError('Please map the three required columns: Job Title, Company Name, and Job Description.');
      return;
    }
    setError(null);
    const analyzed = validateAndAnalyzeImportRows(
      rawRows,
      columnMapping,
      existingJobs,
      categories,
      locations,
      defaultDuplicateAction
    );
    setValidatedRows(analyzed);
    setStep('preview');
  };

  const handleGlobalDuplicateActionChange = (action: 'skip' | 'import_draft') => {
    setDefaultDuplicateAction(action);
    setValidatedRows((prev) =>
      prev.map((r) => (r.isDuplicate ? { ...r, duplicateAction: action } : r))
    );
  };

  const handleRowDuplicateActionChange = (
    rowNumber: number,
    action: 'skip' | 'import_draft'
  ) => {
    setValidatedRows((prev) =>
      prev.map((r) => (r.rowNumber === rowNumber ? { ...r, duplicateAction: action } : r))
    );
  };

  const startInlineEdit = (row: ValidatedImportRow) => {
    setEditingRowNumber(row.rowNumber);
    setEditDraft({
      title: String(row.mappedData.title || ''),
      company_name: String(row.mappedData.company_name || ''),
      description: String(row.mappedData.description || ''),
      deadline: String(row.mappedData.deadline || ''),
    });
  };

  const saveInlineEdit = (rowNumber: number) => {
    setValidatedRows((prev) =>
      prev.map((r) => {
        if (r.rowNumber !== rowNumber) return r;
        const newErrors: string[] = [];
        if (!editDraft.title.trim()) newErrors.push('Missing required Job Title.');
        if (!editDraft.company_name.trim()) newErrors.push('Missing required Company Name.');
        if (!editDraft.description.trim() || editDraft.description.trim().length < 10) {
          newErrors.push('Job Description requires at least 10 characters.');
        }
        return {
          ...r,
          isValid: newErrors.length === 0,
          errors: newErrors,
          mappedData: {
            ...r.mappedData,
            title: editDraft.title.trim(),
            company_name: editDraft.company_name.trim(),
            description: editDraft.description.trim(),
            deadline: editDraft.deadline.trim() || null,
          },
        };
      })
    );
    setEditingRowNumber(null);
  };

  const validRowsCount = validatedRows.filter((r) => r.isValid).length;
  const invalidRowsCount = validatedRows.filter((r) => !r.isValid).length;
  const duplicateRowsCount = validatedRows.filter((r) => r.isDuplicate).length;
  const readyToImportRows = validatedRows.filter(
    (r) => r.isValid && (!r.isDuplicate || r.duplicateAction === 'import_draft')
  );

  const executeBatchImport = async () => {
    if (readyToImportRows.length === 0) {
      setError('No valid rows selected for import. Fix invalid rows or set duplicates to Import as Draft.');
      return;
    }

    setError(null);
    setStep('importing');
    setProgress({ processed: 0, total: readyToImportRows.length });

    const payloadRows = validatedRows
      .filter((r) => r.isValid)
      .map((r) => ({
        ...r.mappedData,
        _duplicateAction: r.isDuplicate ? r.duplicateAction : undefined,
      }));

    const result = await apiClient.bulkImportAdminJobs(
      payloadRows,
      targetStatus,
      (processed, total) => setProgress({ processed, total })
    );

    if (!result.success) {
      setError(result.error || 'Bulk import failed.');
      setStep('preview');
      return;
    }

    setImportSummary({
      importedCount: result.importedCount,
      skippedCount: result.skippedCount + invalidRowsCount,
      batchCount: result.batchCount,
    });
    setStep('done');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-5xl my-8 overflow-hidden shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Bulk Job Vacancy Import (CSV / Excel)
              </h2>
              <p className="text-xs text-slate-500">
                Column mapping, duplicate detection, row-level validation, and batched Firestore import as Draft or Pending Review
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-red-50 text-xs text-red-700 flex items-center gap-2 border border-red-200">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Body */}
        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-6">
          {/* STEP 1: UPLOAD */}
          {step === 'upload' && (
            <div className="space-y-6">
              <div className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-10 text-center bg-slate-50/70 transition-colors">
                <Upload className="w-10 h-10 text-blue-600 mx-auto mb-3" />
                <h3 className="text-sm font-bold text-slate-900">
                  Select a CSV or Excel (.xlsx / .xls) File to Import
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-lg mx-auto">
                  Supports files exported from another Jobsmart.lk site or any custom spreadsheet. Imported vacancies are saved as Draft or Pending Review for manual verification.
                </p>
                <div className="mt-5">
                  <label className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-5 py-2.5 rounded-xl cursor-pointer shadow-xs transition-colors">
                    <Upload className="w-4 h-4" />
                    <span>Choose CSV or Excel File</span>
                    <input
                      type="file"
                      accept=".csv,.xlsx,.xls"
                      onChange={handleFileSelected}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h4 className="text-xs font-bold text-slate-900">
                    Need a reusable Jobsmart Import Template?
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Download the standard column structure compatible across all Jobsmart sites.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => downloadBlankImportTemplate('xlsx')}
                    className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold px-3.5 py-2 rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Template (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadBlankImportTemplate('csv')}
                    className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold px-3.5 py-2 rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Template (.csv)</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: COLUMN MAPPING */}
          {step === 'mapping' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div className="text-xs text-slate-700">
                  <span className="font-bold">Uploaded File:</span> {fileName} ·{' '}
                  <span className="font-mono tabular-nums font-bold">{rawRows.length}</span> rows detected
                </div>
                <span className="text-[11px] text-slate-500">
                  Verify how your file columns map to Jobsmart fields
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {CANONICAL_JOB_COLUMNS.map((col) => (
                  <div
                    key={col.key}
                    className="p-3 rounded-xl border border-slate-200 bg-white space-y-1.5"
                  >
                    <label className="text-xs font-bold text-slate-800 block">
                      {col.label}{' '}
                      {col.required && <span className="text-red-500">*</span>}
                    </label>
                    <select
                      value={columnMapping[col.key] || ''}
                      onChange={(e) =>
                        setColumnMapping((prev) => ({
                          ...prev,
                          [col.key]: e.target.value,
                        }))
                      }
                      className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                    >
                      <option value="">-- Not Mapped / Use Default --</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setStep('upload')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Choose Different File</span>
                </button>
                <button
                  type="button"
                  onClick={proceedToPreview}
                  className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-5 py-2.5 rounded-xl cursor-pointer"
                >
                  <span>Validate &amp; Preview Rows</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: PREVIEW, VALIDATION & DUPLICATE CONTROLS */}
          {step === 'preview' && (
            <div className="space-y-5">
              {/* Summary Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500">Total File Rows</div>
                  <div className="text-lg font-extrabold text-slate-900 font-mono tabular-nums">
                    {validatedRows.length}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[11px] text-emerald-700">Valid Rows</div>
                  <div className="text-lg font-extrabold text-emerald-900 font-mono tabular-nums">
                    {validRowsCount}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="text-[11px] text-amber-700">Duplicates Detected</div>
                  <div className="text-lg font-extrabold text-amber-900 font-mono tabular-nums">
                    {duplicateRowsCount}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200">
                  <div className="text-[11px] text-red-700">Invalid Rows</div>
                  <div className="text-lg font-extrabold text-red-900 font-mono tabular-nums">
                    {invalidRowsCount}
                  </div>
                </div>
              </div>

              {/* Import Settings & Error Report Controls */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">
                      Import Status (Manual Review Required)
                    </label>
                    <select
                      value={targetStatus}
                      onChange={(e) =>
                        setTargetStatus(e.target.value as 'draft' | 'pending_approval')
                      }
                      className="text-xs p-2 bg-white border border-slate-200 rounded-lg font-semibold text-slate-800"
                    >
                      <option value="draft">Import as Draft (Recommended)</option>
                      <option value="pending_approval">Import as Pending Review</option>
                    </select>
                  </div>

                  {duplicateRowsCount > 0 && (
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        Default Action for Duplicates
                      </label>
                      <select
                        value={defaultDuplicateAction}
                        onChange={(e) =>
                          handleGlobalDuplicateActionChange(
                            e.target.value as 'skip' | 'import_draft'
                          )
                        }
                        className="text-xs p-2 bg-white border border-slate-200 rounded-lg font-semibold text-slate-800"
                      >
                        <option value="skip">Skip Duplicate Rows</option>
                        <option value="import_draft">Import Duplicates as Separate Drafts</option>
                      </select>
                    </div>
                  )}
                </div>

                {(invalidRowsCount > 0 || duplicateRowsCount > 0) && (
                  <button
                    type="button"
                    onClick={() => downloadValidationErrorReport(validatedRows)}
                    className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold px-3.5 py-2 rounded-lg cursor-pointer self-start lg:self-center"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Row Error Report (CSV)</span>
                  </button>
                )}
              </div>

              {/* Preview Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto max-h-80">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 sticky top-0">
                      <tr>
                        <th className="py-2.5 px-3">Row</th>
                        <th className="py-2.5 px-3">Title &amp; Company</th>
                        <th className="py-2.5 px-3">Category &amp; District</th>
                        <th className="py-2.5 px-3">Validation / Duplicate Status</th>
                        <th className="py-2.5 px-3 text-right">Row Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {validatedRows.map((row) => (
                        <tr key={row.rowNumber} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500">
                            #{row.rowNumber}
                          </td>
                          <td className="py-2.5 px-3">
                            {editingRowNumber === row.rowNumber ? (
                              <div className="space-y-1.5 min-w-56">
                                <input
                                  type="text"
                                  value={editDraft.title}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, title: e.target.value })
                                  }
                                  placeholder="Job Title"
                                  className="w-full text-xs p-1.5 border border-slate-300 rounded"
                                />
                                <input
                                  type="text"
                                  value={editDraft.company_name}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, company_name: e.target.value })
                                  }
                                  placeholder="Company Name"
                                  className="w-full text-xs p-1.5 border border-slate-300 rounded"
                                />
                                <textarea
                                  rows={2}
                                  value={editDraft.description}
                                  onChange={(e) =>
                                    setEditDraft({ ...editDraft, description: e.target.value })
                                  }
                                  placeholder="Job Description"
                                  className="w-full text-xs p-1.5 border border-slate-300 rounded"
                                />
                              </div>
                            ) : (
                              <div>
                                <div className="font-bold text-slate-900">
                                  {row.mappedData.title || '(Missing Title)'}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {row.mappedData.company_name || '(Missing Company)'}
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[11px] text-slate-600">
                            <div>{row.mappedData.category_name}</div>
                            <div className="text-slate-400">{row.mappedData.location_name}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            {!row.isValid ? (
                              <div className="text-red-600 font-semibold text-[11px]">
                                Invalid: {row.errors.join(' ')}
                              </div>
                            ) : row.isDuplicate ? (
                              <div className="text-amber-700 font-semibold text-[11px]">
                                Duplicate: {row.duplicateReason}
                              </div>
                            ) : (
                              <div className="text-emerald-700 font-semibold text-[11px]">
                                Ready ({targetStatus === 'draft' ? 'Draft' : 'Pending Review'})
                              </div>
                            )}
                            {row.warnings.length > 0 && (
                              <div className="text-[10px] text-slate-500 mt-0.5">
                                {row.warnings.join(' ')}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            {editingRowNumber === row.rowNumber ? (
                              <button
                                type="button"
                                onClick={() => saveInlineEdit(row.rowNumber)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 text-white text-[11px] font-bold rounded cursor-pointer"
                              >
                                <Check className="w-3 h-3" />
                                <span>Save</span>
                              </button>
                            ) : (
                              <div className="inline-flex items-center gap-2">
                                {row.isDuplicate && row.isValid && (
                                  <select
                                    value={row.duplicateAction}
                                    onChange={(e) =>
                                      handleRowDuplicateActionChange(
                                        row.rowNumber,
                                        e.target.value as 'skip' | 'import_draft'
                                      )
                                    }
                                    className="text-[11px] p-1 bg-amber-50 border border-amber-200 rounded text-amber-900 font-semibold"
                                  >
                                    <option value="skip">Skip Row</option>
                                    <option value="import_draft">Import as Draft</option>
                                  </select>
                                )}
                                <button
                                  type="button"
                                  onClick={() => startInlineEdit(row)}
                                  className="p-1.5 text-blue-600 hover:bg-blue-50 rounded cursor-pointer"
                                  title="Edit row inline"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setStep('mapping')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Column Mapping</span>
                </button>
                <button
                  type="button"
                  disabled={readyToImportRows.length === 0}
                  onClick={executeBatchImport}
                  className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold px-6 py-2.5 rounded-xl cursor-pointer"
                >
                  <span>
                    Import {readyToImportRows.length} Vacancies as{' '}
                    {targetStatus === 'draft' ? 'Draft' : 'Pending Review'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: IMPORTING */}
          {step === 'importing' && (
            <div className="py-12 text-center space-y-4">
              <Loader2 className="w-10 h-10 text-blue-600 animate-spin mx-auto" />
              <div className="text-sm font-bold text-slate-900">
                Executing Batched Firestore Import...
              </div>
              <div className="text-xs text-slate-500 font-mono tabular-nums">
                Processed {progress.processed} of {progress.total} vacancies
              </div>
            </div>
          )}

          {/* STEP 5: COMPLETED */}
          {step === 'done' && importSummary && (
            <div className="py-8 text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h3 className="text-base font-bold text-slate-900">
                Bulk Import Completed Successfully
              </h3>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                Imported{' '}
                <span className="font-mono font-bold">{importSummary.importedCount}</span>{' '}
                vacancies as{' '}
                <span className="font-semibold">
                  {targetStatus === 'draft' ? 'Draft' : 'Pending Review'}
                </span>{' '}
                across <span className="font-mono font-bold">{importSummary.batchCount}</span>{' '}
                Firestore batch(es). Skipped{' '}
                <span className="font-mono font-bold">{importSummary.skippedCount}</span>{' '}
                duplicate/invalid rows.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onImported}
                  className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-6 py-2.5 rounded-xl cursor-pointer"
                >
                  <span>Done &amp; Review Imported Vacancies</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
