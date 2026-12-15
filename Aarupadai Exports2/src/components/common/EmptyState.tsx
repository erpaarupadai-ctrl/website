import React from "react";
import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "glass flex flex-col items-center justify-center p-10 text-center",
        className,
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E65100]/15 text-[#FF8A3D] border border-[#FF8A3D]/30">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-base font-medium text-white">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-sm text-white/65">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
