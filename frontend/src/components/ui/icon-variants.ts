import { cva } from "class-variance-authority";

export const iconVariants = cva("shrink-0 pointer-events-none", {
  variants: {
    size: {
      xs: "size-3",
      sm: "size-3.5",
      md: "size-4",
      lg: "size-5",
      xl: "size-6",
    },
    tone: {
      default: "text-current",
      muted: "text-muted-foreground",
      primary: "text-primary",
      destructive: "text-destructive",
      success: "text-emerald-600 dark:text-emerald-400",
    },
  },
  defaultVariants: {
    size: "md",
    tone: "default",
  },
});
