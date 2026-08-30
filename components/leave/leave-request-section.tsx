"use client";

import { useRouter } from "next/navigation";
import { LeaveRequestForm } from "@/components/leave/leave-request-form";
import type { LeaveType } from "@/services/leave";

export function LeaveRequestSection({ leaveTypes, userId }: { leaveTypes: LeaveType[]; userId: string }) {
  const router = useRouter();
  return <LeaveRequestForm leaveTypes={leaveTypes} userId={userId} onSuccess={() => router.refresh()} />;
}
