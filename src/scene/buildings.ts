import * as THREE from "three";
import type { BuildingGeom, SceneGeometry, TerrainGeom, Vec2 } from "@/game/geometry-types";
import { terrainAt, terrainPath } from "@/game/terrain";
import { groundUnder, hash, signedArea } from "./geometry";
import { PALETTE } from "./palette";

function edgeTaper(d: number, radius: number): number {
  const t = THREE.MathUtils.smoothstep(d, radius * 0.55, radius);
  return 1 - t * 0.7;
}

/** Metres the walls reach below the building's base, so no wall shows a gap where the ground dips between samples. */
export const WALL_SINK = 0.5;
/** Longest wall piece that gets its own ground-floor level on a slope. */
const WALL_PIECE = 6;

/** Floors drawn on a building's walls. */
export const floorCount = (b: BuildingGeom) => Math.max(1, Math.round(b.floors ?? b.heightM / 3.2));

/**
 * Footprint centroid, drawn height and base of a building. The base is the lowest ground along its
 * outline and the roof sits `h` above it; buildings near the island edge are drawn lower.
 */
export function buildingBox(b: BuildingGeom, radius: number, terrain: TerrainGeom | undefined) {
  const cx = b.outer.reduce((s, p) => s + p[0], 0) / b.outer.length;
  const cz = b.outer.reduce((s, p) => s + p[1], 0) / b.outer.length;
  return { cx, cz, h: Math.max(3, b.heightM * edgeTaper(Math.hypot(cx, cz), radius)), base: groundUnder(terrain, b.outer) };
}

/** Whole floors between the base and the lowest ground along a wall piece, in metres, so its shopfronts open onto the street. */
function streetShift(t: TerrainGeom | undefined, a: Vec2, b: Vec2, base: number, fh: number): number {
  if (!t) return 0;
  const low = Math.min(...terrainPath(t, a, b).map((p) => terrainAt(t, p[0], p[1])));
  return Math.round((low - base) / fh) * fh;
}

/**
 * All buildings merged into one geometry. Walls carry `uv` = (metres along the facade,
 * metres above the base) and `aFloor` = (floor height, per-building seed, 1 walls / 0.5 tiled roof / 0 flat roof,
 * metres from the base to the floor that meets the street) so the material can draw window rows without
 * extra geometry, and `aCentroid` = (x, z, height, base) so it can lower a whole building at once when it hides the citizens.
 */
export function buildBuildings(geom: SceneGeometry): THREE.BufferGeometry {
  const R = geom.radiusM;
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const floor: number[] = [];
  const centroid: number[] = [];
  const c = new THREE.Color();
  const roofC = new THREE.Color();

  for (const b of geom.buildings) {
    const far = Math.max(...b.outer.map(([x, z]) => Math.hypot(x, z)));
    if (far > R - 1 || b.outer.length < 3) continue;
    const { cx, cz, h, base } = buildingBox(b, R, geom.terrain);
    const floors = floorCount(b);
    const fh = h / floors;
    const seed = hash(b.id);
    c.set(PALETTE.walls[Math.floor(seed * PALETTE.walls.length)]);
    c.offsetHSL((hash(b.id + "h") - 0.5) * 0.02, 0, (hash(b.id + "l") - 0.5) * 0.03);
    const rr = hash(b.id + "r");
    const tiles = rr < (floors <= 6 ? 0.6 : 0.25);
    const roofs = tiles ? PALETTE.roof : PALETTE.roofFlat;
    roofC.set(roofs[Math.floor(hash(b.id + "rc") * roofs.length)]).offsetHSL(0, 0, (hash(b.id + "rl") - 0.5) * 0.06);

    const rings: [Vec2[], boolean][] = [[b.outer, false], ...b.holes.map((r): [Vec2[], boolean] => [r, true])];
    for (const [ring, isHole] of rings) {
      const s = signedArea(ring) > 0 ? 1 : -1;
      const outward = isHole ? -s : s;
      let u = 0;
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const bb = ring[(i + 1) % ring.length];
        const dx = bb[0] - a[0];
        const dz = bb[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        const nx = (outward * dz) / len;
        const nz = (-outward * dx) / len;
        // face normal of (v0, v1, v2) is (-dz, 0, dx); flip the winding when that points inward
        const order = -dz * nx + dx * nz > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
        const pieces = Math.ceil(len / WALL_PIECE);
        for (let k = 0; k < pieces; k++) {
          const p0: Vec2 = [a[0] + (dx * k) / pieces, a[1] + (dz * k) / pieces];
          const p1: Vec2 = [a[0] + (dx * (k + 1)) / pieces, a[1] + (dz * (k + 1)) / pieces];
          const [u0, u1] = [u + (len * k) / pieces, u + (len * (k + 1)) / pieces];
          const shift = streetShift(geom.terrain, p0, p1, base, fh);
          const v = [
            [p0[0], -WALL_SINK, p0[1], u0],
            [p1[0], -WALL_SINK, p1[1], u1],
            [p1[0], h, p1[1], u1],
            [p0[0], h, p0[1], u0],
          ];
          for (const o of order) {
            pos.push(v[o][0], base + v[o][1], v[o][2]);
            nor.push(nx, 0, nz);
            uv.push(v[o][3], v[o][1]);
            col.push(c.r, c.g, c.b);
            floor.push(fh, seed, 1, shift);
            centroid.push(cx, cz, h, base);
          }
        }
        u += len;
      }
    }

    const tris = THREE.ShapeUtils.triangulateShape(
      b.outer.map(([x, z]) => new THREE.Vector2(x, z)),
      b.holes.map((r) => r.map(([x, z]) => new THREE.Vector2(x, z))),
    );
    const all = [...b.outer, ...b.holes.flat()];
    for (const t of tris) {
      const [p0, p1, p2] = t.map((i) => all[i]);
      const up = (p1[1] - p0[1]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[1] - p0[1]);
      for (const p of up >= 0 ? [p0, p1, p2] : [p0, p2, p1]) {
        pos.push(p[0], base + h, p[1]);
        nor.push(0, 1, 0);
        uv.push(p[0], p[1]);
        col.push(roofC.r, roofC.g, roofC.b);
        floor.push(fh, seed, tiles ? 0.5 : 0, 0);
        centroid.push(cx, cz, h, base);
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("aFloor", new THREE.Float32BufferAttribute(floor, 4));
  g.setAttribute("aCentroid", new THREE.Float32BufferAttribute(centroid, 4));
  g.computeBoundingSphere();
  return g;
}
