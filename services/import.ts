"use server";

import * as XLSX from "xlsx";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { getCurrentSession } from "@/services/session";
import { importRowSchema } from "@/lib/validation";
import { generateTemporaryPassword } from "@/lib/password";
import { seedLeaveBalancesForEmployee } from "@/services/employees";
import { writeAuditLog } from "@/services/audit";
import { getJakartaDateString } from "@/lib/utils";
import { revalidatePath } from "next/cache";
import type { ImportJobStatus, ImportItemStatus } from "@/types/database";

interface ActionResult {
  success: boolean;
  error?: string;
}

async function requireImportPermission() {
  const session = await getCurrentSession();
  if (session.role !== "admin" && session.role !== "hrd") {
    throw new Error("Unauthorized");
  }
  return session;
}

// Recognized header names per column, matched case-insensitively after
// trimming — keeps the importer usable without forcing an exact template,
// without turning this into a full column-mapping UI.
const HEADER_ALIASES: Record<string, string[]> = {
  employee_code: ["id karyawan", "employee id", "employee_code", "nik"],
  full_name: ["nama", "name", "full_name", "nama lengkap"],
  email: ["email"],
  department_name: ["department", "departemen"],
  position_name: ["position", "jabatan", "posisi"],
};

function normalizeRow(raw: Record<string, unknown>) {
  const lowerKeyed = new Map(
    Object.entries(raw).map(([k, v]) => [k.trim().toLowerCase(), String(v ?? "").trim()])
  );

  function pick(field: keyof typeof HEADER_ALIASES): string {
    for (const alias of HEADER_ALIASES[field]) {
      const value = lowerKeyed.get(alias);
      if (value) return value;
    }
    return "";
  }

  return {
    employee_code: pick("employee_code"),
    full_name: pick("full_name"),
    email: pick("email"),
    department_name: pick("department_name"),
    position_name: pick("position_name"),
  };
}

export interface CreateImportJobResult {
  success: boolean;
  error?: string;
  jobId?: string;
  totalRows?: number;
  validCount?: number;
  invalidCount?: number;
  invalidRows?: { row: number; reason: string }[];
}

/**
 * Parses and validates the uploaded Excel file, then writes ALL rows
 * (valid and invalid alike) to `import_job_items` up front — invalid rows
 * as `status: 'failed'` with their reason attached, valid rows as
 * `status: 'pending'`, ready for processNextImportBatch() to pick up.
 * Nothing is created in Auth/employees at this step; that only happens
 * during batch processing.
 */
