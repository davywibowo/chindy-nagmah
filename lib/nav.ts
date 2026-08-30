import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  FileText,
  Wallet,
  Bell,
  ScrollText,
  Settings,
  User,
  type LucideIcon,
} from "lucide-react";
import type { AppRole } from "@/types";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const NAV_BY_ROLE: Record<AppRole, NavItem[]> = {
  admin: [
    { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
    { label: "Karyawan", href: "/admin/employees", icon: Users },
    { label: "Absensi", href: "/admin/attendance", icon: CalendarCheck },
    { label: "Cuti", href: "/admin/leave", icon: FileText },
    { label: "Payroll", href: "/admin/payroll", icon: Wallet },
    { label: "Notifikasi", href: "/admin/notifications", icon: Bell },
    { label: "Audit Log", href: "/admin/audit-logs", icon: ScrollText },
    { label: "Pengaturan", href: "/admin/settings", icon: Settings },
    { label: "Profil", href: "/admin/profile", icon: User },
  ],
  hrd: [
    { label: "Dashboard", href: "/hr/dashboard", icon: LayoutDashboard },
    { label: "Karyawan", href: "/hr/employees", icon: Users },
    { label: "Absensi", href: "/hr/attendance", icon: CalendarCheck },
    { label: "Pengajuan Cuti", href: "/hr/leave", icon: FileText },
    { label: "Payroll", href: "/hr/payroll", icon: Wallet },
    { label: "Notifikasi", href: "/hr/notifications", icon: Bell },
    { label: "Profil", href: "/hr/profile", icon: User },
  ],
  karyawan: [
    { label: "Dashboard", href: "/employee/dashboard", icon: LayoutDashboard },
    { label: "Riwayat Absensi", href: "/employee/attendance", icon: CalendarCheck },
    { label: "Cuti", href: "/employee/leave", icon: FileText },
    { label: "Slip Gaji", href: "/employee/payslip", icon: Wallet },
    { label: "Notifikasi", href: "/employee/notifications", icon: Bell },
    { label: "Profil", href: "/employee/profile", icon: User },
  ],
};

export const ROLE_LABEL: Record<AppRole, string> = {
  admin: "Admin",
  hrd: "HRD",
  karyawan: "Karyawan",
};
