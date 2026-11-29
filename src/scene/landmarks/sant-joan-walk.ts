import * as THREE from "three";
import type { Vec2 } from "@/game/geometry-types";
import type { Role } from "./materials";
import { add, box, merge, prism, rod, roundArch, type Built, type Parts } from "./shapes";

/**
 * The east walkway, the ring of piers by the arcaded corner and the escalator up the alley. The walkway and the
 * escalator are drawn unturned round `at`, so their points stay in world metres; each run is built along x and
 * then turned onto its line. Read off the 2011, 2016 and 2025 photos of the square and the orthophoto.
 */

/** Half the walkway's width, stair blocks included. */
export const WALK = { half: 2.6 };
const DECK_HALF = 2;
const STAIR_HALF = 2.4;
/** Half the escalator's width and the flat landing at each end. */
export const ESCALATOR = { half: 1, landing: 1.5 };
export const ROTUNDA_TOP = 2.5;

/** Turns geometry built along x from 0 onto the line from a to b. */
const onto = (g: THREE.BufferGeometry, a: Vec2, b: Vec2) => g.rotateY(Math.atan2(-(b[1] - a[1]), b[0] - a[0])).translate(a[0], 0, a[1]);
const len = (a: Vec2, b: Vec2) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** Extrudes an (x, y) outline across z, from z0 to z1. */
function side(pts: Vec2[] | THREE.Vector2[], z0: number, z1: number): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map((p) => (Array.isArray(p) ? new THREE.Vector2(p[0], p[1]) : p)));
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0);
}

/** A solid stone stair block from the ground at `foot` up to `h` at `top`, with a dark round arch through it. */
function stairs(parts: Parts, foot: Vec2, top: Vec2, h: number, sink: number) {
  const L = len(foot, top);
  const n = Math.ceil(h / 0.17);
  for (let k = 0; k < n; k++) add(parts, "stone", onto(box((k * L) / n, L, -sink, ((k + 1) * h) / n, -STAIR_HALF, STAIR_HALF), foot, top));
  const archAt = L * 0.62;
  for (const z of [STAIR_HALF, -STAIR_HALF - 0.06]) add(parts, "dark", onto(side(roundArch(1.6, 0, 1.1, archAt), z, z + 0.06), foot, top));
}

/** `path` is foot of the north stair, the deck's two ends and the foot of the south stair, round the walkway's `at`. */
export function buildWalkway(path: Vec2[], h: number, sink: number): Built {
  const parts: Parts = {};
  const [p0, p1, p2, p3] = path;
  stairs(parts, p0, p1, h, sink);
  stairs(parts, p3, p2, h, sink);
  const L = len(p1, p2);
  const deck: [Role, THREE.BufferGeometry][] = [["iron", box(0, L, h - 0.6, h - 0.05, -DECK_HALF, DECK_HALF)], ["paving", box(0, L, h - 0.05, h, -DECK_HALF + 0.05, DECK_HALF - 0.05)]];
  // steel X-lattice parapets with a red top rail
  const panels = Math.round(L / 1.6);
  for (const z of [-DECK_HALF + 0.05, DECK_HALF - 0.05]) {
    deck.push(["door", box(0, L, h + 1.05, h + 1.17, z - 0.06, z + 0.06)], ["iron", box(0, L, h, h + 0.08, z - 0.04, z + 0.04)]);
    for (let i = 0; i < panels; i++) {
      const [u0, u1] = [(i * L) / panels, ((i + 1) * L) / panels];
      deck.push(["iron", box(u0 - 0.04, u0 + 0.04, h, h + 1.05, z - 0.04, z + 0.04)]);
      deck.push(["iron", rod([u0, h + 0.05, z], [u1, h + 1.02, z], 0.03, 4)], ["iron", rod([u1, h + 0.05, z], [u0, h + 1.02, z], 0.03, 4)]);
    }
  }
  // white round columns, the car park's stair door and its rust-brown booths underneath; +z faces the square
  for (let i = 1; i < 5; i++) for (const z of [-DECK_HALF + 0.35, DECK_HALF - 0.35]) deck.push(["white", new THREE.CylinderGeometry(0.25, 0.25, h - 0.6 + sink, 12).translate((i * L) / 5, (h - 0.6 - sink) / 2, z)]);
  deck.push(["dark", box(L * 0.12, L * 0.32, -sink, h - 0.6, -DECK_HALF + 0.3, DECK_HALF - 0.9)]);
  deck.push(["corten", box(L * 0.52, L * 0.74, -sink, 2.6, -DECK_HALF + 0.3, DECK_HALF - 1.1)]);
  for (const [role, g] of deck) add(parts, role, onto(g, p1, p2));
  return merge(parts);
}

