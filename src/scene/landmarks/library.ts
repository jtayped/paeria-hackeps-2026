import type { Vec2 } from "@/game/geometry-types";
import { tilted } from "./campus";
import { add, along, box, merge, prism, type Built, type Parts } from "./shapes";

/**
 * The Campus de Cappont library, in its own frame: origin at the middle of the roof lights, x along the
 * main block (towards its south-east end), z across it towards the square, y up from the square's paving
 * at the atrium. Outlines are the Catastro parts read together: the block along the avenue at full
 * height (Catastro counts its atrium as one or two storeys, since it is one tall void), and the wing
 * along Carrer de Jaume II that wraps round the lower cream volume Catastro maps on its own.
 */

/** Top of the main block's parapet, and of the wing's, over the square. */
export const LIBRARY_TOP = 17.3;
const WING_TOP = 13.5;
const FLOOR = 4.2;
/** Where the floor is taken: on the paving in front of the atrium doors. */
export const LIBRARY_ENTRY: Vec2 = [-5, 17];

const BLOCK: Vec2[] = [[38.9, -14.4], [33.9, 16.1], [21.9, 15.3], [10.6, 14.6], [7.6, 14.4], [-16.3, 12.8], [-16, 9.5], [-23.4, 9.1], [-23, 2], [-29.9, 1.5], [-29.6, -2.9], [-36.1, -3.3], [-35.3, -14.4]];
const WING: Vec2[] = [[-35.3, -14.4], [-36.1, -3.3], [-29.6, -2.9], [-29.9, 1.5], [-23, 2], [-23.4, 9.1], [-30, 8.6], [-30.5, 15.2], [-38.3, 14.7], [-38.8, 21.9], [-46.5, 21.4], [-48, 43.7], [-39.8, 44.3], [-40.2, 51.1], [-52.8, 50.2], [-48.4, -14.4]];
/** Block and wing together, for keeping props out and blocking the camera's view. */
export const LIBRARY_OUTLINE: Vec2[] = [...BLOCK.slice(0, 7), [-23.4, 9.1], [-30, 8.6], ...WING.slice(7)];
/** The atrium's glass front onto the square, under the roof lights, between its two end piers. */
const ATRIUM: [Vec2, Vec2] = [[-16.3, 12.8], [21.9, 15.3]];
/** The low glass link to the round reading room, whose wall it runs into. */
const LINK = { x0: 3, x1: 11, z0: 14.4, z1: 20.6 };

const lerp = (a: Vec2, b: Vec2, t: number): Vec2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export function buildLibrary(sink: number): Built {
  const parts: Parts = {};
  const S = sink;
  add(parts, "shaft", prism(BLOCK, -S, LIBRARY_TOP));
  add(parts, "shaft", prism(WING, -S, WING_TOP));
  for (const [outline, top] of [[BLOCK, LIBRARY_TOP], [WING, WING_TOP]] as const) {
    add(parts, "concrete", prism([...outline], top, top + 0.02));
    const mid = outline.reduce<Vec2>((m, p) => [m[0] + p[0] / outline.length, m[1] + p[1] / outline.length], [0, 0]);
    outline.forEach((a, i) => add(parts, "trim", along(a, outline[(i + 1) % outline.length], top - 0.4, top + 0.5, 0.3, 0.12, mid)));
  }
  // window ribbons: the block's avenue front and south-east end, the wing's street front and its end on the square
  ribbons(parts, BLOCK[12], BLOCK[0], [0, FLOOR, 2 * FLOOR, 3 * FLOOR], [0, 0]);
  ribbons(parts, BLOCK[0], BLOCK[1], [0, FLOOR, 2 * FLOOR, 3 * FLOOR], [0, 0]);
  ribbons(parts, WING[15], WING[14], [FLOOR, 2 * FLOOR], [-40, 15]);
  ribbons(parts, WING[14], WING[13], [0, FLOOR, 2 * FLOOR], [-40, 15]);
  atrium(parts, S);
  link(parts, S);
  roof(parts);
  return merge(parts);
}

