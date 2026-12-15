import React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  highlight = "default",
  onClick,
  className,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: LucideIcon;
  highlight?: "default" | "orange" | "success" | "danger" | "warning";
  onClick?: () => void;
  className?: string;
}) {
  const surfaceClass =
    highlight === "orange"
      ? "glass-orange"
      : highlight === "success"
        ? "glass-success"
        : highlight === "danger"
          ? "glass-danger"
          : highlight === "warning"
            ? "glass-warning"
            : "glass";

  const valueColor =
    highlight === "orange"
      ? "text-[#FF8A3D]"
      : highlight === "success"
        ? "text-[#86EFAC]"
        : highlight === "danger"
          ? "text-[#FCA5A5]"
          : highlight === "warning"
            ? "text-[#FCD34D]"
            : "text-white";

  const Comp = onClick ? "button" : "div";

  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        surfaceClass,
        "p-4 sm:p-5 text-left transition-transform duration-150",
        onClick && "cursor-pointer hover:-translate-y-0.5 active:scale-[0.99]",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium uppercase tracking-wider text-white/70">{label}</span>
        {Icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/[0.08] text-[#FF8A3D]">
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <div className={cn("mt-3 text-2xl sm:text-3xl font-medium tracking-tight", valueColor)}>
        {value}
      </div>
      {sublabel && <p className="mt-1 text-xs text-white/65">{sublabel}</p>}
    </Comp>
  );
}
