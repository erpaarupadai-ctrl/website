import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors focus:outline-hidden focus:ring-2 focus:ring-[#E65100]",
  {
    variants: {
      variant: {
        default: "border-[#FF8A3D]/40 bg-[#E65100]/20 text-[#FF8A3D]",
        secondary: "border-white/15 bg-white/[0.08] text-white/85",
        success: "border-[#22C55E]/35 bg-[#22C55E]/15 text-[#86EFAC]",
        warning: "border-[#F59E0B]/35 bg-[#F59E0B]/15 text-[#FCD34D]",
        destructive: "border-[#EF4444]/35 bg-[#EF4444]/15 text-[#FCA5A5]",
        outline: "border-white/20 bg-transparent text-white",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
