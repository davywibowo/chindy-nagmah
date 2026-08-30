import { Wallet } from "lucide-react";
import { PhasePlaceholder } from "@/components/ui/phase-placeholder";

export default function Page() {
  return (
    <PhasePlaceholder
      icon={Wallet}
      title="Slip Gaji"
      description="Lihat dan unduh slip gaji Anda."
      phase="Phase 4"
    />
  );
}
