import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type StatusTone = "success" | "warning" | "destructive" | "default" | "secondary";

const STATUS_MAP: Record<string, { label: string; tone: StatusTone }> = {
  draft: { label: "Draft", tone: "secondary" },
  pending_approval: { label: "Pending Approval", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "destructive" },
  cancelled: { label: "Cancelled", tone: "secondary" },
  closed: { label: "Closed", tone: "secondary" },

  uploaded: { label: "Uploaded", tone: "secondary" },
  extracted: { label: "Extracted", tone: "secondary" },
  verified_pass: { label: "Verified Pass", tone: "success" },
  verified_fail: { label: "Verified Fail", tone: "destructive" },
  accepted: { label: "Accepted", tone: "success" },
  denied: { label: "Denied", tone: "destructive" },
  override_requested: { label: "Override Requested", tone: "warning" },
  override_approved: { label: "Override Approved", tone: "warning" },

  pass: { label: "Pass", tone: "success" },
  fail: { label: "Fail", tone: "destructive" },
  warn: { label: "Warn", tone: "warning" },

  pending: { label: "Pending", tone: "warning" },
  in_progress: { label: "In Progress", tone: "default" },
  partial: { label: "Partial", tone: "warning" },

  in_transit: { label: "In Transit", tone: "default" },
  received: { label: "Received", tone: "success" },
  disputed: { label: "Disputed", tone: "destructive" },
  active: { label: "Active", tone: "success" },
  completed: { label: "Completed", tone: "success" },

  cleared: { label: "Cleared", tone: "success" },
  released: { label: "Released", tone: "success" },
  locked: { label: "Locked", tone: "destructive" },
  ready: { label: "Ready", tone: "success" },

  open: { label: "Open", tone: "destructive" },
  claimed: { label: "Claimed", tone: "warning" },
  settled: { label: "Settled", tone: "success" },
  written_off: { label: "Written Off", tone: "secondary" },
};

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: string;
  label?: string;
  className?: string;
}) {
  const mapped = STATUS_MAP[status] ?? {
    label: status.replace(/_/g, " "),
    tone: "secondary" as const,
  };
  return (
    <Badge variant={mapped.tone} className={cn("capitalize whitespace-nowrap", className)}>
      {label ?? mapped.label}
    </Badge>
  );
}
