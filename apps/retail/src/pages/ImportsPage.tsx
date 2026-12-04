import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from 'lucide-react';
import { api, API_BASE_URL, extractErrorMessage, getStoredTokens } from '../lib/api';

const IMPORT_TYPES = [
  { id: 'PRODUCTS', label: '1. Product Data' },
  { id: 'VARIANTS', label: '2. Product Variants' },
  { id: 'INVENTORY', label: '3. Current Inventory' },
  { id: 'SALES', label: '4. Historical Sales' },
  { id: 'SALE_ITEMS', label: '5. Sales Line Items' },
  { id: 'CUSTOMERS', label: '6. Customer Data' },
] as const;

interface InspectionData {
  fileName: string;
  totalRows: number;
  headers: string[];
  suggestedMapping: Record<string, string>;
  requiredFields: Array<{ key: string; label: string; required: boolean; example: string }>;
  sampleRows: Record<string, unknown>[];
  duplicateFileWarning: string | null;
}

interface ValidationPreview {
  totalRows: number;
  validRows: number;
  errorRows: number;
  duplicateFileWarning: string | null;
  errors: Array<{ rowNumber: number; field: string; rawValue: string; message: string }>;
  previewSample: Record<string, unknown>[];
}

interface ImportJobItem {
  id: string;
  importType: string;
  fileName: string;
  status: string;
  totalRows: number;
  validRows: number;
  importedRows: number;
  errorRows: number;
  createdAt: string;
}