export async function createImportJob(fileBase64: string, fileName: string): Promise<CreateImportJobResult> {
  await requireImportPermission();

  let rows: Record<string, unknown>[];
  try {
    const buffer = Buffer.from(fileBase64, "base64");
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) return { success: false, error: "File Excel kosong atau tidak valid." };
    rows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheetName], { defval: "" });
  } catch {
    return { success: false, error: "Gagal membaca file. Pastikan formatnya .xlsx atau .xls." };
  }

  if (rows.length === 0) {
    return { success: false, error: "File Excel tidak berisi data." };
  }

  const supabase = createClient();

  // Bulk-fetch everything needed to validate every row in memory, instead
  // of one query per row — this is the difference between ~4 queries and
  // ~2,400 queries for a 600-row file.
  const [{ data: existingEmployees }, { data: existingProfiles }, { data: departments }, { data: positions }] =
    await Promise.all([
      supabase.from("employees").select("employee_code"),
      supabase.from("profiles").select("email"),
      supabase.from("departments").select("id, name"),
      supabase.from("positions").select("id, title"),
    ]);

  const existingCodes = new Set((existingEmployees ?? []).map((e) => e.employee_code.toLowerCase()));
  const existingEmails = new Set((existingProfiles ?? []).map((p) => p.email.toLowerCase()));
  const departmentByName = new Map((departments ?? []).map((d) => [d.name.toLowerCase(), d.id]));
  const positionByName = new Map((positions ?? []).map((p) => [p.title.toLowerCase(), p.id]));

  const seenCodes = new Set<string>();
  const seenEmails = new Set<string>();

  const itemsToInsert: {
    row_number: number;
    employee_code: string;
    full_name: string;
    email: string;
    department_name: string | null;
    position_name: string | null;
    department_id: string | null;
    position_id: string | null;
    status: ImportItemStatus;
    error_message: string | null;
  }[] = [];

  const invalidRows: { row: number; reason: string }[] = [];

  rows.forEach((raw, index) => {
    const rowNumber = index + 2; // +1 for 0-index, +1 for the header row
    const normalized = normalizeRow(raw);

    const parsed = importRowSchema.safeParse(normalized);
    if (!parsed.success) {
      const reason = parsed.error.issues[0]?.message ?? "Data tidak valid";
      invalidRows.push({ row: rowNumber, reason });
      itemsToInsert.push({
        row_number: rowNumber,
        employee_code: normalized.employee_code || "—",
        full_name: normalized.full_name || "—",
        email: normalized.email || "—",
        department_name: normalized.department_name || null,
        position_name: normalized.position_name || null,
        department_id: null,
        position_id: null,
        status: "failed",
        error_message: reason,
      });
      return;
    }

    const data = parsed.data;
    const codeLower = data.employee_code.toLowerCase();
    const emailLower = data.email.toLowerCase();

    let reason: string | null = null;
    if (existingCodes.has(codeLower)) reason = "ID Karyawan sudah terdaftar.";
    else if (seenCodes.has(codeLower)) reason = "ID Karyawan duplikat di dalam file.";
    else if (existingEmails.has(emailLower)) reason = "Email sudah terdaftar.";
    else if (seenEmails.has(emailLower)) reason = "Email duplikat di dalam file.";

    let departmentId: string | null = null;
    if (!reason && data.department_name) {
      departmentId = departmentByName.get(data.department_name.toLowerCase()) ?? null;
      if (!departmentId) reason = `Departemen tidak ditemukan: "${data.department_name}".`;
    }

    let positionId: string | null = null;
    if (!reason && data.position_name) {
      positionId = positionByName.get(data.position_name.toLowerCase()) ?? null;
      if (!positionId) reason = `Jabatan tidak ditemukan: "${data.position_name}".`;
    }

    if (reason) {
      invalidRows.push({ row: rowNumber, reason });
      itemsToInsert.push({
        row_number: rowNumber,
        employee_code: data.employee_code,
        full_name: data.full_name,
        email: data.email,
        department_name: data.department_name || null,
        position_name: data.position_name || null,
        department_id: null,
        position_id: null,
        status: "failed",
        error_message: reason,
      });
      return;
    }

    seenCodes.add(codeLower);
    seenEmails.add(emailLower);
    itemsToInsert.push({
      row_number: rowNumber,
      employee_code: data.employee_code,
      full_name: data.full_name,
      email: data.email,
      department_name: data.department_name || null,
      position_name: data.position_name || null,
      department_id: departmentId,
      position_id: positionId,
      status: "pending",
      error_message: null,
    });
  });

  const validCount = itemsToInsert.filter((i) => i.status === "pending").length;

  const session = await getCurrentSession();
  const { data: job, error: jobError } = await supabase
    .from("import_jobs")
    .insert({
      created_by: session.userId,
      file_name: fileName,
      total_rows: rows.length,
      status: "pending",
    })
    .select("id")
    .single();

  if (jobError || !job) {
    return { success: false, error: jobError?.message ?? "Gagal membuat job import." };
  }

  const { error: itemsError } = await supabase
    .from("import_job_items")
    .insert(itemsToInsert.map((item) => ({ ...item, import_job_id: job.id })));

  if (itemsError) {
    return { success: false, error: itemsError.message };
  }

  await writeAuditLog({
    userId: session.userId,
    action: "hrd.create_import_job",
    targetType: "import_job",
    targetId: job.id,
    metadata: { file_name: fileName, total_rows: rows.length, valid_count: validCount },
  });

  revalidatePath("/admin/employees/import");
  revalidatePath("/hr/employees/import");

  return {
    success: true,
    jobId: job.id,
    totalRows: rows.length,
    validCount,
    invalidCount: rows.length - validCount,
    invalidRows,
  };
}

