import * as THREE from "three";
import type { Vec2 } from "@/game/geometry-types";
import { ENTRY, entrance, GROUND } from "./eps-entrance";
import { epsHall } from "./eps-hall";
import { add, along, box, merge, prism, type Built, type Parts } from "./shapes";

/**
 * The Escola Politècnica Superior on the Campus de Cappont, in its own frame: x runs along the
 * north-west front (the main entrance, facing Carrer de Jaume II) from its west corner towards the
 * north-east, z runs across towards the campus square, y up from the entrance floor. Measured off the
 * Catastro footprints (one four-storey wing, a five-storey corner tower, a one-storey hall).
 */

const FLOOR = 3.6;
const ROOF = GROUND + 3 * FLOOR;
const TOWER_TOP = 18;
const LONG = 50.5;
const DEEP = 18.3;

export const EPS_TOP = TOWER_TOP;
/** Where the floor level is taken: on the paving just outside the entrance. */
export const EPS_ENTRY: Vec2 = [8, -1.5];

const WING: Vec2[] = [[0, 0], [LONG, 0], [LONG, DEEP], [9.6, DEEP], [7, 6.9], [4.5, 6.9], [0, 14.8]];
const TOWER: Vec2[] = [[0.2, 14.8], [4.5, 6.9], [7, 6.9], [9.6, 18.7], [-3.6, 21.7]];
/** Wing, tower and hall together, for keeping props out and blocking the camera's view. */
export const EPS_OUTLINE: Vec2[] = [[0, 0], [LONG, 0], [LONG, DEEP], [45.5, DEEP], [45.5, 43.3], [7.5, 43.3], [7.5, 26.1], [9.6, 18.7], [-3.6, 21.7], [0, 14.8]];

export function buildEps(sink: number): Built {
  const parts: Parts = {};
  const S = sink;
  // the ground floor is cut back under the entrance; the floors above carry on over it
  const groundOutline: Vec2[] = [[0, 0], [ENTRY.x0, 0], [ENTRY.x0, ENTRY.depth], [ENTRY.x1, ENTRY.depth], [ENTRY.x1, 0], ...WING.slice(1)];
  add(parts, "shaft", prism(groundOutline, -S, GROUND));
  add(parts, "shaft", prism(WING, GROUND, ROOF));
  add(parts, "concrete", prism(WING, ROOF, ROOF + 0.02).translate(0, 0.01, 0));
  const mid: Vec2 = [25, 9];
  WING.forEach((a, i) => add(parts, "trim", along(a, WING[(i + 1) % WING.length], ROOF, ROOF + 0.7, 0.3, 0.12, mid)));
  for (const side of [-1, 1] as const) {
    const z = side < 0 ? 0 : DEEP;
    // north-west front: every upper floor; square side: only above the hall, and the short stretch past it
    for (const [k, f] of [GROUND, GROUND + FLOOR, GROUND + 2 * FLOOR].entries()) {
      if (side < 0) ribbon(parts, 1.2, LONG - 1.2, f, z, side);
      else if (k > 0) ribbon(parts, 10.2, LONG - 1.2, f, z, side);
      else ribbon(parts, 46, LONG - 0.8, f, z, side);
    }
    joints(parts, z, side);
  }
  for (let x = 15.5; x < LONG - 1; x += 3) smallWindow(parts, x, 0, -1);
  for (let x = 46.5; x < LONG - 1; x += 3) smallWindow(parts, x, DEEP, 1);
  ends(parts);
  entrance(parts, S);
  roofPlant(parts);
  tower(parts, S);
  epsHall(parts, 0.5 - S, S);
  return merge(parts);
}

/** A ribbon window along a long front at floor height `f`, with mullions and the slatted grey sunshade over it, its slats stepping down as they reach out. */
function ribbon(parts: Parts, x0: number, x1: number, f: number, z: number, side: 1 | -1) {
  const zz = (a: number, b: number): [number, number] => (side < 0 ? [z - b, z - a] : [z + a, z + b]);
  add(parts, "glass", box(x0, x1, f + 0.8, f + 2.6, ...zz(-0.01, 0.04)));
  for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.round((x1 - x0) / 1.6)) add(parts, "concrete", box(x - 0.05, x + 0.05, f + 0.8, f + 2.6, ...zz(0, 0.09)));
  add(parts, "concrete", box(x0, x1, f + 0.72, f + 0.8, ...zz(0, 0.12)));
  for (let k = 0; k < 5; k++) add(parts, "slate", box(x0 - 0.2, x1 + 0.2, f + 3 - k * 0.08, f + 3.05 - k * 0.08, ...zz(0.2 + k * 0.24, 0.4 + k * 0.24)));
  for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.round((x1 - x0) / 4.5)) add(parts, "slate", box(x - 0.04, x + 0.04, f + 2.62, f + 3.1, ...zz(0, 1.3)));
}

