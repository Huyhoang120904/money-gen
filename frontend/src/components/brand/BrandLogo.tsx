import { cn } from "@/lib/utils";

export function BrandLogo({ className }: { className?: string }) {
  return (
    <svg
      className={cn("size-7 shrink-0", className)}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M18.25 8.2H7.9a3.6 3.6 0 0 0-3.6 3.6v8.4a3.6 3.6 0 0 0 3.6 3.6h10.35"
        stroke="var(--studio-logo-indigo)"
        strokeWidth="2.6"
        strokeLinecap="butt"
        strokeLinejoin="round"
      />
      <path
        d="M9.7 12.1 15.6 16l-5.9 3.9Z"
        fill="var(--studio-logo-indigo)"
        stroke="var(--studio-logo-indigo)"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <rect x="20" y="12.2" width="2.2" height="7.6" rx="1.1" fill="var(--studio-logo-cyan)" />
      <rect x="23.4" y="6.8" width="2.2" height="18.4" rx="1.1" fill="var(--studio-logo-cyan)" />
      <rect x="26.8" y="12.8" width="2.2" height="6.4" rx="1.1" fill="var(--studio-logo-cyan)" />
    </svg>
  );
}
