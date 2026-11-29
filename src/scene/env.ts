import type { Vec2 } from "@/game/geometry-types";

/** Per-frame values shared between scene components without re-rendering React. */
export const env = {
  night: 0,
  camDistance: 0,
  focus: null as ((p: Vec2) => void) | null,
  scatter: null as ((p: Vec2) => void) | null,
};

export const reducedMotion = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
