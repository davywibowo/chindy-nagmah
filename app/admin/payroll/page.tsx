import { Wallet } from "lucide-react";
import { PhasePlaceholder } from "@/components/ui/phase-placeholder";

export default function Page() {
  return (
    <PhasePlaceholder
      icon={Wallet}
      title="Payroll"
      description="Pengelolaan payroll dan slip gaji seluruh karyawan."
      phase="Phase 4"
    />
  );
}
