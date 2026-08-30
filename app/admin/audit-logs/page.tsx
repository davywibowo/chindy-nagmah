import { ScrollText } from "lucide-react";
import { PhasePlaceholder } from "@/components/ui/phase-placeholder";

export default function Page() {
  return (
    <PhasePlaceholder
      icon={ScrollText}
      title="Audit Log"
      description="Riwayat aktivitas penting di sistem (append-only)."
      phase="Phase 5"
    />
  );
}
