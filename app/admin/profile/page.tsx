import { User } from "lucide-react";
import { PhasePlaceholder } from "@/components/ui/phase-placeholder";

export default function Page() {
  return (
    <PhasePlaceholder
      icon={User}
      title="Profil Saya"
      description="Kelola informasi akun Anda."
      phase="Phase 1"
    />
  );
}