export interface ProcessBatchResult {
  done: boolean;
  total: number;
  processed: number;
  success: number;
  failed: number;
  error?: string;
}

/**
 * Processes the next small batch of still-pending rows for a job — this is
 * called repeatedly by the browser (see components/import/employee-import-
 * wizard.tsx) rather than looping over all 600 rows in one request, so a
 * single slow/failed account creation can't time out or fail the entire
 * import. Only ever touches rows still `status = 'pending'`, so calling
 * this again after a closed tab/dropped connection resumes cleanly instead
 * of re-creating already-succeeded accounts.
 */
export async function processNextImportBatch(jobId: string, batchSize = 30): Promise<ProcessBatchResult> {
  await requireImportPermission();

  const supabase = createClient();

  const { data: pendingItems } = await supabase
    .from("import_job_items")
    .select("id, employee_code, full_name, email, department_id, position_id")
    .eq("import_job_id", jobId)
    .eq("status", "pending")
    .order("row_number", { ascending: true })
    .limit(batchSize);

  if (!pendingItems || pendingItems.length === 0) {
    const totals = await recomputeJobTotals(jobId);
    return { done: true, ...totals };
  }

  await supabase.from("import_jobs").update({ status: "processing" }).eq("id", jobId).eq("status", "pending");

  const admin = createAdminClient();
  const today = getJakartaDateString();

  // Passwords already handed out elsewhere in this same job — checked
  // once up front, then kept in memory and updated as we go, so two
  // employees in the same import can never end up with the same
  // temporary password (collisions are already astronomically unlikely
  // with a 640,000-combination space, but "gaboleh sama" is a hard
  // requirement, not a best-effort one).
  const { data: existingPasswords } = await supabase
    .from("import_job_items")
    .select("temporary_password")
    .eq("import_job_id", jobId)
    .not("temporary_password", "is", null);
  const usedPasswords = new Set((existingPasswords ?? []).map((p) => p.temporary_password as string));

  function generateUniquePassword(): string {
    let password = generateTemporaryPassword();
    while (usedPasswords.has(password)) {
      password = generateTemporaryPassword();
    }
    usedPasswords.add(password);
    return password;
  }

  for (const item of pendingItems) {
    const tempPassword = generateUniquePassword();

    const { data: created, error: createUserError } = await admin.auth.admin.createUser({
      email: item.email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: { full_name: item.full_name, role: "karyawan" },
    });

    if (createUserError || !created.user) {
      await supabase
        .from("import_job_items")
        .update({ status: "failed", error_message: createUserError?.message ?? "Gagal membuat akun." })
        .eq("id", item.id);
      continue;
    }

    const { data: employeeRow, error: employeeError } = await supabase
      .from("employees")
      .insert({
        profile_id: created.user.id,
        employee_code: item.employee_code,
        department_id: item.department_id,
        position_id: item.position_id,
        hire_date: today,
        employment_status: "active",
      })
      .select("id")
      .single();

    if (employeeError || !employeeRow) {
      await admin.auth.admin.deleteUser(created.user.id);
      await supabase
        .from("import_job_items")
        .update({ status: "failed", error_message: employeeError?.message ?? "Gagal membuat data karyawan." })
        .eq("id", item.id);
      continue;
    }

    await Promise.all([
      seedLeaveBalancesForEmployee(employeeRow.id),
      supabase.from("profiles").update({ must_change_password: true }).eq("id", created.user.id),
    ]);

    await supabase
      .from("import_job_items")
      .update({ status: "success", temporary_password: tempPassword, error_message: null })
      .eq("id", item.id);
  }

  const totals = await recomputeJobTotals(jobId);
  revalidatePath("/admin/employees/import");
  revalidatePath("/hr/employees/import");
  return { done: false, ...totals };
}

