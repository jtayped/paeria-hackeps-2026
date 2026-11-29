import * as THREE from "three";
import type { Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { FLOOR_LIFT, sheet, type LotLayout, type LotShape } from "./boters-lot";
import { inFrame } from "./layout";
import type { Role } from "./materials";
import { add, box, faceted, rod, type Parts } from "./shapes";

type Laid = LotShape & { laid: LotLayout };

/**
 * Lays pieces on a vacant lot in its frame: u along the street front, v towards the street, from the lot's `at`.
 * Geometry comes out in world heights relative to `at`, the way the lot itself is built.
 */
export class LotFrame {
  readonly parts: Parts = {};
  constructor(readonly lot: Laid) {}

  world(u: number, v: number): Vec2 {
    return inFrame(this.lot.at, this.lot.street, u, v);
  }

  /** The paving's height at (u, v). */
  floor(u: number, v: number): number {
    return terrainAt(this.lot.laid.terrain, ...this.world(u, v)) + FLOOR_LIFT;
  }

  /** A point at height `h` over the paving, as [x, y, z] relative to `at`. */
  at3(u: number, v: number, h: number): [number, number, number] {
    const [x, z] = this.world(u, v);
    return [x - this.lot.at[0], this.floor(u, v) + h, z - this.lot.at[1]];
  }

  /** Adds `g`, built round its own origin with x along u, z along v and y = 0 on the paving, at (u, v) turned `turn` more about y. */
  put(role: Role, g: THREE.BufferGeometry, u: number, v: number, turn = 0) {
    const [x, y, z] = this.at3(u, v, 0);
    add(this.parts, role, g.rotateY(this.lot.street + turn).translate(x, y, z));
  }

  /** A sheet over the frame rectangle from (u0, v0) to (u1, v1), or over the whole lot, `lift` over the paving. */
  cover(role: Role, lift: number, rect?: [number, number, number, number]) {
    const poly = rect ? ([[rect[0], rect[1]], [rect[2], rect[1]], [rect[2], rect[3]], [rect[0], rect[3]]] as Vec2[]).map(([u, v]) => this.world(u, v)) : this.lot.outline;
    add(this.parts, role, sheet(this.lot.laid.terrain, poly, this.lot.at, FLOOR_LIFT + lift));
  }

  /** The v of the street front at u, read off the outline's front points. */
  frontV(u: number): number {
    const [c, s] = [Math.cos(this.lot.street), Math.sin(this.lot.street)];
    const pts = this.lot.outline.slice(0, this.lot.front).map(([x, z]): Vec2 => {
      const [dx, dz] = [x - this.lot.at[0], z - this.lot.at[1]];
      return [dx * c - dz * s, dx * s + dz * c];
    });
    pts.sort((p, q) => p[0] - q[0]);
    for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) return pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * (u - pts[i - 1][0])) / (pts[i][0] - pts[i - 1][0]);
    return pts[pts.length - 1][1];
  }

  /**
   * A fence `inset` metres in from the street front from u0 to u1, with openings over the `gaps` (u ranges):
   * posts every 2 m, a rail at the top and the foot, and uprights `bar` metres apart between them.
   */
  fence(role: Role, u0: number, u1: number, height: number, inset: number, gaps: Vec2[] = [], bar = 0.2) {
    const open = (u: number) => gaps.some(([a, b]) => u > a && u < b);
    const n = Math.ceil((u1 - u0) / 2);
    const us = Array.from({ length: n + 1 }, (_, i) => u0 + ((u1 - u0) * i) / n);
    for (const [a, b] of gaps) us.push(a, b);
    us.sort((p, q) => p - q);
    const v = (u: number) => this.frontV(u) - inset;
    for (const u of us) add(this.parts, role, rod(this.at3(u, v(u), -0.15), this.at3(u, v(u), height), 0.05));
    for (let i = 1; i < us.length; i++) {
      const [a, b] = [us[i - 1], us[i]];
      if (open((a + b) / 2)) continue;
      for (const h of [0.12, height - 0.05]) add(this.parts, role, rod(this.at3(a, v(a), h), this.at3(b, v(b), h), 0.025, 4));
      for (let u = a + bar; u < b - bar / 2; u += bar) add(this.parts, role, rod(this.at3(u, v(u), 0.12), this.at3(u, v(u), height - 0.05), 0.015, 3));
    }
  }

  /** A run of fence from (ua, va) to (ub, vb) inside the lot, as `fence` draws it. */
  rail(role: Role, a: Vec2, b: Vec2, height: number, bar = 0.2) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const p = (s: number): Vec2 => [a[0] + ((b[0] - a[0]) * s) / len, a[1] + ((b[1] - a[1]) * s) / len];
    for (const s of [0, len]) add(this.parts, role, rod(this.at3(...p(s), -0.15), this.at3(...p(s), height), 0.05));
    for (const h of [0.12, height - 0.05]) add(this.parts, role, rod(this.at3(...a, h), this.at3(...b, h), 0.025, 4));
    for (let s = bar; s < len - bar / 2; s += bar) add(this.parts, role, rod(this.at3(...p(s), 0.12), this.at3(...p(s), height - 0.05), 0.015, 3));
  }

  /** A park bench with a backrest, its seat facing local +z. */
  bench(u: number, v: number, turn = 0) {
    this.put("wood", box(-0.9, 0.9, 0.42, 0.48, -0.22, 0.22), u, v, turn);
    this.put("wood", box(-0.9, 0.9, 0.58, 0.9, -0.26, -0.21), u, v, turn);
    for (const x of [-0.75, 0.75]) this.put("iron", box(x - 0.04, x + 0.04, -0.15, 0.9, -0.24, 0.2), u, v, turn);
  }

  /** A small fruit tree: a trunk, a faceted crown, and fruit in `fruit` showing on it. */
  tree(u: number, v: number, fruit: Role, size = 1) {
    this.put("wood", new THREE.CylinderGeometry(0.08 * size, 0.12 * size, 1.7 * size, 6).translate(0, 0.7 * size, 0), u, v);
    this.put("garden", faceted(new THREE.IcosahedronGeometry(1.1 * size, 1).scale(1, 0.85, 1).translate(0, 2.2 * size, 0)), u, v);
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4;
      this.put(fruit, new THREE.SphereGeometry(0.09 * size, 6, 4).translate(Math.cos(a) * 0.95 * size, (1.95 + (i % 3) * 0.3) * size, Math.sin(a) * 0.95 * size), u, v);
    }
  }

  /** A litter bin on a post, with a dog-bag dispenser on the post when `bags`. */
  bin(u: number, v: number, bags = false) {
    this.put("iron", box(-0.04, 0.04, -0.15, 1.1, -0.04, 0.04), u, v);
    this.put("dark", new THREE.CylinderGeometry(0.22, 0.2, 0.55, 10).translate(0, 0.62, 0.24), u, v);
    if (bags) this.put("green", box(-0.12, 0.12, 0.95, 1.3, 0.04, 0.14), u, v);
  }
}
