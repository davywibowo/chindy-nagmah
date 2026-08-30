"use client";

import { useState } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import type { AppRole } from "@/types";

interface DashboardShellProps {
  role: AppRole;
  fullName: string;
  title: string;
  year: number;
  children: React.ReactNode;
}

export function DashboardShell({ role, fullName, title, year, children }: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-surface">
      <Sidebar role={role} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} year={year} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar fullName={fullName} title={title} onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
