import * as THREE from "three";
import type { Vec2 } from "@/game/geometry-types";
import type { Role } from "./materials";
import { add, box, merge, prism, type Built, type Parts } from "./shapes";

/**
 * The pieces of Plaça de Ricard Vinyes itself (Miralles Tagliabue EMBT, 2010), as read off the orthophoto
 * and the architects' photos: a glass bar pavilion under a planted roof of leaf-shaped beds, the S-shaped
 * grass ramp in its corten wall, and the stone stele on the roundabout.
 */

export const PAVILION_TOP = 3.4;
/** The S mound: radius of each half of its centre line, width of the ramp, and its height at the high end. */
const S = { r: 3, band: 2.4, low: 0.4, high: 2.6 };
export const MOUND_TOP = S.high + 1;

export function buildPavilion(outline: Vec2[], sink: number): Built {
  const parts: Parts = {};
  add(parts, "shaft", prism(outline, -sink, 0.3));
  add(parts, "lit", prism(outline, 0.3, 2.7));
  add(parts, "trim", prism(outline, 2.7, 3.2));
  add(parts, "garden", prism(outline, 3.2, 3.3));
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    // mullions round the glass, and the white rim of the planted roof
    for (let t = 0; t < len; t += 1.6) {
      const [x, z] = [a[0] + ((b[0] - a[0]) * t) / len, a[1] + ((b[1] - a[1]) * t) / len];
      add(parts, "dark", new THREE.BoxGeometry(0.1, 2.4, 0.1).translate(x, 1.5, z));
    }
    add(parts, "white", new THREE.BoxGeometry(len, 0.25, 0.3).rotateY(yaw).translate((a[0] + b[0]) / 2, 3.4, (a[1] + b[1]) / 2));
  });
  leafRibs(parts, outline);
  return merge(parts);
}

/** White ribs over the roof beds in a fan of chevrons, clipped to the outline's bounding box. */
function leafRibs(parts: Parts, outline: Vec2[]) {
  const xs = outline.map((p) => p[0]);
  const zs = outline.map((p) => p[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const inside = (x: number, z: number) => {
    let c = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const [a, b] = [outline[i], outline[j]];
      if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  };
  for (let x = x0 + 2; x < x1 - 1; x += 3)
    for (let z = z0 + 2; z < z1 - 1; z += 3.2) {
      if (!inside(x, z) || !inside(x + 1.2, z + 1.2) || !inside(x - 1.2, z + 1.2)) continue;
      for (const s of [-1, 1]) add(parts, "white", new THREE.BoxGeometry(1.9, 0.18, 0.18).rotateY(s * 0.8).translate(x + s * 0.65, 3.36, z + 0.65));
    }
}

/**
 * The S: two half-rings of ramp along x, each `S.r` round its centre, rising from the west end to the east
 * end inside a corten wall; the top is striped grass and concrete, with a steel rail along the outer edge.
 */
export function buildSpiralMound(sink: number): Built {
  const parts: Parts = {};
  const n = 36;
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n;
    // first half-ring round (-r, 0) from its west end over the north side, second round (r, 0) over the south side
    const [cx, a, side] = t < 0.5 ? [-S.r, Math.PI - t * 2 * Math.PI, -1] : [S.r, Math.PI - (t - 0.5) * 2 * Math.PI, 1];
    const [x, z] = [cx + Math.cos(a) * S.r, side * Math.sin(a) * S.r];
    const h = S.low + (S.high - S.low) * t;
    const step = (Math.PI * S.r) / (n / 2) + 0.12;
    // local z points out from the half-ring's centre, so +z is the S's outer edge
    const yaw = Math.atan2(Math.cos(a), side * Math.sin(a));
    const piece = (role: Role, w0: number, w1: number, y0: number, y1: number) =>
      add(parts, role, box(-step / 2, step / 2, y0, y1, w0, w1).rotateY(yaw).translate(x, 0, z));
    piece("corten", -S.band / 2 - 0.15, S.band / 2 + 0.15, -sink, h);
    piece("garden", -S.band / 2, -S.band / 6, h, h + 0.06);
    piece("trim", -S.band / 6, S.band / 6, h, h + 0.05);
    piece("garden", S.band / 6, S.band / 2, h, h + 0.06);
    if (k % 3 === 0) piece("white", S.band / 2 + 0.05, S.band / 2 + 0.1, h, h + 1);
    piece("white", S.band / 2 + 0.03, S.band / 2 + 0.12, h + 0.95, h + 1);
  }
  return merge(parts);
}

/** Half extents of the S mound's footprint along x and z. */
export const MOUND_HALF: Vec2 = [2 * S.r + S.band / 2 + 0.2, S.r + S.band / 2 + 0.2];

/** The stele: a square shaft of pale stone blocks, each turned and shifted a little off the one below. */
export function buildStele(height: number, sink: number): Built {
  const parts: Parts = {};
  add(parts, "concrete", box(-1.1, 1.1, -sink, 0.5, -1.1, 1.1));
  let y = 0.5;
  for (let k = 0; y < height; k++) {
    const h = Math.min(1.1 + (k % 3) * 0.35, height - y);
    const w = 0.75 - k * 0.012;
    const g = new THREE.BoxGeometry(w * 2, h, w * 2).rotateY(Math.sin(k * 1.7) * 0.18).translate(Math.sin(k * 2.3) * 0.12, y + h / 2, Math.cos(k * 1.9) * 0.12);
    add(parts, k % 2 ? "shaft" : "concrete", g);
    y += h;
  }
  return merge(parts);
}
