import type { LucideIcon } from "lucide-react";

interface PhasePlaceholderProps {
  icon: LucideIcon;
  title: string;
  description: string;
  phase: string;
}

export function PhasePlaceholder({ icon: Icon, title, description, phase }: PhasePlaceholderProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-surface-border bg-surface-card px-6 py-16 text-center">
      <div className="mb-4 rounded-xl bg-brand-50 p-3">
        <Icon className="h-6 w-6 text-brand-500" />
      </div>
      <h2 className="font-display text-lg font-semibold text-ink-900">{title}</h2>
      <p className="mt-1.5 max-w-sm text-sm text-ink-500">{description}</p>
      <span className="badge-info mt-4">{phase}</span>
    </div>
  );
}
