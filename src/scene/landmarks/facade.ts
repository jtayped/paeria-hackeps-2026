import * as THREE from "three";
import type { Role } from "./materials";
import { add, arch, circle, type Parts } from "./shapes";

/** A wall that faces along one axis of the landmark's frame: +u is its x axis, +v its z axis. */
export type Side = "+u" | "-u" | "+v" | "-v";

const TURN: Record<Side, number> = { "+v": 0, "-v": Math.PI, "+u": Math.PI / 2, "-u": -Math.PI / 2 };

/** Where frame position `w` (u on a ±v wall, v on a ±u wall) lands on an outline once it is turned onto that wall. */
export const across = (side: Side, w: number) => (side === "+v" || side === "-u" ? w : -w);

/**
 * Extrudes an (across, y) outline onto the wall facing `side` whose face lies at `plane` (the wall's v
 * for a ±v wall, its u for a ±u wall), from `z0` to `z1` metres out from the face.
 */
export function onWall(parts: Parts, role: Role, side: Side, plane: number, outline: THREE.Vector2[], z0: number, z1: number, holes: THREE.Vector2[][] = []) {
  const s = new THREE.Shape(outline);
  for (const h of holes) s.holes.push(new THREE.Path(h));
  const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, z0).rotateY(TURN[side]);
  add(parts, role, side[1] === "v" ? g.translate(0, 0, plane) : g.translate(plane, 0, 0));
}

/** A rectangle (across, y). */
export const rect = (a0: number, a1: number, y0: number, y1: number) => [new THREE.Vector2(a0, y0), new THREE.Vector2(a1, y0), new THREE.Vector2(a1, y1), new THREE.Vector2(a0, y1)];

/**
 * A pointed Gothic window centred on frame position `at` of a wall: the opening (glass, or dark for an
 * open arcade), a moulded frame, mullions splitting it into `lights` lights and a rose in its head.
 */
export function tracery(parts: Parts, side: Side, plane: number, at: number, w: number, y0: number, spring: number, lights = 3, fill: Role = "glass") {
  const c = across(side, at);
  onWall(parts, fill, side, plane, arch(w, y0, spring, c, 8), 0, 0.06);
  onWall(parts, "trim", side, plane, arch(w + 0.6, y0, spring, c, 8), 0, 0.22, [arch(w, y0 + 0.01, spring, c, 8)]);
  for (let k = 1; k < lights; k++) {
    const a = c - w / 2 + (k * w) / lights;
    onWall(parts, "trim", side, plane, rect(a - 0.09, a + 0.09, y0, spring + 0.1), 0, 0.16);
  }
  const r = w * 0.24;
  const cy = spring + w * 0.38;
  onWall(parts, "trim", side, plane, circle(r, c, cy, 16), 0, 0.18, [circle(r * 0.72, c, cy, 16)]);
}

/** A plain lancet: a narrow pointed window with a thin frame. */
export function lancet(parts: Parts, side: Side, plane: number, at: number, w: number, y0: number, spring: number) {
  const c = across(side, at);
  onWall(parts, "glass", side, plane, arch(w, y0, spring, c, 6), 0, 0.06);
  onWall(parts, "trim", side, plane, arch(w + 0.4, y0, spring, c, 6), 0, 0.14, [arch(w, y0 + 0.01, spring, c, 6)]);
}

/** A rose window with a deep moulded ring and spokes. */
export function rose(parts: Parts, side: Side, plane: number, at: number, cy: number, r: number) {
  const c = across(side, at);
  onWall(parts, "glass", side, plane, circle(r, c, cy, 32), 0, 0.06);
  for (const [k, d] of [[1.45, 0.45], [1.25, 0.3], [1.1, 0.18]]) onWall(parts, "trim", side, plane, circle(r * k, c, cy, 32), 0, d, [circle(r * (k - 0.15), c, cy, 32)]);
  onWall(parts, "trim", side, plane, circle(r * 0.28, c, cy, 16), 0, 0.14);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const spoke = rect(-0.07, 0.07, 0, r).map((p) => p.rotateAround(new THREE.Vector2(0, 0), a).add(new THREE.Vector2(c, cy)));
    onWall(parts, "trim", side, plane, spoke, 0, 0.12);
  }
}

/** A round-arched portal with stepped archivolts and a dark door. */
export function portal(parts: Parts, side: Side, plane: number, at: number, w: number, h: number) {
  const c = across(side, at);
  const round = (width: number) => [new THREE.Vector2(c - width / 2, 0), new THREE.Vector2(c + width / 2, 0), ...Array.from({ length: 13 }, (_, i) => new THREE.Vector2(c + (Math.cos((i / 12) * Math.PI) * width) / 2, h + (Math.sin((i / 12) * Math.PI) * width) / 2))];
  onWall(parts, "door", side, plane, round(w), 0, 0.08);
  for (let k = 1; k <= 3; k++) onWall(parts, "trim", side, plane, round(w + k * 0.9), 0, 0.15 + k * 0.18, [round(w + (k - 1) * 0.9 + 0.02)]);
}
