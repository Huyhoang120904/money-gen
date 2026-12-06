import { createContext, useContext, useEffect, useMemo } from "react";

export interface BreadcrumbSegment {
  label: string;
  to?: string;
}

interface StudioBreadcrumbContextValue {
  setBreadcrumbs: (segments: BreadcrumbSegment[]) => void;
}

export const StudioBreadcrumbContext = createContext<StudioBreadcrumbContextValue | null>(null);

export function useStudioBreadcrumbs(segments: BreadcrumbSegment[]): void {
  const ctx = useContext(StudioBreadcrumbContext);
  const signature = segments.map((seg) => `${seg.label}|${seg.to ?? ""}`).join(";;");

  const stableSegments = useMemo(
    () =>
      signature
        ? signature.split(";;").map((part) => {
            const sepIdx = part.lastIndexOf("|");
            const label = sepIdx >= 0 ? part.slice(0, sepIdx) : part;
            const to = sepIdx >= 0 ? part.slice(sepIdx + 1) : "";
            return to ? { label, to } : { label };
          })
        : [],
    [signature],
  );

  useEffect(() => {
    if (!ctx) return;
    ctx.setBreadcrumbs(stableSegments);
  }, [ctx, stableSegments]);
}