/** A glass ribbon with a sill and slim mullions on the wall a-b, at each floor height in `floors`, `c` being inside the building. */
function ribbons(parts: Parts, a: Vec2, b: Vec2, floors: number[], c: Vec2) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [p, q] = [lerp(a, b, 1.5 / len), lerp(a, b, 1 - 1.5 / len)];
  const n = Math.round((len - 3) / 1.8);
  for (const f of floors) {
    add(parts, "glass", along(p, q, f + 1, f + 3, 0.08, 0.01, c));
    add(parts, "concrete", along(p, q, f + 0.9, f + 1, 0.2, 0.06, c));
    for (let i = 0; i <= n; i++) {
      const t = (1.5 + ((len - 3) * i) / n) / len;
      add(parts, "concrete", along(lerp(a, b, t - 0.06 / len), lerp(a, b, t + 0.06 / len), f + 1, f + 3, 0.12, 0.05, c));
    }
  }
}

/**
 * The atrium: a full-height glass front behind dark horizontal louvres, in four bays between white
 * piers, with a white band along its top, clear glass and doors at the bottom under a white canopy.
 */
function atrium(parts: Parts, S: number) {
  const [a, b] = ATRIUM;
  const c: Vec2 = [0, 0];
  const top = LIBRARY_TOP - 0.8;
  add(parts, "glass", along(a, b, -S, top, 0.1, 0.02, c));
  for (let y = 3.4; y < top - 0.2; y += 0.45) add(parts, "slate", along(a, b, y, y + 0.14, 0.32, 0.3, c));
  for (const y of [3.2, 8.3, 13.2]) add(parts, "white", along(a, b, y - 0.1, y + 0.1, 0.5, 0.36, c));
  add(parts, "white", along(a, b, top, LIBRARY_TOP - 0.4, 0.7, 0.36, c));
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let k = 0; k <= 4; k++) add(parts, "white", along(lerp(a, b, k / 4 - 0.45 / len), lerp(a, b, k / 4 + 0.45 / len), -S, top, 0.8, 0.45, c));
  // doors in the second bay, under a white canopy
  const [d0, d1] = [lerp(a, b, 0.3), lerp(a, b, 0.42)];
  add(parts, "dark", along(d0, d1, 0, 2.7, 0.08, 0.12, c));
  add(parts, "white", along(lerp(a, b, 0.28), lerp(a, b, 0.44), 2.9, 3.15, 2.2, 1.1, c));
}

/** The one-storey glass link from the atrium to the reading room, under a white roof slab. */
function link(parts: Parts, S: number) {
  const { x0, x1, z0, z1 } = LINK;
  add(parts, "glass", box(x0 + 0.1, x1 - 0.1, -S, 3.8, z0, z1));
  add(parts, "white", box(x0 - 0.3, x1 + 0.3, 3.8, 4.2, z0, z1));
  for (let x = x0 + 0.1; x <= x1; x += 1.95) add(parts, "iron", box(x - 0.05, x + 0.05, 0, 3.8, z0, z1 + 0.04));
}

/**
 * On the roof: two rows of grey roof-light cylinders, about 2.4 m across, whose tops slope up towards
 * +x, on a plate over the atrium, and rows of solar panels on the rest of the block and on the wing.
 */
function roof(parts: Parts) {
  const T = LIBRARY_TOP - 0.4;
  const [len, r] = [34, 6];
  add(parts, "concrete", box(-len / 2, len / 2, T, T + 0.3, -r, r));
  const cols = Math.round(len / 3.2);
  for (let i = 0; i < cols; i++)
    for (const z of [-r * 0.42, r * 0.42]) {
      const x = -len / 2 + (i + 0.5) * (len / cols);
      add(parts, "slate", tilted(1.2, () => T + 0.3, (u) => T + 2.9 + 0.35 * u).translate(x, 0, z));
      add(parts, "dark", tilted(0.95, (u) => T + 2.88 + 0.35 * u, (u) => T + 2.93 + 0.35 * u).translate(x, 0, z));
    }
  for (let x = -32; x < 35; x += 2.6) {
    if (Math.abs(x) < len / 2 + 1.5) continue;
    add(parts, "solar", box(x, x + 2.2, T + 0.5, T + 0.6, -12, 0));
  }
  for (let z = -11; z < 12; z += 2.6) add(parts, "solar", box(-46, -38, WING_TOP - 0.1, WING_TOP, z, z + 2.2));
}
