/** Highest render quality step. `PerformanceMonitor` moves one step down on a decline and one up on an incline. */
export const TOP_QUALITY = 2;

/**
 * Render settings for a quality step. Ambient occlusion is the first thing to go when the frame rate
 * drops, then the pixel ratio falls to 1. High-DPR screens get their smoothing from the pixel density,
 * and MSAA on top of that costs too much on integrated GPUs.
 */
export function quality(step: number, deviceDpr: number) {
  const dpr = step >= 1 ? Math.min(1.75, deviceDpr) : 1;
  return { dpr, ao: step >= 2, msaa: dpr > 1.25 ? 0 : 4 };
}

/** Ink line offset in device pixels for a width in CSS pixels, so lines keep their on-screen width on dpr 2-3 phones. */
export function inkWidth(cssPx: number, dpr: number) {
  return cssPx * Math.min(3, Math.max(1, dpr));
}
