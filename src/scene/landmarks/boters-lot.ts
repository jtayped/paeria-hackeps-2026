import * as THREE from "three";
import type { SceneGeometry, TerrainGeom, Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { buildingBox } from "../buildings";
import { drape, groundUnder, inPolygon } from "../geometry";
import { add, along, merge, rod, type Built, type Parts } from "./shapes";

/**
 * One side of a vacant lot, from `a` to `b` in world metres: the bare side or back of building `on` that the
 * demolition left exposed (plain render, or the white sheet cladding put over it), a block wall in front of an
 * unbuilt neighbour, or the brick wall with a mesh fence on top round the neighbouring garden.
 */
export interface LotWall {
  a: Vec2;
  b: Vec2;
  look: "render" | "cladding" | "block" | "garden";
  on?: string;
}

/** The lot's ground and walls in world heights. */
export interface LotLayout {
  terrain: TerrainGeom | undefined;
  /** Each wall's top. */
  tops: number[];
  /** Lowest ground round the outline, a little below it, where the walls start. */
  low: number;
  /** Top of the footprint that keeps citizens out and blocks the camera's view. */
  top: number;
}

/**
 * A vacant lot: `outline` in world metres, starting with the `front` points along the street. Builds on it are laid
 * in a frame at `at`, u along the street towards (cos street, -sin street) and v towards the street.
 */
export interface LotShape {
  at: Vec2;
  street: number;
  outline: Vec2[];
  front: number;
  walls: LotWall[];
  laid?: LotLayout;
}

/** How high the garden wall's brick base, a block wall, and the footprint over the highest ground stand. */
const BRICK = 1.4;
const MESH = 3.2;
const BLOCK = 2.6;
const LOT_TOP = 2.5;
/** The paving sits this far over the ground, above the street ribbons. */
export const FLOOR_LIFT = 0.1;

export function layLot(lot: LotShape, geom: SceneGeometry): LotLayout {
  const t = geom.terrain;
  const tops = lot.walls.map((w) => {
    if (!w.on) return Math.max(terrainAt(t, ...w.a), terrainAt(t, ...w.b)) + (w.look === "garden" ? MESH : BLOCK);
    const b = geom.buildings.find((g) => g.id === w.on);
    if (!b) throw new Error(`lot wall: building ${w.on} is not in the scene`);
    const { base, h } = buildingBox(b, geom.radiusM, t);
    // just under the roof, so the roof still closes over the strip of wall between the lot's edge and the building's
    return base + h - 0.3;
  });
  const walls = lot.walls.map((w) => groundUnder(t, [w.a, w.b]));
  return { terrain: t, tops, low: Math.min(groundUnder(t, lot.outline), ...walls) - 0.3, top: Math.max(...lot.outline.map((p) => terrainAt(t, ...p))) + LOT_TOP };
}

/** A sheet over the world polygon `poly`, `lift` over the ground, relative to `at`. */
export function sheet(t: TerrainGeom | undefined, poly: Vec2[], at: Vec2, lift: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const tris = THREE.ShapeUtils.triangulateShape(
    poly.map(([x, z]) => new THREE.Vector2(x, z)),
    [],
  );
  for (const [i, j, k] of tris)
    for (const [a, b, d] of drape(t, [poly[i], poly[j], poly[k]])) {
      // keep every triangle facing up
      const up = (b[1] - a[1]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[1] - a[1]);
      for (const [x, z] of up >= 0 ? [a, b, d] : [a, d, b]) pos.push(x - at[0], terrainAt(t, x, z) + lift, z - at[1]);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** The lot as it stands empty: its concrete paving and the walls round it, in world heights relative to `at`. */
export function buildLot(lot: LotShape): Built {
  const laid = lot.laid;
  if (!laid) throw new Error("lot: not laid out");
  const t = laid.terrain;
  const parts: Parts = {};
  const rel = ([x, z]: Vec2): Vec2 => [x - lot.at[0], z - lot.at[1]];
  add(parts, "concrete", sheet(t, lot.outline, lot.at, FLOOR_LIFT));
  lot.walls.forEach((w, i) => {
    const [a, b] = [rel(w.a), rel(w.b)];
    const top = laid.tops[i];
    const mid = rel(inside(lot.outline, w.a, w.b));
    if (w.look === "block") return add(parts, "shaft", along(a, b, laid.low, top, 0.3, 0.15, mid));
    if (w.look === "garden") return gardenWall(parts, a, b, laid.low, top - MESH + BRICK, top, mid);
    // the wall's face sits on the lot's edge and its body runs back into the building, so no gap opens behind it
    add(parts, w.look === "render" ? "slate" : "white", along(a, b, laid.low, top, 1.6, 0.75, mid));
    if (w.look === "cladding") ribs(parts, a, b, laid.low + 1, top, mid);
  });
  return merge(parts);
}

/** A point just inside the outline off the middle of its edge a-b, so a wall on that edge can stand outside it. */
function inside(outline: Vec2[], a: Vec2, b: Vec2): Vec2 {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [nx, nz] = [(a[1] - b[1]) / len, (b[0] - a[0]) / len];
  const p: Vec2 = [(a[0] + b[0]) / 2 + nx * 0.3, (a[1] + b[1]) / 2 + nz * 0.3];
  return inPolygon(p[0], p[1], outline, []) ? p : [(a[0] + b[0]) / 2 - nx * 0.3, (a[1] + b[1]) / 2 - nz * 0.3];
}

/** Brick base with a mesh fence on posts above it. */
function gardenWall(parts: Parts, a: Vec2, b: Vec2, low: number, brick: number, top: number, mid: Vec2) {
  add(parts, "brick", along(a, b, low, brick, 0.3, 0.15, mid));
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(len / 2.5));
  const at = (s: number, y: number): [number, number, number] => [a[0] + ((b[0] - a[0]) * s) / n, y, a[1] + ((b[1] - a[1]) * s) / n];
  for (let s = 0; s <= n; s++) add(parts, "iron", rod(at(s, brick), at(s, top), 0.04));
  for (const y of [brick + 0.1, (brick + top) / 2, top]) add(parts, "iron", rod(at(0, y), at(n, y), 0.025));
  // the mesh itself, as close-set wires
  for (let s = 0; s < n * 8; s++) add(parts, "iron", rod(at(s / 8, brick), at(s / 8, top), 0.008, 3));
}

/** Vertical ribs of the sheet cladding, standing proud of the wall's face. */
function ribs(parts: Parts, a: Vec2, b: Vec2, y0: number, y1: number, mid: Vec2) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let s = 0.4; s < len; s += 0.9) {
    const p: Vec2 = [a[0] + ((b[0] - a[0]) * s) / len, a[1] + ((b[1] - a[1]) * s) / len];
    const q: Vec2 = [a[0] + ((b[0] - a[0]) * (s + 0.12)) / len, a[1] + ((b[1] - a[1]) * (s + 0.12)) / len];
    add(parts, "trim", along(p, q, y0, y1, 0.1, -0.08, mid));
  }
}
