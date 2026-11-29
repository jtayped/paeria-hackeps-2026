import * as THREE from "three";
import { lancet, portal, rose, type Side } from "./facade";
import { add, box, faceted, profile, type Parts } from "./shapes";

/** Height of the nave and transept walls, and the centre of the crossing under the lantern, in the Seu Vella's frame. */
const WALL = 24;
const CROSSING = { u: 65.5, v: -7 };

/** A gable roof (and the stone gable under each end) over a span running along v from v0 to v1, its ridge over u = mid. */
function roofAlongV(parts: Parts, mid: number, half: number, v0: number, v1: number, eave: number, rise: number) {
  const slope = [[-mid - half - 0.6, eave - 0.3], [-mid + half + 0.6, eave - 0.3], [-mid, eave + rise]] as [number, number][];
  add(parts, "roof", profile(slope, v0 - 0.4, v1 + 0.4).rotateY(-Math.PI / 2));
  const gable = [[-mid - half, eave], [-mid + half, eave], [-mid, eave + rise - 0.4]] as [number, number][];
  for (const [a, b] of [[v0, v0 + 0.5], [v1 - 0.5, v1]]) add(parts, "stone", profile(gable, a, b).rotateY(-Math.PI / 2));
}

/** The same along u, from u0 to u1, ridge over v = mid. */
function roofAlongU(parts: Parts, mid: number, half: number, u0: number, u1: number, eave: number, rise: number) {
  add(parts, "roof", profile([[mid - half - 0.6, eave - 0.3], [mid + half + 0.6, eave - 0.3], [mid, eave + rise]], u0 - 0.4, u1 + 0.4));
  add(parts, "stone", profile([[mid - half, eave], [mid + half, eave], [mid, eave + rise - 0.4]], u0, u0 + 0.5));
}

/** A half-round apse opening toward -u at (u, v), faceted, under a half-cone roof. */
function apse(parts: Parts, u: number, v: number, r: number, h: number) {
  const n = Math.max(5, Math.round(r * 1.2));
  add(parts, "stone", faceted(new THREE.CylinderGeometry(r, r, h + 1, n, 1, false, 0, Math.PI).translate(u, (h - 1) / 2, v)));
  add(parts, "roof", faceted(new THREE.ConeGeometry(r + 0.4, r * 0.45, n, 1, false, 0, Math.PI).translate(u, h + r * 0.22, v)));
  add(parts, "trim", faceted(new THREE.CylinderGeometry(r + 0.15, r + 0.15, 0.5, n, 1, false, 0, Math.PI).translate(u, h - 0.25, v)));
}

/**
 * The Romanesque-Gothic church east of the cloister: a high nave over lower aisles, a transept with a
 * rose window and a portal at each end, the octagonal lantern over the crossing with its stair turret,
 * and a presbytery ending in the main apse with two smaller apses on each side.
 */
export function church(parts: Parts) {
  // aisles, nave and clerestory
  add(parts, "stone", box(30, 57, -1, 14, -24, 14));
  add(parts, "roof", box(29.7, 57, 14, 14.5, -24.3, 14.3));
  add(parts, "stone", box(30, 57, 13.9, WALL, -13, 3));
  roofAlongU(parts, -5, 8, 30, 57, WALL, 4.3);
  rose(parts, "-u", 30, -5, 19, 2.2);
  for (const [side, plane] of [["+v", 3], ["-v", -13]] as [Side, number][]) for (const u of [34, 40.5, 47, 53.5]) lancet(parts, side, plane, u, 1.5, 16, 20.5);
  for (const u of [33.5, 38.5, 48.5, 53.5]) lancet(parts, "+v", 14, u, 1.7, 5, 9.8);
  for (const u of [36, 51]) add(parts, "shade", box(u - 0.6, u + 0.6, -1, 13, 14, 15.1));
  portal(parts, "+v", 14, 43.5, 2.6, 4);

  // transept, with its ends toward the city and toward the river
  add(parts, "stone", box(57, 74, -1, WALL, -36, 22));
  roofAlongV(parts, CROSSING.u, 8.5, -36, 22, WALL, 4.3);
  rose(parts, "+v", 22, CROSSING.u, 15.5, 2.6);
  portal(parts, "+v", 22, CROSSING.u, 3, 5);
  rose(parts, "-v", -36, CROSSING.u, 15.5, 2.6);
  for (const [side, plane] of [["+u", 74], ["-u", 57]] as [Side, number][]) for (const v of [-30, 16]) lancet(parts, side, plane, v, 1.6, 14, 19.5);

  // lantern over the crossing
  const r = 7.5;
  const oct = (rr: number, y0: number, y1: number) => faceted(new THREE.CylinderGeometry(rr, rr, y1 - y0, 8).rotateY(Math.PI / 8).translate(CROSSING.u, (y0 + y1) / 2, CROSSING.v));
  add(parts, "stone", oct(r, WALL, 35));
  add(parts, "trim", oct(r + 0.5, 35, 35.8));
  add(parts, "roof", faceted(new THREE.ConeGeometry(r + 0.2, 3.4, 8).rotateY(Math.PI / 8).translate(CROSSING.u, 37.5, CROSSING.v)));
  const apo = r * Math.cos(Math.PI / 8);
  const faces: [Side, number, number][] = [["+v", CROSSING.v + apo, CROSSING.u], ["-v", CROSSING.v - apo, CROSSING.u], ["+u", CROSSING.u + apo, CROSSING.v], ["-u", CROSSING.u - apo, CROSSING.v]];
  for (const [side, plane, at] of faces) for (const d of [-1.3, 1.3]) lancet(parts, side, plane, at + d, 1.1, 28, 32.5);
  const [tu, tv] = [CROSSING.u + 5.6, CROSSING.v + 5.6];
  add(parts, "stone", faceted(new THREE.CylinderGeometry(1.5, 1.5, 15, 8).translate(tu, 31.5, tv)));
  add(parts, "stone", faceted(new THREE.SphereGeometry(1.6, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(tu, 39, tv)));

  // presbytery and apses
  add(parts, "stone", box(74, 83, -1, 21, -15, 1));
  roofAlongU(parts, -7, 8, 74, 83, 21, 3.6);
  apse(parts, 83, -7, 8, 19);
  for (const [v, rr, h, u0] of [[4, 4.2, 14, 78], [-18, 4.2, 14, 78], [13, 3.4, 11, 75.5], [-27, 3.4, 11, 75.5]]) {
    add(parts, "stone", box(73.5, u0, -1, h, v - rr, v + rr));
    add(parts, "roof", box(73.5, u0, h, h + 0.4, v - rr - 0.2, v + rr + 0.2));
    apse(parts, u0, v, rr, h);
  }
}
