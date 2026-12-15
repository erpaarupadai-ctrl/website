import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium cursor-pointer transition-all duration-200 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#E65100] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0D] disabled:pointer-events-none disabled:opacity-45 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-[#E65100] text-white shadow-[0_8px_24px_-6px_rgba(230,81,0,0.65)] hover:bg-[#BF4300] active:scale-[0.99]",
        destructive:
          "bg-red-500/20 text-red-200 border border-red-500/40 hover:bg-red-500/30 hover:text-white",
        outline:
          "border border-white/15 bg-white/[0.06] text-white backdrop-blur-md hover:bg-white/[0.12] hover:border-white/25",
        secondary:
          "border border-white/12 bg-white/[0.08] text-white backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] hover:bg-white/[0.14]",
        ghost: "text-white/80 hover:bg-white/[0.08] hover:text-white",
        link: "text-[#FF8A3D] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-xl px-6 text-base",
        touch: "min-h-[48px] rounded-2xl px-6 text-base font-medium",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
