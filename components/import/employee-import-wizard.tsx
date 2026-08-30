"use client";

import { useState } from "react";
import { Loader2, Upload, Download, CheckCircle2, XCircle, RefreshCw } from "lucide-react";
import {
  createImportJob,
  processNextImportBatch,
  exportImportCredentials,
  getFailedImportItems,
  getImportJobs,
  type ImportJobSummary,
  type FailedImportItem,
} from "@/services/import";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDateTime } from "@/lib/utils";

interface ActiveJobState {
  jobId: string;
  totalRows: number;
  invalidRows: { row: number; reason: string }[];
  processed: number;
  success: number;
  failed: number;
  done: boolean;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Strip the "data:...;base64," prefix FileReader adds.
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function downloadBase64Xlsx(base64: string, fileName: string) {
  const byteChars = atob(base64);
  const byteNumbers = new Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) byteNumbers[i] = byteChars.charCodeAt(i);
  const blob = new Blob([new Uint8Array(byteNumbers)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export function EmployeeImportWizard({ initialJobs }: { initialJobs: ImportJobSummary[] }) {
  const [file, setFile] = useState<File | null>(null);
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<ActiveJobState | null>(null);
  const [processing, setProcessing] = useState(false);
  const [jobs, setJobs] = useState(initialJobs);
  const [exportingJobId, setExportingJobId] = useState<string | null>(null);
  const [failedItems, setFailedItems] = useState<{ jobId: string; items: FailedImportItem[] } | null>(null);

  async function handleValidate(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setError(null);
    setValidating(true);
    try {
      const base64 = await fileToBase64(file);
      const result = await createImportJob(base64, file.name);
      if (!result.success || !result.jobId) {
        setError(result.error ?? "Gagal memvalidasi file.");
        return;
      }
      setActiveJob({
        jobId: result.jobId,
        totalRows: result.totalRows ?? 0,
        invalidRows: result.invalidRows ?? [],
        processed: (result.invalidRows ?? []).length,
        success: 0,
        failed: (result.invalidRows ?? []).length,
        done: (result.validCount ?? 0) === 0,
      });
      setFile(null);
    } finally {
      setValidating(false);
    }
  }

  async function runBatchLoop(jobId: string) {
    setProcessing(true);
    try {
      let done = false;
      while (!done) {
        const result = await processNextImportBatch(jobId);
        done = result.done;
        setActiveJob((prev) =>
          prev && prev.jobId === jobId
            ? { ...prev, processed: result.processed, success: result.success, failed: result.failed, done }
            : prev
        );
      }
    } finally {
      setProcessing(false);
      setJobs(await getImportJobs());
    }
  }

  async function handleResume(job: ImportJobSummary) {
    setActiveJob({
      jobId: job.id,
      totalRows: job.totalRows,
      invalidRows: [],
      processed: job.processedRows,
      success: job.successCount,
      failed: job.failedCount,
      done: false,
    });
    await runBatchLoop(job.id);
  }

  async function handleExport(jobId: string, fileNameHint: string) {
    setExportingJobId(jobId);
    try {
      const result = await exportImportCredentials(jobId);
      if (!result.success || !result.fileBase64) {
        setError(result.error ?? "Gagal membuat file kredensial.");
        return;
      }
      downloadBase64Xlsx(result.fileBase64, `credential-${fileNameHint}.xlsx`);
    } finally {
      setExportingJobId(null);
    }
  }

  async function handleViewFailed(jobId: string) {
    if (failedItems?.jobId === jobId) {
      setFailedItems(null);
      return;
    }
    const items = await getFailedImportItems(jobId);
    setFailedItems({ jobId, items });
  }

  const activeJobProgressPct =
    activeJob && activeJob.totalRows > 0 ? Math.round((activeJob.processed / activeJob.totalRows) * 100) : 0;

  return (
    <div className="space-y-6">
      {!activeJob && (
        <form onSubmit={handleValidate} className="card space-y-4 p-5">
          <div>
            <h3 className="font-display text-base font-semibold text-ink-900">Import Karyawan dari Excel</h3>
            <p className="mt-1 text-sm text-ink-500">
              Kolom minimal: ID Karyawan, Nama, Email, Department, Position (Department/Position boleh kosong).
            </p>
          </div>

          {error && (
            <div className="rounded-lg bg-status-dangerBg px-3.5 py-2.5 text-sm text-status-danger">{error}</div>
          )}

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-surface-border px-3.5 py-3 text-sm text-ink-500 hover:bg-surface-muted">
            <Upload className="h-4 w-4" />
            {file ? file.name : "Pilih file .xlsx atau .xls"}
            <input
              type="file"
              accept=".xlsx,.xls"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>

          <div className="flex justify-end">
            <button type="submit" disabled={!file || validating} className="btn-primary">
              {validating && <Loader2 className="h-4 w-4 animate-spin" />}
              Validasi File
            </button>
          </div>
        </form>
      )}

      {activeJob && (
        <div className="card space-y-4 p-5">
          <h3 className="font-display text-base font-semibold text-ink-900">Progress Import</h3>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent-500 transition-all"
              style={{ width: `${activeJobProgressPct}%` }}
            />
          </div>
          <p className="text-sm text-ink-500">
            {activeJob.processed} / {activeJob.totalRows} diproses ({activeJobProgressPct}%)
          </p>

          <div className="flex gap-4 text-sm">
            <span className="flex items-center gap-1.5 text-status-success">
              <CheckCircle2 className="h-4 w-4" /> {activeJob.success} berhasil
            </span>
            <span className="flex items-center gap-1.5 text-status-danger">
              <XCircle className="h-4 w-4" /> {activeJob.failed} gagal
            </span>
          </div>

          {activeJob.invalidRows.length > 0 && (
            <div className="max-h-40 overflow-y-auto rounded-lg border border-surface-border">
              {activeJob.invalidRows.map((r) => (
                <p key={r.row} className="border-b border-surface-border px-3 py-2 text-xs text-ink-500 last:border-0">
                  Baris {r.row}: {r.reason}
                </p>
              ))}
            </div>
          )}

          {error && (
            <div className="rounded-lg bg-status-dangerBg px-3.5 py-2.5 text-sm text-status-danger">{error}</div>
          )}

          {!activeJob.done && (
            <button
              onClick={() => runBatchLoop(activeJob.jobId)}
              disabled={processing}
              className="btn-primary w-full"
            >
              {processing && <Loader2 className="h-4 w-4 animate-spin" />}
              {processing ? "Memproses…" : "Mulai Proses Import"}
            </button>
          )}

          {activeJob.done && (
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                onClick={() => handleExport(activeJob.jobId, activeJob.jobId.slice(0, 8))}
                disabled={exportingJobId === activeJob.jobId}
                className="btn-primary flex-1"
              >
                {exportingJobId === activeJob.jobId ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                Download Credential Excel
              </button>
              <button onClick={() => setActiveJob(null)} className="btn-secondary">
                Import Lagi
              </button>
            </div>
          )}
        </div>
      )}

      <div>
        <h3 className="mb-3 font-display text-base font-semibold text-ink-900">Riwayat Import</h3>
        <div className="card divide-y divide-surface-border">
          {jobs.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-ink-300">Belum ada riwayat import.</p>
          )}
          {jobs.map((job) => (
            <div key={job.id} className="space-y-2 px-4 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink-900">{job.fileName}</p>
                  <p className="text-xs text-ink-300">
                    {formatDateTime(job.createdAt)} · {job.successCount} berhasil, {job.failedCount} gagal dari{" "}
                    {job.totalRows}
                  </p>
                </div>
                <StatusBadge
                  status={
                    job.status === "completed_with_errors"
                      ? "rejected"
                      : job.status === "completed"
                      ? "approved"
                      : "pending"
                  }
                />
              </div>
              <div className="flex flex-wrap gap-3 text-xs">
                {(job.status === "pending" || job.status === "processing") && (
                  <button
                    onClick={() => handleResume(job)}
                    className="flex items-center gap-1 font-medium text-accent-600 hover:underline"
                  >
                    <RefreshCw className="h-3 w-3" /> Lanjutkan
                  </button>
                )}
                {job.failedCount > 0 && (
                  <button
                    onClick={() => handleViewFailed(job.id)}
                    className="font-medium text-ink-500 hover:underline"
                  >
                    {failedItems?.jobId === job.id ? "Sembunyikan Error" : "Lihat Error"}
                  </button>
                )}
                {job.successCount > 0 && (
                  <button
                    onClick={() => handleExport(job.id, job.id.slice(0, 8))}
                    disabled={exportingJobId === job.id}
                    className="font-medium text-accent-600 hover:underline"
                  >
                    Download Kredensial
                  </button>
                )}
              </div>
              {failedItems?.jobId === job.id && (
                <div className="max-h-40 overflow-y-auto rounded-lg border border-surface-border">
                  {failedItems.items.map((item) => (
                    <p
                      key={item.row}
                      className="border-b border-surface-border px-3 py-2 text-xs text-ink-500 last:border-0"
                    >
                      Baris {item.row} ({item.employeeCode || item.fullName}): {item.reason}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
