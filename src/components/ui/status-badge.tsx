import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const statusBadgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight whitespace-nowrap",
  {
    variants: {
      variant: {
        ready: "border-emerald-brand/30 bg-sage-tint text-teal-deep",
        active: "border-teal-deep/20 bg-teal-deep text-warm-sand",
        upcoming: "border-amber-accent/40 bg-amber-accent/15 text-teal-deep",
        neutral: "border-border bg-muted text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  }
);

export interface StatusBadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof statusBadgeVariants> {
  dot?: boolean;
}

function StatusBadge({
  className,
  variant,
  dot = false,
  children,
  ...props
}: StatusBadgeProps) {
  return (
    <span
      data-slot="status-badge"
      className={cn(statusBadgeVariants({ variant }), className)}
      {...props}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 rounded-full",
            variant === "ready" && "bg-emerald-brand",
            variant === "active" && "bg-amber-accent",
            variant === "upcoming" && "bg-amber-accent",
            (!variant || variant === "neutral") && "bg-muted-foreground"
          )}
        />
      )}
      {children}
    </span>
  );
}

export { StatusBadge, statusBadgeVariants };