/** Joints of the stone cladding on a long front: a horizontal line every 1.4 m and staggered vertical ones, kept off the windows. */
function joints(parts: Parts, z: number, side: 1 | -1) {
  const zz = (a: number, b: number): [number, number] => (side < 0 ? [z - b, z - a] : [z + a, z + b]);
  const rows = [1.4, 2.8, ...[GROUND, GROUND + FLOOR, GROUND + 2 * FLOOR].map((f) => f + FLOOR + 0.05)].filter((y) => y < ROOF - 0.5);
  for (const y of rows)
    for (const [a, b] of side < 0 && y < GROUND ? [[0, ENTRY.x0], [ENTRY.x1, LONG]] : [[0, LONG]]) add(parts, "concrete", box(a, b, y - 0.02, y + 0.02, ...zz(0, 0.02)));
  [0, 1.4, 2.8].forEach((y, r) => {
    for (let x = 1.2 + (r % 2) * 1.2; x < LONG; x += 2.4) {
      if (side < 0 && x > ENTRY.x0 - 0.2 && x < ENTRY.x1 + 0.2) continue;
      add(parts, "concrete", box(x - 0.02, x + 0.02, y, y + 1.4, ...zz(0, 0.02)));
    }
  });
}

function smallWindow(parts: Parts, x: number, z: number, side: 1 | -1) {
  const zz = (a: number, b: number): [number, number] => (side < 0 ? [z - b, z - a] : [z + a, z + b]);
  add(parts, "concrete", box(x - 0.6, x + 0.6, 1.5, 2.7, ...zz(0, 0.03)));
  add(parts, "glass", box(x - 0.5, x + 0.5, 1.6, 2.6, ...zz(0, 0.05)));
}

/** One tall narrow window slot high on the blank west end, a column of windows on the north-east end. */
function ends(parts: Parts) {
  add(parts, "slate", box(-0.06, 0.01, GROUND + FLOOR - 0.15, ROOF - 0.65, 6.25, 8.15));
  add(parts, "glass", box(-0.09, 0.01, GROUND + FLOOR, ROOF - 0.8, 6.4, 8));
  for (const y of [GROUND + FLOOR + 1.2, GROUND + 2 * FLOOR + 1.2]) add(parts, "slate", box(-0.12, 0.01, y - 0.04, y + 0.04, 6.4, 8));
  for (const f of [GROUND, GROUND + FLOOR, GROUND + 2 * FLOOR]) for (const z of [3.5, 9, 14.5]) add(parts, "glass", box(LONG - 0.01, LONG + 0.05, f + 0.9, f + 2.4, z - 0.6, z + 0.6));
}

/** Plant boxes along the north-west half of the roof, tilted solar panels along the square side. */
function roofPlant(parts: Parts) {
  for (const [x0, x1] of [[13, 19], [22, 30], [33, 37], [41, 46]]) add(parts, "concrete", box(x0, x1, ROOF, ROOF + 1.6, 3, 7));
  for (let x = 12; x < LONG - 3; x += 2.6)
    add(parts, "solar", new THREE.BoxGeometry(2.2, 0.06, 4.5).rotateX(-0.3).translate(x + 1.1, ROOF + 0.8, 13));
}

/**
 * The glass corner tower at the west end, a storey over the wing: striped glazing behind grey horizontal
 * louvres all round, a pale band along its top, and a strip of vertical fins down the edge by its point.
 */
function tower(parts: Parts, S: number) {
  const c: Vec2 = [3, 14];
  add(parts, "glass", prism(TOWER, -S, TOWER_TOP - 1.2));
  add(parts, "shaft", prism(TOWER, TOWER_TOP - 1.2, TOWER_TOP));
  add(parts, "concrete", prism(TOWER, TOWER_TOP, TOWER_TOP + 0.25));
  TOWER.forEach((a, i) => {
    const b = TOWER[(i + 1) % TOWER.length];
    for (let y = 0.9; y < TOWER_TOP - 1.4; y += 0.55) add(parts, "concrete", along(a, b, y, y + 0.1, 0.18, 0.08, c));
  });
  const [tip, side] = [TOWER[4], TOWER[0]];
  const lerp = (t: number): Vec2 => [tip[0] + (side[0] - tip[0]) * t, tip[1] + (side[1] - tip[1]) * t];
  for (let k = 0; k < 6; k++) add(parts, "slate", along(lerp(0.04 + k * 0.035), lerp(0.05 + k * 0.035), 0.5, TOWER_TOP - 1.2, 0.5, 0.3, c));
}
