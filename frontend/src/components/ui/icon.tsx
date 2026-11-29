import type { VariantProps } from "class-variance-authority";
import type { LucideIcon, LucideProps } from "lucide-react";

import { iconVariants } from "@/components/ui/icon-variants";
import { cn } from "@/lib/utils";

export interface IconProps
  extends Omit<LucideProps, "ref" | "size">, VariantProps<typeof iconVariants> {
  icon: LucideIcon;
  spin?: boolean;
  label?: string;
}

export function Icon({
  icon: IconComponent,
  size = "md",
  tone = "default",
  spin = false,
  label,
  strokeWidth = 2,
  className,
  ...props
}: IconProps) {
  return (
    <IconComponent
      data-slot="icon"
      strokeWidth={strokeWidth}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn(iconVariants({ size, tone }), spin && "animate-spin", className)}
      {...props}
    />
  );
}
