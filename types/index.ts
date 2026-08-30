export type AppRole = "admin" | "hrd" | "karyawan";

export type EmployeeStatus = "active" | "inactive" | "resigned";

export type AttendanceStatus = "present" | "late" | "absent" | "leave" | "permission";

export type LeaveRequestStatus = "pending" | "approved" | "rejected" | "cancelled";

export type PayrollStatus = "draft" | "finalized" | "published";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: AppRole;
  is_active: boolean;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Employee {
  id: string;
  profile_id: string;
  employee_code: string;
  phone: string | null;
  address: string | null;
  department_id: string | null;
  position_id: string | null;
  supervisor_id: string | null;
  employment_status: EmployeeStatus;
  hire_date: string;
  resign_date: string | null;
  created_at: string;
  updated_at: string;
}
