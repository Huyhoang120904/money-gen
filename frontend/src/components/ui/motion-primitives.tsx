import type { ReactNode } from "react";
import { motion } from "motion/react";

import { STUDIO_NORMAL } from "@/lib/motion";

interface PageRevealProps {
  children: ReactNode;
  className?: string;
}

export function PageReveal({ children, className }: PageRevealProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={STUDIO_NORMAL}
      className={className}
    >
      {children}
    </motion.div>
  );
}