export function ImportsPage() {
  const [importType, setImportType] = useState<string>('PRODUCTS');
  const [storeId, setStoreId] = useState('');
  const [stores, setStores] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [file, setFile] = useState<File | null>(null);
  const [inspection, setInspection] = useState<InspectionData | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<ValidationPreview | null>(null);
  const [skipInvalidRows, setSkipInvalidRows] = useState(true);
  const [history, setHistory] = useState<ImportJobItem[]>([]);
  const [selectedJobErrors, setSelectedJobErrors] = useState<
    Array<{ rowNumber: number; field: string; rawValue: string; message: string }>
  >([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadHistory() {
    try {
      const [histRes, storeRes] = await Promise.all([
        api.get('/imports'),
        api.get('/business/stores'),
      ]);
      setHistory(histRes.data.data || []);
      const st = storeRes.data.data || [];
      setStores(st);
      if (st.length > 0 && !storeId) setStoreId(st[0].id);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  useEffect(() => {
    loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function downloadTemplate(format: 'csv' | 'xlsx') {
    setError(null);
    const { accessToken, activeBusinessId } = getStoredTokens();
    const res = await fetch(`${API_BASE_URL}/imports/templates/${importType}?format=${format}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(activeBusinessId ? { 'x-business-id': activeBusinessId } : {}),
      },
    });
    if (!res.ok) {
      setError(`Unable to download ${format.toUpperCase()} template (HTTP ${res.status}).`);
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vyapaarlens-${importType.toLowerCase()}-template.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleInspect(selectedFile: File) {
    setFile(selectedFile);
    setPreview(null);
    setMessage(null);
    setError(null);
    setBusy(true);
    try {
      const form = new FormData();
      form.append('file', selectedFile);
      form.append('importType', importType);
      const res = await api.post('/imports/inspect', form);
      const data: InspectionData = res.data.data;
      setInspection(data);
      setMapping(data.suggestedMapping || {});
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleRun(dryRun: boolean) {
    if (!file) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('importType', importType);
      if (storeId) form.append('storeId', storeId);
      form.append('columnMapping', JSON.stringify(mapping));
      form.append('dryRun', String(dryRun));
      form.append('skipInvalidRows', String(skipInvalidRows));

      const res = await api.post('/imports/run', form);
      const data = res.data.data;
      if (dryRun) {
        setPreview(data);
      } else {
        setPreview(null);
        setInspection(null);
        setFile(null);
        if (data.job.status === 'FAILED') {
          setError(
            `Import rejected (${data.job.errorRows} validation error(s)). Review the recorded errors below.`
          );
          setSelectedJobErrors(data.job.errors || []);
        } else {
          setSelectedJobErrors(data.job.errors || []);
          setMessage(
            `Import job finished (${data.job.status}): ${data.job.importedRows} imported, ${data.job.errorRows} errors.`
          );
        }
        await loadHistory();
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function inspectPastJob(jobId: string) {
    try {
      const res = await api.get(`/imports/${jobId}`);
      setSelectedJobErrors(res.data.data.errors || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">CSV &amp; Excel Import Centre</h1>
        <p className="text-sm text-slate-600">
          Keep your existing POS or Excel sheets. Map columns, preview validation errors, prevent duplicate bills, and import verified rows safely.
        </p>
      </div>

      {error && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">{error}</div>}
      {message && (
        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <span>{message}</span>
        </div>
      )}

      {/* Step 1: Select Import Type, Store, Download Template & Upload */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              1. Select Import Type
            </label>
            <select
              value={importType}
              onChange={(e) => {
                setImportType(e.target.value);
                setInspection(null);
                setPreview(null);
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
            >
              {IMPORT_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Default Store (if not in file)
            </label>
            <select
              value={storeId}
              onChange={(e) => setStoreId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Download Sample Template
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => downloadTemplate('csv')}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 py-2 text-xs font-semibold hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
              <button
                type="button"
                onClick={() => downloadTemplate('xlsx')}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 py-2 text-xs font-semibold hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" /> Excel (.xlsx)
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center">
          <Upload className="mx-auto h-8 w-8 text-blue-700" />
          <p className="mt-2 text-sm font-semibold text-slate-800">
            Upload your .csv or .xlsx spreadsheet
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Supports up to 10 MB per import file
          </p>
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleInspect(f);
              e.target.value = '';
            }}
            className="mt-4 text-xs"
          />
        </div>
      </div>

      {/* Step 2: Column Mapping */}
      {inspection && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                2. Map Columns — {inspection.fileName} ({inspection.totalRows} rows)
              </h2>
            </div>
            {inspection.duplicateFileWarning && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-900">
                <AlertTriangle className="h-4 w-4" />
                {inspection.duplicateFileWarning}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {inspection.requiredFields.map((field) => (
              <div key={field.key} className="rounded-lg border border-slate-200 p-3">
                <label className="block text-xs font-bold text-slate-700">
                  {field.label} {field.required && <span className="text-red-600">*</span>}
                </label>
                <select
                  value={mapping[field.key] || ''}
                  onChange={(e) => setMapping({ ...mapping, [field.key]: e.target.value })}
                  className="mt-1.5 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="">-- Not Mapped --</option>
                  {inspection.headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={skipInvalidRows}
                onChange={(e) => setSkipInvalidRows(e.target.checked)}
              />
              Import valid rows and skip invalid rows (uncheck to reject entire batch on any error)
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleRun(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-700 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                3. Validate &amp; Preview
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleRun(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                4. Execute Import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Validation Preview & Errors */}
      {preview && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Validation Summary</h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-xl bg-slate-50 p-4 border border-slate-200">
              <p className="text-xs text-slate-500">Total Rows</p>
              <p className="text-xl font-bold tabular-nums">{preview.totalRows}</p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-4 border border-emerald-200">
              <p className="text-xs text-emerald-700">Valid Rows Ready</p>
              <p className="text-xl font-bold text-emerald-800 tabular-nums">{preview.validRows}</p>
            </div>
            <div className="rounded-xl bg-red-50 p-4 border border-red-200">
              <p className="text-xs text-red-700">Validation Errors</p>
              <p className="text-xl font-bold text-red-800 tabular-nums">{preview.errorRows}</p>
            </div>
          </div>

          {preview.errors.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-red-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-red-50 text-red-800">
                  <tr>
                    <th className="p-2.5">Row #</th>
                    <th className="p-2.5">Field</th>
                    <th className="p-2.5">Value</th>
                    <th className="p-2.5">Error Message</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-red-100">
                  {preview.errors.map((e, i) => (
                    <tr key={i}>
                      <td className="p-2.5 font-mono font-bold">{e.rowNumber}</td>
                      <td className="p-2.5 font-mono">{e.field}</td>
                      <td className="p-2.5 text-slate-600">{e.rawValue || '(empty)'}</td>
                      <td className="p-2.5 text-red-700">{e.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Import History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-bold text-slate-900">Import History</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-4">Date</th>
                <th className="py-2 pr-4">Type</th>
                <th className="py-2 pr-4">File</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Imported / Total</th>
                <th className="py-2 pr-4">Errors</th>
                <th className="py-2">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.map((job) => (
                <tr key={job.id}>
                  <td className="py-2.5 pr-4 text-slate-500">
                    {new Date(job.createdAt).toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 pr-4 font-semibold">{job.importType}</td>
                  <td className="py-2.5 pr-4">{job.fileName}</td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        job.status === 'IMPORTED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : job.status === 'PARTIAL'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {job.status}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 tabular-nums">
                    {job.importedRows} / {job.totalRows}
                  </td>
                  <td className="py-2.5 pr-4 tabular-nums">{job.errorRows}</td>
                  <td className="py-2.5">
                    {job.errorRows > 0 && (
                      <button
                        type="button"
                        onClick={() => inspectPastJob(job.id)}
                        className="text-blue-700 font-semibold hover:underline"
                      >
                        View Errors
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selectedJobErrors.length > 0 && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-xs space-y-1">
            <p className="font-bold text-red-900">Recorded Row Errors:</p>
            {selectedJobErrors.map((err, idx) => (
              <p key={idx} className="text-red-800">
                Row {err.rowNumber} ({err.field}): {err.message} [value: {err.rawValue || 'empty'}]
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
