import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: "default" | "success" | "warning" | "danger" | "info";
  hint?: string;
}

const toneStyles: Record<NonNullable<StatCardProps["tone"]>, string> = {
  default: "bg-brand-50 text-brand-700",
  success: "bg-status-successBg text-status-success",
  warning: "bg-status-warningBg text-status-warning",
  danger: "bg-status-dangerBg text-status-danger",
  info: "bg-status-infoBg text-status-info",
};

export function StatCard({ label, value, icon: Icon, tone = "default", hint }: StatCardProps) {
  return (
    <div className="card flex items-start justify-between p-5">
      <div>
        <p className="text-sm text-ink-500">{label}</p>
        <p className="mt-1.5 font-display text-2xl font-semibold text-ink-900">{value}</p>
        {hint && <p className="mt-1 text-xs text-ink-300">{hint}</p>}
      </div>
      <div className={cn("rounded-lg p-2.5", toneStyles[tone])}>
        <Icon className="h-5 w-5" strokeWidth={2} />
      </div>
    </div>
  );
}
