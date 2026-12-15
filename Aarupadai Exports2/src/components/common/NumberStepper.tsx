import React from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { round2 } from "@/lib/format";
import { cn } from "@/lib/utils";

export function NumberStepper({
  value,
  onChange,
  step = 10,
  min = 0,
  max,
  unit,
  className,
}: {
  value: number;
  onChange: (next: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  className?: string;
}) {
  const clamp = (n: number) => {
    let next = Math.max(min, round2(n));
    if (max !== undefined) next = Math.min(max, next);
    return next;
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Button
        type="button"
        variant="secondary"
        size="touch"
        className="w-12 px-0 shrink-0"
        onClick={() => onChange(clamp(value - step))}
        aria-label="Decrease"
      >
        <Minus className="h-5 w-5" />
      </Button>
      <div className="relative flex-1 min-w-[96px]">
        <Input
          type="number"
          step="any"
          min={min}
          max={max}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => onChange(clamp(Number(e.target.value) || 0))}
          className="h-12 text-center text-base font-medium pr-8"
        />
        {unit && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-white/60">
            {unit}
          </span>
        )}
      </div>
      <Button
        type="button"
        variant="secondary"
        size="touch"
        className="w-12 px-0 shrink-0"
        onClick={() => onChange(clamp(value + step))}
        aria-label="Increase"
      >
        <Plus className="h-5 w-5" />
      </Button>
    </div>
  );
}
