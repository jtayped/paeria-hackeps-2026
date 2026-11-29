import * as THREE from "three";
import { hash } from "../geometry";
import { add, box, merge, type Built, type Parts } from "./shapes";

/**
 * The café tents in front of the church and the dressing on the walls round the square, read off the 2016,
 * 2020 and 2025 photos: white pagoda tents over dark tables, wrought-iron balconies on the old houses between
 * the Consell Comarcal and the church, and the corner block by the lift with glass floors over its shopfronts.
 */

/** Spacing of the tents along the row and half a tent's width. */
export const TENT = { step: 3.6, half: 1.5 };
export const TENT_TOP = 3.9;
/** How far a dressing reaches out from its wall. */
export const DRESS_DEPTH = 0.8;

export function buildTents(count: number, sink: number): Built {
  const parts: Parts = {};
  const h = TENT.half;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * TENT.step;
    for (const [dx, dz] of [[-h, -h], [h, -h], [h, h], [-h, h]]) add(parts, "white", box(x + dx - 0.05, x + dx + 0.05, -sink, 2.3, dz - 0.05, dz + 0.05));
    for (const s of [-1, 1]) {
      add(parts, "white", box(x - h, x + h, 2.0, 2.3, s * h - 0.03, s * h + 0.03));
      add(parts, "white", box(x + s * h - 0.03, x + s * h + 0.03, 2.0, 2.3, -h, h));
    }
    // a pagoda roof: a shallow skirt under a tall peak
    add(parts, "white", new THREE.ConeGeometry(h * Math.SQRT2, 0.5, 4).rotateY(Math.PI / 4).translate(x, 2.55, 0));
    add(parts, "white", new THREE.ConeGeometry(h * 0.75, 1.15, 4).rotateY(Math.PI / 4).translate(x, 3.3, 0));
    add(parts, "dark", new THREE.CylinderGeometry(0.45, 0.45, 0.05, 16).translate(x, 0.75, 0));
    add(parts, "dark", box(x - 0.04, x + 0.04, -sink, 0.75, -0.04, 0.04));
    for (const [cx, cz] of [[-0.8, 0], [0.8, 0], [0, -0.8], [0, 0.8]]) {
      add(parts, "dark", box(x + cx - 0.2, x + cx + 0.2, 0.42, 0.47, cz - 0.2, cz + 0.2));
      add(parts, "dark", box(x + cx - 0.03, x + cx + 0.03, -sink, 0.42, cz - 0.03, cz + 0.03));
    }
  }
  return merge(parts);
}

/** Along x from the wall's start, z out from the wall, y up from the building's base. */
export function buildDressing(name: string, length: number, style: "balconies" | "glazed", storeys: { count: number; height: number } | undefined, sink: number): Built {
  const parts: Parts = {};
  const { count, height: fh } = storeys ?? { count: 5, height: 3.2 };
  if (style === "balconies") balconies(parts, name, length, count, fh);
  else glazed(parts, length, count, fh, sink);
  // a plinth along the foot of the wall, so the dressing meets the ground on a slope
  add(parts, "trim", box(0, length, -sink, 0.3, 0, 0.15));
  return merge(parts);
}

/** A wrought-iron balcony per window bay on every floor over the shops; some floors run one balcony along the whole front. */
function balconies(parts: Parts, name: string, length: number, count: number, fh: number) {
  const bays = Math.max(1, Math.round(length / 3.4));
  const w = length / bays;
  for (let f = 1; f < count; f++) {
    const continuous = hash(`${name}:${f}`) < 0.3;
    const spans: [number, number][] = continuous ? [[0.4, length - 0.4]] : Array.from({ length: bays }, (_, b) => [b * w + 0.6, (b + 1) * w - 0.6]);
    const y = f * fh + 0.1;
    for (const [u0, u1] of spans) {
      add(parts, "white", box(u0, u1, y - 0.14, y, 0, 0.75));
      add(parts, "iron", box(u0, u1, y + 0.92, y + 0.98, 0.68, 0.75));
      for (const u of [u0, u1]) add(parts, "iron", box(u - 0.03, u + 0.03, y, y + 0.92, 0, 0.75));
      for (let u = u0 + 0.15; u < u1 - 0.05; u += 0.22) add(parts, "iron", box(u - 0.015, u + 0.015, y, y + 0.92, 0.7, 0.73));
    }
  }
}

/** Dark shopfronts with black fascias and awnings, and floors of glass between stone floor bands and mullions above. */
function glazed(parts: Parts, length: number, count: number, fh: number, sink: number) {
  const shops = Math.max(1, Math.round(length / 6));
  const w = length / shops;
  for (let i = 0; i < shops; i++) {
    const [u0, u1] = [i * w + 0.3, (i + 1) * w - 0.3];
    add(parts, "glass", box(u0, u1, -sink, fh - 0.9, 0, 0.06));
    add(parts, "dark", box(u0, u1, fh - 0.85, fh - 0.15, 0, 0.25));
    add(parts, "dark", box(u0 + 0.2, u1 - 0.2, -0.02, 0.02, 0, 1.4).rotateX(Math.atan2(0.45, 1.3)).translate(0, fh - 0.9, 0.25));
  }
  for (let i = 0; i <= shops; i++) add(parts, "trim", box(i * w - 0.3, i * w + 0.3, -sink, fh, 0, 0.12));
  for (let f = 1; f < count; f++) {
    const y = f * fh;
    add(parts, "trim", box(0, length, y - 0.1, y + 0.45, 0, 0.16));
    add(parts, "glass", box(0.2, length - 0.2, y + 0.45, y + fh - 0.1, 0, 0.07));
    for (let u = 0; u <= length + 0.01; u += length / Math.round(length / 1.8)) add(parts, "trim", box(u - 0.08, u + 0.08, y, y + fh, 0, 0.13));
  }
}
