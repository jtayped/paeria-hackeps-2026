import * as THREE from "three";
import type { Vec2 } from "@/game/geometry-types";
import { hash } from "../geometry";
import type { Role } from "./materials";
import { add, box, merge, type Built, type Parts } from "./shapes";

/**
 * A bar terrace in the same make as the café terrace prop (`Terrace.tsx`): white round tables on a dark
 * stand, orange chairs, a parasol over each table. A bar's terrace adds corten planters at its ends and a
 * string of bulbs on four posts, which carries the light at night.
 */

/** Spacing of the tables along x and z. */
const TABLE = { du: 2.1, dv: 2.2 };
const POST = 2.9;
const PARASOLS: Role[] = ["white", "door", "white", "green", "yellow", "blue"];

/** Half extents along x and z of a terrace of `cols` by `rows` tables, planters and posts included. */
export const terraceHalf = (cols: number, rows: number): Vec2 => [(cols * TABLE.du) / 2 + 0.6, (rows * TABLE.dv) / 2 + 0.4];

export const TERRACE_TOP = POST;

export function buildTerrace(name: string, cols: number, rows: number, sink: number): Built {
  const parts: Parts = {};
  const parasol = PARASOLS[Math.floor(hash(name) * PARASOLS.length)];
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const [x, z] = [(i - (cols - 1) / 2) * TABLE.du, (j - (rows - 1) / 2) * TABLE.dv];
      add(parts, "white", new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16).translate(x, 0.75, z));
      add(parts, "dark", new THREE.CylinderGeometry(0.04, 0.04, 0.75 + sink, 6).translate(x, (0.75 - sink) / 2, z));
      for (const s of [-1, 1]) {
        add(parts, "orange", box(x + s * 0.55, x + s * 0.95, 0.42, 0.48, z - 0.2, z + 0.2));
        add(parts, "orange", box(x + s * 0.93, x + s * 0.98, 0.48, 0.9, z - 0.2, z + 0.2));
        add(parts, "dark", box(x + s * 0.73, x + s * 0.77, 0, 0.42, z - 0.02, z + 0.02));
      }
      add(parts, "dark", new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6).translate(x, 1.5, z));
      add(parts, parasol, new THREE.ConeGeometry(1.0, 0.38, 8).translate(x, 2.38, z));
    }
  const [hx, hz] = terraceHalf(cols, rows);
  for (const s of [-1, 1]) {
    add(parts, "corten", box(s * hx - 0.25, s * hx + 0.25, 0, 0.55, -hz + 0.2, hz - 0.2));
    add(parts, "garden", box(s * hx - 0.2, s * hx + 0.2, 0.55, 0.85, -hz + 0.25, hz - 0.25));
  }
  // bulbs strung between posts at the corners, sagging a little between them
  const corners: Vec2[] = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
  for (const [x, z] of corners) add(parts, "iron", new THREE.CylinderGeometry(0.04, 0.04, POST, 6).translate(x, POST / 2, z));
  for (const z of [-hz, hz]) {
    const n = Math.round((2 * hx) / 0.7);
    for (let k = 1; k < n; k++) {
      const t = k / n;
      add(parts, "globe", new THREE.SphereGeometry(0.07, 8, 6).translate(-hx + 2 * hx * t, POST - 0.15 - 0.35 * Math.sin(Math.PI * t), z));
    }
  }
  return merge(parts);
}
