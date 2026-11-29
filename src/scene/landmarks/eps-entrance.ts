import * as THREE from "three";
import { add, box, type Parts } from "./shapes";

/** Underside of the first upper floor over the entrance, which the recess runs under. */
export const GROUND = 4.2;
/** The entrance recess in the north-west front, under the cantilevered upper floors: its span along x and its depth. */
export const ENTRY = { x0: 1.8, x1: 13, depth: 3.5 };
/** Glass doors against the recess's north-east side, and a frosted panel beside them. */
const DOORS = { x0: 9.3, x1: 12.8, panel: 7.4, top: 2.7 };
/**
 * The HackEPS banner on the back wall, south-west of the column. Seen from the street +x is on the left,
 * so its text runs from x1 towards x0.
 */
const BANNER = { x0: 2.55, x1: 6.8, y0: 2.55, y1: 3.55, cell: 0.12, gap: 0.07 };

/** Strokes of each letter on a 3 by 5 grid: [column from, row from, column to, row to], rows counted from the bottom. */
const LETTERS: Record<string, [number, number, number, number][]> = {
  H: [[0, 0, 1, 5], [2, 0, 3, 5], [1, 2, 2, 3]],
  A: [[0, 0, 1, 5], [2, 0, 3, 5], [1, 4, 2, 5], [1, 2, 2, 3]],
  C: [[0, 0, 1, 5], [1, 4, 3, 5], [1, 0, 3, 1]],
  K: [[0, 0, 1, 5], [1, 2, 2, 3], [2, 3, 3, 5], [2, 0, 3, 2]],
  E: [[0, 0, 1, 5], [1, 4, 3, 5], [1, 2, 2.5, 3], [1, 0, 3, 1]],
  P: [[0, 0, 1, 5], [1, 4, 3, 5], [2, 2, 3, 4], [1, 2, 2, 3]],
  S: [[0, 4, 3, 5], [0, 2, 1, 4], [1, 2, 3, 3], [2, 0, 3, 2], [0, 0, 2, 1]],
};

/**
 * The main entrance: a recess under the cantilevered floors lined in cream stone, glass doors at its
 * north-east end under a grey slatted band and a light strip, two round columns at the front, round
 * vents along the foot of the back wall, the HackEPS banner, and the crimson university sign outside.
 */
export function entrance(parts: Parts, S: number) {
  const { x0, x1, depth } = ENTRY;
  const back = depth - 0.06;
  add(parts, "concrete", box(x0, x1, -S, 0.03, 0, depth));
  add(parts, "shaft", box(x0, x1, 0, GROUND, back, depth));
  add(parts, "shaft", box(x0, x0 + 0.06, 0, GROUND, 0, depth));
  for (const y of [0.75, 1.65, 2.55]) add(parts, "concrete", box(x0, DOORS.panel, y - 0.015, y + 0.015, back - 0.02, back));
  for (let x = x0 + 1.4; x < DOORS.panel; x += 1.4) add(parts, "concrete", box(x - 0.015, x + 0.015, 0, 2.55, back - 0.02, back));
  for (let x = x0 + 0.9; x < DOORS.panel - 0.5; x += 1.5) add(parts, "dark", new THREE.CylinderGeometry(0.13, 0.13, 0.04, 14).rotateX(Math.PI / 2).translate(x, 0.35, back - 0.02));
  add(parts, "glass", box(DOORS.panel, DOORS.x1, 0, DOORS.top, back - 0.06, back));
  add(parts, "white", box(DOORS.panel + 0.05, DOORS.x0 - 0.05, 0.1, 1.6, back - 0.08, back - 0.06));
  for (const x of [DOORS.panel, DOORS.x0, 10.5, 11.6, DOORS.x1]) add(parts, "iron", box(x - 0.04, x + 0.04, 0, DOORS.top, back - 0.1, back));
  for (let y = DOORS.top + 0.15; y < GROUND - 0.15; y += 0.14) add(parts, "concrete", box(DOORS.panel, DOORS.x1, y, y + 0.06, back - 0.06, back));
  // light strip over the doors and lamps in the soffit, which light the recess at night
  add(parts, "globe", box(DOORS.panel, DOORS.x1, DOORS.top + 0.02, DOORS.top + 0.1, back - 0.14, back - 0.06));
  for (let x = x0 + 1.5; x < x1; x += 2.6) add(parts, "globe", box(x - 0.5, x + 0.5, GROUND - 0.04, GROUND, 1.4, 1.6));
  for (const [x, z, r] of [[7.9, 1.0, 0.28], [x0 + 0.4, 0.4, 0.18]]) add(parts, "white", new THREE.CylinderGeometry(r, r, GROUND + S, 20).translate(x, (GROUND - S) / 2, z));
  banner(parts, back);
  add(parts, "door", box(-1.9, -1.15, 0, 2.5, -1.75, -1.6));
  add(parts, "white", box(-1.75, -1.3, 1.7, 2.3, -1.78, -1.74));
  add(parts, "iron", box(-2, -1.05, -S, 0.08, -1.85, -1.5));
}

/** "HACKEPS" in cream block letters and the key logo (a ring with corner ticks, a bit inside and a key shaft) on the orange-red banner, on the wall at z = `wall`. */
function banner(parts: Parts, wall: number) {
  const { x0, x1, y0, y1, cell, gap } = BANNER;
  const z: [number, number] = [wall - 0.09, wall - 0.06];
  add(parts, "banner", box(x0, x1, y0, y1, wall - 0.06, wall - 0.02));
  const yc = (y0 + y1) / 2;
  const right = x1 - 0.15;
  // u runs along the reading direction from the banner's left edge as seen from the street
  const glyph = (u0: number, u1: number, v0: number, v1: number) => add(parts, "trim", box(right - u1, right - u0, yc + v0, yc + v1, ...z));
  [..."HACKEPS"].forEach((ch, i) => {
    const u = i * (3 * cell + gap);
    for (const [c0, r0, c1, r1] of LETTERS[ch]) glyph(u + c0 * cell, u + c1 * cell, (r0 - 2.5) * cell, (r1 - 2.5) * cell);
  });
  const uc = 7 * (3 * cell + gap) + 0.24;
  add(parts, "trim", new THREE.TorusGeometry(0.2, 0.045, 6, 28).translate(right - uc, yc, z[0] + 0.015));
  for (const [du, dv] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) glyph(uc + du * 0.27 - 0.03, uc + du * 0.27 + 0.03, dv * 0.27 - 0.03, dv * 0.27 + 0.03);
  glyph(uc - 0.09, uc + 0.05, -0.11, 0.01);
  glyph(uc + 0.3, uc + 0.72, -0.035, 0.035);
  glyph(uc + 0.6, uc + 0.66, -0.15, -0.035);
}
