import { useEffect, useState } from 'react';
import { ApiClientError } from '../../api/httpClient';
import { CreateEventPayload, EventCategory } from '../../types/event';
import { ImportConfirmResult, ImportPreviewResult } from '../../types/eventImport';
import { CATEGORY_LABELS } from '../../utils/constants';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';
import {
  buildEditableImportRows,
  EditableImportRow,
  summarizeImportSelection,
  toConfirmPayload,
  validateImportFile,
} from '../../utils/importRows';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

type ImportStep = 'upload' | 'review' | 'result';

interface ImportEventsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPreview: (file: File) => Promise<ImportPreviewResult>;
  onConfirm: (events: CreateEventPayload[]) => Promise<ImportConfirmResult>;
  isPreviewing: boolean;
  isConfirming: boolean;
}

const CATEGORIES: EventCategory[] = ['concert', 'conference', 'sports', 'theatre'];

export function ImportEventsModal({
  isOpen,
  onClose,
  onPreview,
  onConfirm,
  isPreviewing,
  isConfirming,
}: ImportEventsModalProps) {
  const [step, setStep] = useState<ImportStep>('upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [rows, setRows] = useState<EditableImportRow[]>([]);
  const [confirmResult, setConfirmResult] = useState<ImportConfirmResult | null>(null);

  useEffect(() => {
    if (isOpen) {
      setStep('upload');
      setSelectedFile(null);
      setFileError(null);
      setUploadError(null);
      setRows([]);
      setConfirmResult(null);
    }
  }, [isOpen]);

  const handleFileSelected = (file: File | null) => {
    setUploadError(null);
    const check = validateImportFile(file);
    if (!check.valid) {
      setSelectedFile(null);
      setFileError(check.message);
      return;
    }
    setFileError(null);
    setSelectedFile(file);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    setUploadError(null);
    try {
      const result = await onPreview(selectedFile);
      setRows(buildEditableImportRows(result.rows));
      setStep('review');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setUploadError(getFriendlyErrorMessage(err.code, err.message));
      } else {
        setUploadError('Failed to analyze document. Please try again.');
      }
    }
  };

  const updateRow = (id: string, patch: Partial<EditableImportRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleConfirm = async () => {
    const payload = toConfirmPayload(rows);
    if (payload.length === 0) return;
    try {
      const result = await onConfirm(payload);
      setConfirmResult(result);
      setStep('result');
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? getFriendlyErrorMessage(err.code, err.message)
          : 'Failed to import selected events.';
      setUploadError(msg);
    }
  };

  const summary = summarizeImportSelection(rows);
  const busy = isPreviewing || isConfirming;

  return (
    <Modal
      isOpen={isOpen}
      onClose={busy ? () => {} : onClose}
      title="Import Events from Document"
      maxWidthClass="max-w-5xl"
    >
      {step === 'upload' && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Upload a PDF schedule or image (PNG/JPEG, up to 10 MB). Gemini Vision will extract
            events so you can review and edit them before creating anything.
          </p>

          <label
            htmlFor="import-document-file"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFileSelected(e.dataTransfer.files?.[0] ?? null);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
              isDragging
                ? 'border-rose-500 bg-rose-50/50'
                : 'border-slate-300 bg-slate-50 hover:border-slate-400'
            }`}
          >
            <input
              id="import-document-file"
              aria-label="Upload PDF or image"
              type="file"
              accept="application/pdf,image/png,image/jpeg"
              disabled={busy}
              className="sr-only"
              onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
            />
            <span className="text-sm font-semibold text-slate-800">
              {selectedFile
                ? selectedFile.name
                : 'Drop a PDF or image here, or click to browse'}
            </span>
            <span className="mt-1 text-xs text-slate-500">
              Supported: PDF, PNG, JPEG · Max 10 MB
            </span>
          </label>

          {fileError && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {fileError}
            </p>
          )}

          {uploadError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
            >
              {uploadError}
            </div>
          )}

          {isPreviewing && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
              Analyzing document... this can take up to a minute.
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={handleAnalyze} disabled={!selectedFile || busy} isLoading={isPreviewing}>
              Analyze document
            </Button>
          </div>
        </div>
      )}

      {step === 'review' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-800">{summary.summaryText}</p>
            <button
              type="button"
              onClick={() => setStep('upload')}
              disabled={busy}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700"
            >
              Upload another file
            </button>
          </div>

          <div className="max-h-[55vh] overflow-x-auto overflow-y-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2">Import</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Code</th>
                  <th className="px-3 py-2">Event Name</th>
                  <th className="px-3 py-2">Venue</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Date & Time</th>
                  <th className="px-3 py-2">Price</th>
                  <th className="px-3 py-2">Seats</th>
                  <th className="px-3 py-2">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {rows.map((row) => (
                  <tr key={row.id} className={row.status === 'invalid' ? 'bg-rose-50/40' : ''}>
                    <td className="px-3 py-2 align-top">
                      <input
                        type="checkbox"
                        checked={row.selected}
                        disabled={busy}
                        onChange={(e) => updateRow(row.id, { selected: e.target.checked })}
                        aria-label={`Select row ${row.index + 1}`}
                        className="h-4 w-4 accent-rose-600"
                      />
                    </td>
                    <td className="px-3 py-2 align-top">
                      <Badge variant={row.status === 'valid' ? 'emerald' : 'rose'}>
                        {row.status === 'valid' ? 'Valid' : 'Needs attention'}
                      </Badge>
                      {row.errors.length > 0 && (
                        <ul className="mt-1 space-y-0.5 text-[11px] text-rose-600">
                          {row.errors.map((err, i) => (
                            <li key={i}>{err.message}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="px-3 py-2 align-top">
                      <input
                        type="text"
                        value={row.eventCode}
                        disabled={busy}
                        onChange={(e) => updateRow(row.id, { eventCode: e.target.value })}
                        className="w-28 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      />
                      {row.codeGenerated && (
                        <span className="mt-1 inline-block text-[10px] font-medium text-amber-700">
                          Generated
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 align-top">
                      <input
                        type="text"
                        value={row.name}
                        disabled={busy}
                        onChange={(e) => updateRow(row.id, { name: e.target.value })}
                        className="w-40 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2 align-top">
                      <input
                        type="text"
                        value={row.venue}
                        disabled={busy}
                        onChange={(e) => updateRow(row.id, { venue: e.target.value })}
                        className="w-36 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2 align-top">
                      <select
                        value={row.category}
                        disabled={busy}
                        onChange={(e) =>
                          updateRow(row.id, { category: e.target.value as EventCategory })
                        }
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      >
                        {CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {CATEGORY_LABELS[cat]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2 align-top">
                      <input
                        type="datetime-local"
                        value={row.localDateTime}
                        disabled={busy}
                        onChange={(e) => updateRow(row.id, { localDateTime: e.target.value })}
                        className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2 align-top">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.ticketPrice}
                        disabled={busy}
                        onChange={(e) => updateRow(row.id, { ticketPrice: e.target.value })}
                        className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2 align-top">
                      <input
                        type="number"
                        min={1}
                        step="1"
                        value={row.totalSeats}
                        disabled={busy}
                        onChange={(e) => updateRow(row.id, { totalSeats: e.target.value })}
                        className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-3 py-2 align-top">
                      <button
                        type="button"
                        onClick={() => removeRow(row.id)}
                        disabled={busy}
                        className="text-xs font-medium text-slate-400 hover:text-rose-600"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={summary.selectedCount === 0 || busy}
              isLoading={isConfirming}
            >
              Import {summary.selectedCount} selected
            </Button>
          </div>
        </div>
      )}

      {step === 'result' && confirmResult && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-800">
            Import complete: {confirmResult.summary.created} created, {confirmResult.summary.failed}{' '}
            failed.
          </div>

          <ul className="max-h-64 space-y-2 overflow-y-auto text-xs">
            {confirmResult.results.map((item) => (
              <li
                key={item.index}
                className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2"
              >
                <span className="font-medium text-slate-800">
                  Row {item.index + 1}
                  {item.event ? ` — ${item.event.name} (${item.event.eventCode})` : ''}
                </span>
                {item.status === 'created' ? (
                  <Badge variant="emerald">Created</Badge>
                ) : (
                  <span className="text-rose-600">{item.error?.message ?? 'Failed'}</span>
                )}
              </li>
            ))}
          </ul>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <Button onClick={onClose}>Done</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
