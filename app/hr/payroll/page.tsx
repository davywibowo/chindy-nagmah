import { Wallet } from "lucide-react";
import { PhasePlaceholder } from "@/components/ui/phase-placeholder";

export default function Page() {
  return (
    <PhasePlaceholder
      icon={Wallet}
      title="Payroll"
      description="Buat, finalisasi, dan publish payroll & slip gaji."
      phase="Phase 4"
    />
  );
}
