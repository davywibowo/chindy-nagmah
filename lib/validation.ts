import { z } from "zod";

// The login field accepts either an email (Admin/HRD, unchanged flow) or an
// Employee ID (Karyawan). Whichever it is gets decided by the caller via
// `isEmailIdentifier()` — this schema only checks it's non-empty, since a
// strict `.email()` check would reject valid Employee IDs.
export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Email atau ID Karyawan wajib diisi"),
  password: z.string().min(1, "Password wajib diisi"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export function isEmailIdentifier(identifier: string): boolean {
  return identifier.includes("@");
}

export const changePasswordSchema = z
  .object({
    password: z.string().min(8, "Password minimal 8 karakter"),
    confirmPassword: z.string().min(8, "Konfirmasi password minimal 8 karakter"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi password tidak cocok",
    path: ["confirmPassword"],
  });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().trim().min(1, "Email wajib diisi").email("Format email tidak valid"),
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "Password minimal 8 karakter"),
    confirmPassword: z.string().min(8, "Konfirmasi password minimal 8 karakter"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi password tidak cocok",
    path: ["confirmPassword"],
  });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const createEmployeeAccountSchema = z.object({
  full_name: z.string().trim().min(2, "Nama minimal 2 karakter"),
  email: z.string().trim().min(1, "Email wajib diisi").email("Format email tidak valid"),
  role: z.enum(["admin", "hrd", "karyawan"]),
  employee_code: z.string().trim().min(1, "Employee ID wajib diisi"),
  phone: z.string().trim().optional(),
  department_id: z.string().uuid().optional().nullable(),
  position_id: z.string().uuid().optional().nullable(),
  supervisor_id: z.string().uuid().optional().nullable(),
  hire_date: z.string().min(1, "Tanggal masuk wajib diisi"),
});
export type CreateEmployeeAccountInput = z.infer<typeof createEmployeeAccountSchema>;

// Employee ID / NIK and email are deliberately excluded: employee_code is
// the Employee ID login identifier (changing it could silently break that
// login and any historical import/audit records referencing it), and
// email lives in Supabase Auth (auth.users), not just `profiles` — editing
// it here would desync the two without a re-confirmation flow. Both are
// exactly the kind of "sensitive field without a clear business rule" the
// requirements say not to allow editing.
export const updateEmployeeSchema = z.object({
  full_name: z.string().trim().min(2, "Nama minimal 2 karakter"),
  phone: z.string().trim().optional(),
  department_id: z.string().uuid().optional().nullable(),
  position_id: z.string().uuid().optional().nullable(),
  supervisor_id: z.string().uuid().optional().nullable(),
  hire_date: z.string().min(1, "Tanggal masuk wajib diisi"),
});
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;

export const resignEmployeeSchema = z.object({
  resign_date: z.string().min(1, "Tanggal resign wajib diisi"),
  reason: z.string().trim().min(3, "Alasan minimal 3 karakter"),
});
export type ResignEmployeeInput = z.infer<typeof resignEmployeeSchema>;

export const checkInSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  accuracy: z.number().nonnegative().optional(),
});
export type CheckInInput = z.infer<typeof checkInSchema>;

export const checkOutSchema = checkInSchema;
export type CheckOutInput = z.infer<typeof checkOutSchema>;

export const officeLocationSchema = z.object({
  name: z.string().trim().min(1, "Nama lokasi wajib diisi"),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radius_meters: z.number().int().min(10, "Radius minimal 10 meter").max(5000, "Radius maksimal 5000 meter"),
});
export type OfficeLocationInput = z.infer<typeof officeLocationSchema>;

export const leaveRequestSchema = z
  .object({
    leave_type_id: z.string().uuid("Pilih jenis cuti"),
    start_date: z.string().min(1, "Tanggal mulai wajib diisi"),
    end_date: z.string().min(1, "Tanggal selesai wajib diisi"),
    reason: z.string().trim().min(5, "Alasan minimal 5 karakter"),
    attachment_path: z.string().trim().optional().nullable(),
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: "Tanggal selesai harus sama atau setelah tanggal mulai",
    path: ["end_date"],
  });
export type LeaveRequestInput = z.infer<typeof leaveRequestSchema>;

export const leaveReviewSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  review_notes: z.string().trim().max(500, "Catatan maksimal 500 karakter").optional(),
});
export type LeaveReviewInput = z.infer<typeof leaveReviewSchema>;

// One row of the employee import Excel, after column-name normalization in
// services/import.ts. department_name/position_name are the raw text from
// the sheet — resolved to department_id/position_id (or rejected if they
// don't match anything) during validation, not here.
export const importRowSchema = z.object({
  employee_code: z.string().trim().min(1, "ID Karyawan kosong"),
  full_name: z.string().trim().min(1, "Nama kosong"),
  email: z.string().trim().min(1, "Email kosong").email("Format email tidak valid"),
  department_name: z.string().trim().optional(),
  position_name: z.string().trim().optional(),
});
export type ImportRowInput = z.infer<typeof importRowSchema>;
