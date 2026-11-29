import * as THREE from "three";
import type { SceneGeometry, Vec2 } from "@/game/geometry-types";
import { terrainAt, terrainPath } from "@/game/terrain";
import { drape, terrainNormal } from "./geometry";
import { outlinePoints } from "./island-lobe";
import { PALETTE } from "./palette";

const SEGMENTS = 256;
/** Plinth depth below the lowest ground on the island. */
const DEPTH = 5;
/** The plinth narrows by this much from top to bottom. */
const TAPER = 1.5;

/** Lowest ground inside the island's outline (`reach` at each angle), which the plinth's flat bottom sits `DEPTH` below. */
export function islandBase(geom: SceneGeometry, reach: (a: number) => number = () => geom.radiusM): number {
  const t = geom.terrain;
  let low = 0;
  if (t)
    for (let j = 0; j < t.rows; j++)
      for (let i = 0; i < t.cols; i++) {
        const [x, z] = [t.x0 + i * t.cellM, t.z0 + j * t.cellM];
        const h = t.heights[j * t.cols + i];
        // reach is slow with lobes, so it is only asked for cells that would lower the bottom
        if (h < low && Math.hypot(x, z) <= reach(Math.atan2(z, x)) + t.cellM) low = h;
      }
  return low - DEPTH;
}

const GROUND = new THREE.Color(PALETTE.ground);
const SLOPE = new THREE.Color(PALETTE.slope);

/** How much ground at height `h` with an upward normal `ny` is bare dry earth: the steep hillsides above the town are, the rest is not. */
export const bareShare = (h: number, ny: number) => (1 - THREE.MathUtils.smoothstep(ny, 0.8, 0.95)) * THREE.MathUtils.smoothstep(h, 12, 22);

const groundColour = (h: number, ny: number, out: THREE.Color) => out.copy(GROUND).lerp(SLOPE, bareShare(h, ny));

/**
 * The island the place stands on, cut out of the hillside like a diorama: the ground surface (group 0) and the plinth
 * (group 1), whose side runs from the ground at the outline down to a flat bottom under the lowest point. `reach` gives
 * the outline: the island's radius, or farther where a lobe grows it. The ground carries vertex colours.
 */
export function buildIsland(geom: SceneGeometry, reach: (a: number) => number = () => geom.radiusM): THREE.BufferGeometry {
  const t = geom.terrain;
  const base = islandBase(geom, reach);
  const rim = outlinePoints(reach, SEGMENTS);
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const g = new THREE.BufferGeometry();

  for (let k = 0; k < SEGMENTS; k++)
    for (const [a, b, d] of drape(t, [[0, 0], rim[(k + 1) % SEGMENTS], rim[k]]))
      for (const [x, z] of [a, b, d]) {
        const y = terrainAt(t, x, z);
        const n = terrainNormal(t, x, z);
        pos.push(x, y, z);
        nor.push(...n);
        groundColour(y, n[1], c);
        col.push(c.r, c.g, c.b);
      }
  g.addGroup(0, pos.length / 3, 0);

  const start = pos.length / 3;
  const sink = ([x, z]: Vec2): number[] => {
    const r = Math.hypot(x, z);
    return [(x * (r - TAPER)) / r, base, (z * (r - TAPER)) / r];
  };
  for (let k = 0; k < SEGMENTS; k++) {
    const [a, b] = [rim[k], rim[(k + 1) % SEGMENTS]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [nx, nz] = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
    const path = terrainPath(t, a, b);
    for (let i = 1; i < path.length; i++) {
      const [p, q] = [path[i - 1], path[i]];
      const quad = [[p[0], terrainAt(t, ...p), p[1]], sink(q), sink(p), [p[0], terrainAt(t, ...p), p[1]], [q[0], terrainAt(t, ...q), q[1]], sink(q)];
      for (const v of quad) {
        pos.push(...v);
        nor.push(nx, 0, nz);
      }
    }
    pos.push(0, base, 0, ...sink(a), ...sink(b));
    nor.push(0, -1, 0, 0, -1, 0, 0, -1, 0);
  }
  for (let i = start; i < pos.length / 3; i++) col.push(1, 1, 1);
  g.addGroup(start, pos.length / 3 - start, 1);

  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}
