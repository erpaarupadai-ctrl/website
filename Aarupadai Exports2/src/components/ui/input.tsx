import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2 text-sm text-white backdrop-blur-md transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-white placeholder:text-white/45 focus-visible:border-[#173A8A] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#173A8A]/40 disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