/** Square stone piers on a ring, joined by a top parapet and a lower band, round a glazed light well. */
export function buildRotunda(r: number, piers: number, sink: number): Built {
  const parts: Parts = {};
  const disc = (rr: number): Vec2[] => Array.from({ length: 48 }, (_, i) => [Math.cos((i / 48) * Math.PI * 2) * rr, Math.sin((i / 48) * Math.PI * 2) * rr]);
  const ring = (r0: number, r1: number, y0: number, y1: number) => prism(disc(r1), y0, y1, [disc(r0)]);
  add(parts, "concrete", ring(r - 0.5, r + 0.6, -sink, 0.15));
  for (let i = 0; i < piers; i++) {
    const a = (i / piers) * Math.PI * 2;
    add(parts, "stone", box(-0.3, 0.3, -sink, ROTUNDA_TOP, -0.3, 0.3).rotateY(-a).translate(Math.cos(a) * r, 0, Math.sin(a) * r));
  }
  add(parts, "stone", ring(r - 0.35, r + 0.35, ROTUNDA_TOP - 0.4, ROTUNDA_TOP));
  add(parts, "stone", ring(r - 0.25, r + 0.2, 1.25, 1.75));
  add(parts, "glass", ring(r - 0.4, r - 0.3, -sink, 1.25));
  add(parts, "pane", new THREE.CylinderGeometry(r - 0.4, r - 0.4, 0.1, 48).translate(0, 0.05, 0));
  return merge(parts);
}

/** An escalator climbing `rise` from the origin to `to`; the top is the frame's y = 0, its truss reaches `sink` below it. */
export function buildEscalator(to: Vec2, rise: number, sink: number): Built {
  const parts: Parts = {};
  const L = len([0, 0], to);
  const { half, landing } = ESCALATOR;
  const y0 = -rise;
  const bed = (x: number) => y0 + (Math.min(L, Math.max(0, x)) / L) * rise;
  const run: [Role, THREE.BufferGeometry][] = [["slate", side([[-landing, -sink], [L + landing, -sink], [L + landing, 0.1], [L, 0.1], [0, y0 + 0.1], [-landing, y0 + 0.1]], -half, half)]];
  const n = Math.round(L / 0.45);
  for (let k = 0; k < n; k++) run.push(["concrete", box((k * L) / n, ((k + 1) * L) / n, bed((k * L) / n), bed(((k + 1) * L) / n) + 0.14, -0.55, 0.55)]);
  // balustrades of glass on dark skirts, with black handrails
  const rail = (dy: number): Vec2[] => [[-landing + 0.4, y0 + dy], [0, y0 + dy], [L, dy], [L + landing - 0.4, dy]];
  for (const z of [-0.75, 0.75]) {
    run.push(["pane", side([...rail(0.1), ...rail(1).reverse()], z - 0.04, z + 0.04)]);
    const r = rail(1.05);
    for (let i = 1; i < r.length; i++) run.push(["iron", rod([r[i - 1][0], r[i - 1][1], z], [r[i][0], r[i][1], z], 0.05)]);
  }
  for (const [role, g] of run) add(parts, role, onto(g, [0, 0], to));
  return merge(parts);
}
