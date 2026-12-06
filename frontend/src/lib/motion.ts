export const STUDIO_EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const STUDIO_EASE_EXIT: [number, number, number, number] = [0.4, 0, 1, 1];

export const STUDIO_SPRING = {
  type: "spring" as const,
  stiffness: 520,
  damping: 42,
  mass: 0.7,
};

export const STUDIO_FAST = {
  duration: 0.15,
  ease: STUDIO_EASE_OUT,
};

export const STUDIO_NORMAL = {
  duration: 0.22,
  ease: STUDIO_EASE_OUT,
};

export const STUDIO_EXIT = {
  duration: 0.16,
  ease: STUDIO_EASE_EXIT,
};

export function staggerDelay(index: number, step = 0.028, cap = 0.18): number {
  return Math.min(index * step, cap);
}
