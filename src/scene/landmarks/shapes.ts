import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Vec2 } from "@/game/geometry-types";
import type { Role } from "./materials";

/** Geometry pieces collected per material role, merged into one geometry per role at the end. */
export type Parts = Partial<Record<Role, THREE.BufferGeometry[]>>;
export type Built = Partial<Record<Role, THREE.BufferGeometry>>;

/** Keeps only position and normal, non-indexed, so pieces from different generators merge. */
function flat(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  if (!n.attributes.normal) n.computeVertexNormals();
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", n.attributes.position);
  out.setAttribute("normal", n.attributes.normal);
  return out;
}

export const add = (parts: Parts, role: Role, g: THREE.BufferGeometry) => (parts[role] ??= []).push(flat(g));

export function merge(parts: Parts): Built {
  const out: Built = {};
  for (const [role, list] of Object.entries(parts) as [Role, THREE.BufferGeometry[]][]) out[role] = mergeGeometries(list)!;
  return out;
}

export function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

/** Extrudes a (z, y) outline along x, from x0 to x1. */
export function profile(pts: [number, number][] | THREE.Vector2[], x0: number, x1: number, holes: THREE.Vector2[][] = []): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map((p) => (Array.isArray(p) ? new THREE.Vector2(p[0], p[1]) : p)));
  for (const h of holes) s.holes.push(new THREE.Path(h));
  return new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false, curveSegments: 24 }).rotateY(-Math.PI / 2).translate(x1, 0, 0);
}

/** Equilateral pointed arch outline (z, y) of width `w`, from `y0` up, springing at `spring`, centred on `cz`. */
export function arch(w: number, y0: number, spring: number, cz = 0, seg = 10): THREE.Vector2[] {
  const out = [new THREE.Vector2(cz - w / 2, y0), new THREE.Vector2(cz + w / 2, y0)];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * (Math.PI / 3);
    out.push(new THREE.Vector2(cz - w / 2 + w * Math.cos(a), spring + w * Math.sin(a)));
  }
  for (let i = seg - 1; i >= 0; i--) {
    const a = (i / seg) * (Math.PI / 3);
    out.push(new THREE.Vector2(cz + w / 2 - w * Math.cos(a), spring + w * Math.sin(a)));
  }
  return out;
}

/** Round-headed arch outline (z, y). */
export function roundArch(w: number, y0: number, spring: number, cz = 0, seg = 12): THREE.Vector2[] {
  const out = [new THREE.Vector2(cz - w / 2, y0), new THREE.Vector2(cz + w / 2, y0)];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI;
    out.push(new THREE.Vector2(cz + (Math.cos(a) * w) / 2, spring + (Math.sin(a) * w) / 2));
  }
  return out;
}

export const circle = (r: number, cz: number, cy: number, seg = 32) =>
  Array.from({ length: seg }, (_, i) => new THREE.Vector2(cz + Math.cos((i / seg) * Math.PI * 2) * r, cy + Math.sin((i / seg) * Math.PI * 2) * r));

/** Extrudes an (x, z) outline straight up, from y0 to y1. */
export function prism(pts: [number, number][], y0: number, y1: number, holes: [number, number][][] = []): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  return new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0);
}

/** Drops shared normals, so a low-poly solid (an octagonal tower, a faceted cap) shades with crisp faces. */
export function faceted(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.toNonIndexed();
  n.deleteAttribute("normal");
  return n;
}

/** A round bar of radius `r` from a to b, each an [x, y, z] point. */
export function rod(a: [number, number, number], b: [number, number, number], r: number, seg = 6): THREE.BufferGeometry {
  const [va, vb] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const dir = vb.clone().sub(va);
  const g = new THREE.CylinderGeometry(r, r, dir.length(), seg).translate(0, dir.length() / 2, 0);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())).translate(va.x, va.y, va.z);
}

/** A thin slab standing on the segment a-b, `out` metres off it to the side away from (cx, cz). */
export function along(a: Vec2, b: Vec2, y0: number, y1: number, t: number, out: number, c: Vec2): THREE.BufferGeometry {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dz);
  let [nx, nz] = [-dz / len, dx / len];
  const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (nx * (mx - c[0]) + nz * (mz - c[1]) < 0) [nx, nz] = [-nx, -nz];
  return new THREE.BoxGeometry(len, y1 - y0, t).rotateY(-Math.atan2(dz, dx)).translate(mx + nx * out, (y0 + y1) / 2, mz + nz * out);
}