async function recomputeJobTotals(jobId: string) {
  const supabase = createClient();

  const [{ count: total }, { count: success }, { count: failed }, { count: pending }] = await Promise.all([
    supabase.from("import_job_items").select("*", { count: "exact", head: true }).eq("import_job_id", jobId),
    supabase
      .from("import_job_items")
      .select("*", { count: "exact", head: true })
      .eq("import_job_id", jobId)
      .eq("status", "success"),
    supabase
      .from("import_job_items")
      .select("*", { count: "exact", head: true })
      .eq("import_job_id", jobId)
      .eq("status", "failed"),
    supabase
      .from("import_job_items")
      .select("*", { count: "exact", head: true })
      .eq("import_job_id", jobId)
      .eq("status", "pending"),
  ]);

  const totals = {
    total: total ?? 0,
    success: success ?? 0,
    failed: failed ?? 0,
    processed: (success ?? 0) + (failed ?? 0),
  };

  const status: ImportJobStatus =
    (pending ?? 0) > 0 ? "processing" : totals.failed > 0 ? "completed_with_errors" : "completed";

  await supabase
    .from("import_jobs")
    .update({
      processed_rows: totals.processed,
      success_count: totals.success,
      failed_count: totals.failed,
      status,
    })
    .eq("id", jobId);

  return totals;
}

export interface ImportJobSummary {
  id: string;
  fileName: string;
  status: ImportJobStatus;
  totalRows: number;
  processedRows: number;
  successCount: number;
  failedCount: number;
  createdAt: string;
}

export async function getImportJobs(): Promise<ImportJobSummary[]> {
  await requireImportPermission();
  const supabase = createClient();

  const { data } = await supabase
    .from("import_jobs")
    .select("id, file_name, status, total_rows, processed_rows, success_count, failed_count, created_at")
    .order("created_at", { ascending: false })
    .limit(20);

  return (data ?? []).map((j) => ({
    id: j.id,
    fileName: j.file_name,
    status: j.status as ImportJobStatus,
    totalRows: j.total_rows,
    processedRows: j.processed_rows,
    successCount: j.success_count,
    failedCount: j.failed_count,
    createdAt: j.created_at,
  }));
}

export interface FailedImportItem {
  row: number;
  employeeCode: string;
  fullName: string;
  reason: string;
}

export async function getFailedImportItems(jobId: string): Promise<FailedImportItem[]> {
  await requireImportPermission();
  const supabase = createClient();

  const { data } = await supabase
    .from("import_job_items")
    .select("row_number, employee_code, full_name, error_message")
    .eq("import_job_id", jobId)
    .eq("status", "failed")
    .order("row_number", { ascending: true });

  return (data ?? []).map((r) => ({
    row: r.row_number,
    employeeCode: r.employee_code,
    fullName: r.full_name,
    reason: r.error_message ?? "Tidak diketahui",
  }));
}

interface ExportResult extends ActionResult {
  fileBase64?: string;
}

/**
 * Builds the credential Excel for a completed job, then immediately clears
 * `temporary_password` for every row it just read — the file is the only
 * place those passwords exist after this call returns. A second export
 * attempt on the same job will show blank passwords for rows already
 * cleared this way; that's deliberate, not a bug.
 */
export async function exportImportCredentials(jobId: string): Promise<ExportResult> {
  const session = await requireImportPermission();
  const supabase = createClient();

  const { data: items } = await supabase
    .from("import_job_items")
    .select("employee_code, full_name, email, status, temporary_password")
    .eq("import_job_id", jobId)
    .eq("status", "success")
    .not("temporary_password", "is", null)
    .order("row_number", { ascending: true });

  if (!items || items.length === 0) {
    return { success: false, error: "Tidak ada kredensial untuk diunduh (mungkin sudah pernah diunduh)." };
  }

  const header = ["ID Karyawan", "Nama", "Email", "Temporary Password", "Status"];
  const rows = items.map((i) => [i.employee_code, i.full_name, i.email, i.temporary_password, "Berhasil"]);

  const worksheet = XLSX.utils.aoa_to_sheet([header, ...rows]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Credentials");
  const fileBase64 = XLSX.write(workbook, { type: "base64", bookType: "xlsx" });

  await supabase
    .from("import_job_items")
    .update({ temporary_password: null })
    .eq("import_job_id", jobId)
    .eq("status", "success");

  await writeAuditLog({
    userId: session.userId,
    action: "hrd.export_import_credentials",
    targetType: "import_job",
    targetId: jobId,
    metadata: { row_count: items.length },
  });

  return { success: true, fileBase64 };
}
