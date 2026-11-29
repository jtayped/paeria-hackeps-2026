import * as THREE from "three";
import type { Vec2 } from "@/game/geometry-types";
import type { Role } from "./materials";
import { add, box, merge, rod, type Built, type Parts } from "./shapes";

/** The wheel's radius to the buckets' tips, and its hub's height over the lawn. */
const WHEEL = { r: 0.85, hub: 1.2, buckets: 20 };

/** Footprint (frame metres) that keeps citizens and passers-by off the sculpture and its plaque. */
export const PELTON_OUTLINE: Vec2[] = [[-1.4, -1.6], [1.2, -1.6], [1.2, 1.2], [-1.4, 1.2]];
export const PELTON_TOP = WHEEL.hub + WHEEL.r;

/**
 * The Pelton turbine wheel on the lawn by the EPS entrance: a grey cast-steel wheel about 1.7 m across,
 * a hub with bolt holes and a ring of double-cup buckets, held upright and leaning on one slanted dark
 * post stuck into the grass, with a small white stone plaque block beside it. The wheel's axle runs
 * along x; it leans back towards -x. Post and plaque reach `sink` below the grass.
 */
export function buildPelton(sink: number): Built {
  const parts: Parts = {};
  const wheel: Parts = {};
  add(wheel, "slate", new THREE.CylinderGeometry(0.6, 0.6, 0.08, 28).rotateZ(Math.PI / 2));
  add(wheel, "slate", new THREE.CylinderGeometry(0.24, 0.24, 0.2, 20).rotateZ(Math.PI / 2));
  add(wheel, "dark", new THREE.CylinderGeometry(0.12, 0.12, 0.22, 16).rotateZ(Math.PI / 2));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    add(wheel, "dark", new THREE.CylinderGeometry(0.03, 0.03, 0.12, 6).rotateZ(Math.PI / 2).translate(0, Math.cos(a) * 0.36, Math.sin(a) * 0.36));
  }
  for (let k = 0; k < WHEEL.buckets; k++) {
    const a = (k / WHEEL.buckets) * Math.PI * 2;
    // two cups side by side across the rim, turned along it so the wheel reads as toothed
    for (const x of [-0.07, 0.07])
      add(wheel, "slate", new THREE.SphereGeometry(1, 10, 6).scale(0.08, 0.18, 0.11).rotateX(-a + 0.5).translate(x, Math.cos(a) * 0.7, Math.sin(a) * 0.7));
  }
  const tilt = new THREE.Matrix4().makeRotationZ(0.35).premultiply(new THREE.Matrix4().makeRotationY(0.4)).setPosition(0, WHEEL.hub, 0);
  for (const [role, list] of Object.entries(wheel) as [Role, THREE.BufferGeometry[]][]) for (const g of list) add(parts, role, g.applyMatrix4(tilt));
  add(parts, "iron", rod([0.75, 0.06 - sink, -0.2], [0, WHEEL.hub, 0], 0.06, 8));
  add(parts, "white", box(-1.2, -0.6, -sink, 0.22, 0.4, 0.8));
  return merge(parts);
}
