/** When the player last used the pointer, touch or keyboard, in `performance.now()` milliseconds. */
let last = typeof performance !== "undefined" ? performance.now() : 0;

/** Counts as player input: the idle camera stops at once. Any keydown already counts, so keyboard controls need not call it. */
export function noteInput() {
  last = performance.now();
}

export const idleSeconds = () => (performance.now() - last) / 1000;

if (typeof window !== "undefined") for (const type of ["pointerdown", "pointermove", "wheel", "touchstart", "keydown"]) window.addEventListener(type, noteInput, { capture: true, passive: true });
