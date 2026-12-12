import type { ReactNode } from "react";
import { Fade } from "@animate-ui/react/primitives/effects/fade";

import { STUDIO_EASE_OUT } from "@/lib/motion";

interface PageRevealProps {
  children: ReactNode;
  className?: string;
}

export function PageReveal({ children, className }: PageRevealProps) {
  return (
    <Fade
      initialOpacity={0}
      opacity={1}
      transition={{ duration: 0.16, ease: STUDIO_EASE_OUT }}
      className={className}
    >
      {children}
    </Fade>
  );
}
