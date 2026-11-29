import * as THREE from "three";
import type { Vec2 } from "@/game/geometry-types";
import { add, box, merge, rod, type Built, type Parts } from "./shapes";

/**
 * El flan and the lift beside it, in each piece's frame: x along its yaw, z across, y up from its base.
 * Read off the orthophoto and the 2020 and 2025 photos of the square: a round mound of brick steps with two
 * steel handrails up the side facing the church, a grey box-beam deck with glass parapets from its top to a
 * glass lift shaft, and a steel footbridge from the top of the shaft into the alley up the hill.
 */

/** Rise and tread of the flan's steps. */
export const FLAN = { rise: 0.3, tread: 0.4 };
const DECK = { half: 1.7, thick: 0.7 };
/** Half the shaft's length and width, and how far its roof stands over the footbridge. */
export const LIFT = { half: [1.95, 1.15] as Vec2, roof: 3.2 };
const BRIDGE_HALF = 1.25;

/** The flan's base circle with the deck reaching out of it along x to `deck`. */
export function flanOutline(r: number, deck: number): Vec2[] {
  const a0 = Math.asin(DECK.half / r);
  const ring = Array.from({ length: 25 }, (_, i): Vec2 => {
    const a = a0 + (i / 24) * (Math.PI * 2 - 2 * a0);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  return [...ring, [deck, -DECK.half], [deck, DECK.half]];
}

/** A parapet of glass panes with a steel top rail along x from u0 to u1 at z, standing on y. */
function glassRail(parts: Parts, u0: number, u1: number, z: number, y: number) {
  add(parts, "pane", box(u0, u1, y, y + 1, z - 0.03, z + 0.03));
  add(parts, "white", box(u0, u1, y + 1, y + 1.06, z - 0.05, z + 0.05));
}

/** `stair` is the frame angle the handrails climb from; every step reaches `sink` below the base. */
export function buildFlan(r: number, steps: number, stair: number, deck: number, sink: number): Built {
  const parts: Parts = {};
  const top = steps * FLAN.rise;
  const rTop = r - (steps - 1) * FLAN.tread;
  for (let k = 0; k < steps; k++) {
    const rk = r - k * FLAN.tread;
    add(parts, "brick", new THREE.CylinderGeometry(rk, rk, (k + 1) * FLAN.rise + sink, 64).translate(0, ((k + 1) * FLAN.rise - sink) / 2, 0));
  }
  add(parts, "concrete", new THREE.CylinderGeometry(rTop - 0.05, rTop - 0.05, 0.06, 48).translate(0, top + 0.03, 0));
  // two parallel handrails straight down the steps, on posts at both ends and in the middle
  const [sx, sz, nx, nz] = [Math.cos(stair), -Math.sin(stair), Math.sin(stair), Math.cos(stair)];
  const stepTop = (rho: number) => (Math.min(steps - 1, Math.max(0, Math.floor((r - rho) / FLAN.tread))) + 1) * FLAN.rise;
  for (const o of [-1.4, 1.4]) {
    const [t0, t1] = [Math.sqrt((r - 0.2) ** 2 - o * o), Math.sqrt(rTop ** 2 - o * o) - 0.2];
    const at = (t: number): [number, number, number] => [sx * t + nx * o, stepTop(Math.hypot(t, o)) + 0.9, sz * t + nz * o];
    add(parts, "white", rod(at(t0), at(t1), 0.04));
    for (const t of [t0, (t0 + t1) / 2, t1]) {
      const [x, y, z] = at(t);
      add(parts, "white", rod([x, y - 0.9, z], [x, y, z], 0.035));
    }
  }
  // the deck from the platform to the lift, on two columns past the steps
  add(parts, "concrete", box(0, deck, top - DECK.thick, top + 0.02, -DECK.half, DECK.half));
  for (const z of [-DECK.half + 0.05, DECK.half - 0.05]) glassRail(parts, rTop * 0.5, deck, z, top);
  for (const u of [r + 1.2, deck - 1.2]) add(parts, "concrete", new THREE.CylinderGeometry(0.25, 0.25, top - DECK.thick + sink, 12).translate(u, (top - DECK.thick - sink) / 2, 0));
  return merge(parts);
}

/** The shaft from below the square to its roof, with the footbridge leaving its far end at `upper`. */
export function buildLift(upper: number, bridge: number, sink: number): Built {
  const parts: Parts = {};
  const [hx, hz] = LIFT.half;
  const roof = upper + LIFT.roof;
  add(parts, "pane", box(-hx + 0.1, hx - 0.1, -sink, roof - 0.4, -hz + 0.1, hz - 0.1));
  for (const [x, z] of [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]]) add(parts, "concrete", box(x - 0.12, x + 0.12, -sink, roof, z - 0.12, z + 0.12));
  for (let y = 3; y < roof - 1; y += 3) add(parts, "concrete", box(-hx, hx, y - 0.08, y + 0.08, -hz, hz));
  add(parts, "concrete", box(-hx - 0.1, hx + 0.1, roof - 0.5, roof, -hz - 0.1, hz + 0.1));
  // steel footbridge with railings, carried on one leg where it meets the hillside
  add(parts, "iron", box(hx, bridge, upper - 0.5, upper, -BRIDGE_HALF, BRIDGE_HALF));
  for (const z of [-BRIDGE_HALF + 0.05, BRIDGE_HALF - 0.05]) {
    add(parts, "iron", box(hx, bridge, upper + 1.05, upper + 1.12, z - 0.04, z + 0.04));
    for (let u = hx + 0.8; u < bridge; u += 1.2) add(parts, "iron", box(u - 0.03, u + 0.03, upper, upper + 1.05, z - 0.03, z + 0.03));
  }
  add(parts, "iron", box(bridge - 0.7, bridge - 0.3, -sink, upper - 0.5, -0.2, 0.2));
  return merge(parts);
}
