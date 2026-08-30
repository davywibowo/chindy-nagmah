// Hand-authored to match supabase/001_schema.sql. Once the Supabase
// project is running, regenerate with:
//   npx supabase gen types typescript --project-id <id> > types/database.ts

export type Json = string | number | boolean | null | { [key: string]: Json } | Json[];

export type AppRole = "admin" | "hrd" | "karyawan";
export type EmploymentStatus = "active" | "inactive" | "resigned";
export type AttendanceStatus = "present" | "late" | "absent" | "leave" | "permission";
export type LeaveRequestStatus = "pending" | "approved" | "rejected" | "cancelled";
export type PayrollStatus = "draft" | "finalized" | "published";
export type ImportJobStatus = "pending" | "processing" | "completed" | "completed_with_errors";
export type ImportItemStatus = "pending" | "success" | "failed";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          role: AppRole;
          is_active: boolean;
          must_change_password: boolean;
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["profiles"]["Row"]> & {
          id: string;
          full_name: string;
          email: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
        Relationships: never[];
      };
      departments: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["departments"]["Row"]> & { name: string };
        Update: Partial<Database["public"]["Tables"]["departments"]["Row"]>;
        Relationships: never[];
      };
      positions: {
        Row: {
          id: string;
          title: string;
          department_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["positions"]["Row"]> & { title: string };
        Update: Partial<Database["public"]["Tables"]["positions"]["Row"]>;
        Relationships: never[];
      };
      employees: {
        Row: {
          id: string;
          profile_id: string;
          employee_code: string;
          phone: string | null;
          address: string | null;
          department_id: string | null;
          position_id: string | null;
          supervisor_id: string | null;
          employment_status: EmploymentStatus;
          hire_date: string;
          resign_date: string | null;
          resignation_reason: string | null;
          resigned_by: string | null;
          resigned_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["employees"]["Row"]> & {
          profile_id: string;
          employee_code: string;
        };
        Update: Partial<Database["public"]["Tables"]["employees"]["Row"]>;
        Relationships: never[];
      };
      office_locations: {
        Row: {
          id: string;
          name: string;
          latitude: number;
          longitude: number;
          radius_meters: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["office_locations"]["Row"]> & {
          name: string;
          latitude: number;
          longitude: number;
        };
        Update: Partial<Database["public"]["Tables"]["office_locations"]["Row"]>;
        Relationships: never[];
      };
      attendance: {
        Row: {
          id: string;
          employee_id: string;
          attendance_date: string;
          check_in: string | null;
          check_out: string | null;
          check_in_latitude: number | null;
          check_in_longitude: number | null;
          check_in_accuracy: number | null;
          check_in_ip: string | null;
          check_in_device: string | null;
          check_out_latitude: number | null;
          check_out_longitude: number | null;
          check_out_accuracy: number | null;
          check_out_ip: string | null;
          check_out_device: string | null;
          status: AttendanceStatus;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["attendance"]["Row"]> & {
          employee_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["attendance"]["Row"]>;
        Relationships: never[];
      };
      leave_types: {
        Row: {
          id: string;
          name: string;
          default_days_per_year: number;
          requires_attachment: boolean;
          is_active: boolean;
        };
        Insert: Partial<Database["public"]["Tables"]["leave_types"]["Row"]> & { name: string };
        Update: Partial<Database["public"]["Tables"]["leave_types"]["Row"]>;
        Relationships: never[];
      };
      leave_balances: {
        Row: {
          id: string;
          employee_id: string;
          leave_type_id: string;
          year: number;
          total_days: number;
          used_days: number;
          remaining_days: number;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["leave_balances"]["Row"]> & {
          employee_id: string;
          leave_type_id: string;
          year: number;
        };
        Update: Partial<Database["public"]["Tables"]["leave_balances"]["Row"]>;
        Relationships: never[];
      };
      leave_requests: {
        Row: {
          id: string;
          employee_id: string;
          leave_type_id: string;
          start_date: string;
          end_date: string;
          total_days: number;
          reason: string;
          attachment_path: string | null;
          status: LeaveRequestStatus;
          reviewed_by: string | null;
          reviewed_at: string | null;
          review_notes: string | null;
          balance_applied: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["leave_requests"]["Row"]> & {
          employee_id: string;
          leave_type_id: string;
          start_date: string;
          end_date: string;
          total_days: number;
          reason: string;
        };
        Update: Partial<Database["public"]["Tables"]["leave_requests"]["Row"]>;
        Relationships: never[];
      };
      payrolls: {
        Row: {
          id: string;
          employee_id: string;
          payroll_period: string;
          basic_salary: number;
          allowances: number;
          overtime: number;
          bonus: number;
          deductions: number;
          bpjs: number;
          tax: number;
          gross_salary: number;
          net_salary: number;
          status: PayrollStatus;
          finalized_at: string | null;
          finalized_by: string | null;
          published_at: string | null;
          published_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["payrolls"]["Row"]> & {
          employee_id: string;
          payroll_period: string;
        };
        Update: Partial<Database["public"]["Tables"]["payrolls"]["Row"]>;
        Relationships: never[];
      };
      payroll_items: {
        Row: {
          id: string;
          payroll_id: string;
          category: string;
          label: string;
          amount: number;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["payroll_items"]["Row"]> & {
          payroll_id: string;
          category: string;
          label: string;
        };
        Update: Partial<Database["public"]["Tables"]["payroll_items"]["Row"]>;
        Relationships: never[];
      };
      notifications: {
        Row: {
          id: string;
          profile_id: string;
          title: string;
          message: string;
          type: string;
          link: string | null;
          is_read: boolean;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["notifications"]["Row"]> & {
          profile_id: string;
          title: string;
          message: string;
        };
        Update: Partial<Database["public"]["Tables"]["notifications"]["Row"]>;
        Relationships: never[];
      };
      audit_logs: {
        Row: {
          id: string;
          user_id: string | null;
          action: string;
          target_type: string;
          target_id: string | null;
          metadata: Json;
          ip_address: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["audit_logs"]["Row"]> & {
          action: string;
          target_type: string;
        };
        Update: Partial<Database["public"]["Tables"]["audit_logs"]["Row"]>;
        Relationships: never[];
      };
      system_settings: {
        Row: {
          key: string;
          value: Json;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: Partial<Database["public"]["Tables"]["system_settings"]["Row"]> & {
          key: string;
          value: Json;
        };
        Update: Partial<Database["public"]["Tables"]["system_settings"]["Row"]>;
        Relationships: never[];
      };
      import_jobs: {
        Row: {
          id: string;
          created_by: string | null;
          file_name: string;
          status: ImportJobStatus;
          total_rows: number;
          processed_rows: number;
          success_count: number;
          failed_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["import_jobs"]["Row"]> & {
          file_name: string;
          total_rows: number;
        };
        Update: Partial<Database["public"]["Tables"]["import_jobs"]["Row"]>;
        Relationships: never[];
      };
      import_job_items: {
        Row: {
          id: string;
          import_job_id: string;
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
          temporary_password: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["import_job_items"]["Row"]> & {
          import_job_id: string;
          row_number: number;
          employee_code: string;
          full_name: string;
          email: string;
        };
        Update: Partial<Database["public"]["Tables"]["import_job_items"]["Row"]>;
        Relationships: never[];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      app_role: AppRole;
      employment_status: EmploymentStatus;
      attendance_status: AttendanceStatus;
      leave_request_status: LeaveRequestStatus;
      payroll_status: PayrollStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
