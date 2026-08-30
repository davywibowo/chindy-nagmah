"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_BY_ROLE, ROLE_LABEL } from "@/lib/nav";
import type { AppRole } from "@/types";

interface SidebarProps {
  role: AppRole;
  mobileOpen: boolean;
  onClose: () => void;
  year: number;
}

export function Sidebar({ role, mobileOpen, onClose, year }: SidebarProps) {
  const pathname = usePathname();
  const items = NAV_BY_ROLE[role];

  const content = (
    <div className="flex h-full flex-col bg-brand-900 text-white">
      <div className="flex items-center justify-between px-5 py-6">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-white/10 p-2">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-sm font-semibold leading-tight">Fajar Benua</p>
            <p className="text-xs text-brand-300">{ROLE_LABEL[role]} Portal</p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="rounded-md p-1 text-brand-300 hover:bg-white/10 hover:text-white md:hidden"
          aria-label="Tutup menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-accent-500 text-white"
                  : "text-brand-100 hover:bg-white/10 hover:text-white"
              )}
            >
              <item.icon className="h-4.5 w-4.5 shrink-0" strokeWidth={2} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="px-5 py-4 text-xs text-brand-300">
        HRIS Fajar Benua &copy; {year}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside className="hidden w-64 shrink-0 md:block">{content}</aside>

      {/* Mobile drawer */}
      <div
        className={cn(
          "fixed inset-0 z-40 md:hidden",
          mobileOpen ? "pointer-events-auto" : "pointer-events-none"
        )}
      >
        <div
          className={cn(
            "absolute inset-0 bg-ink-900/50 transition-opacity",
            mobileOpen ? "opacity-100" : "opacity-0"
          )}
          onClick={onClose}
        />
        <div
          className={cn(
            "absolute inset-y-0 left-0 w-72 max-w-[85%] transition-transform duration-200",
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          {content}
        </div>
      </div>
    </>
  );
}
