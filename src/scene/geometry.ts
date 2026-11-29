import type { BuildingGeom, SceneGeometry, TerrainGeom, Vec2, WayGeom } from "@/game/geometry-types";
import { terrainAt, terrainPath } from "@/game/terrain";

const cache = new Map<string, Promise<SceneGeometry>>();

export function loadScene(placeId: string): Promise<SceneGeometry> {
  let p = cache.get(placeId);
  if (!p) {
    p = fetch(`/scenes/${placeId}.json`).then((r) => {
      if (!r.ok) throw new Error(`scene ${placeId}: ${r.status}`);
      return r.json() as Promise<SceneGeometry>;
    });
    // a failed load stays cached: dropping it makes React's retry after the error fetch again, in an endless loop
    cache.set(placeId, p);
  }
  return p;
}

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

export function rng(seed: number) {
  let a = Math.floor(seed * 4294967296) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function signedArea(r: Vec2[]): number {
  let s = 0;
  for (let i = 0; i < r.length; i++) {
    const [x1, z1] = r[i];
    const [x2, z2] = r[(i + 1) % r.length];
    s += x1 * z2 - x2 * z1;
  }
  return s / 2;
}

function inRing(x: number, z: number, r: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i];
    const [xj, zj] = r[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function inPolygon(x: number, z: number, outer: Vec2[], holes: Vec2[][]): boolean {
  return inRing(x, z, outer) && !holes.some((h) => inRing(x, z, h));
}

export function segDist(x: number, z: number, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l = dx * dx + dz * dz;
  const t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0;
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
}

function ringDist(x: number, z: number, r: Vec2[]): number {
  let d = Infinity;
  for (let i = 0; i < r.length; i++) d = Math.min(d, segDist(x, z, r[i], r[(i + 1) % r.length]));
  return d;
}

/** Unit normal of the ground at a point, from the slope over a few metres so it shades smoothly across terrain triangles. */
export function terrainNormal(t: TerrainGeom | undefined, x: number, z: number): [number, number, number] {
  if (!t) return [0, 1, 0];
  const e = t.cellM / 2;
  const gx = (terrainAt(t, x + e, z) - terrainAt(t, x - e, z)) / (2 * e);
  const gz = (terrainAt(t, x, z + e) - terrainAt(t, x, z - e)) / (2 * e);
  const l = Math.hypot(gx, 1, gz);
  return [-gx / l, 1 / l, -gz / l];
}

/** Rise per metre of the ground at a point. */
export function terrainSlope(t: TerrainGeom | undefined, x: number, z: number): number {
  const [nx, ny, nz] = terrainNormal(t, x, z);
  return Math.hypot(nx, nz) / ny;
}

/** Lowest ground along a footprint's outline, where its walls start so no side floats. */
export function groundUnder(t: TerrainGeom | undefined, ring: Vec2[]): number {
  if (!t) return 0;
  let low = Infinity;
  for (let i = 0; i < ring.length; i++) for (const p of terrainPath(t, ring[i], ring[(i + 1) % ring.length])) low = Math.min(low, terrainAt(t, p[0], p[1]));
  return low;
}

/** Keeps the part of a convex polygon where a * u + b * v + c >= 0. */
function clip(poly: Vec2[], a: number, b: number, c: number): Vec2[] {
  const out: Vec2[] = [];
  for (let k = 0; k < poly.length; k++) {
    const p = poly[k];
    const q = poly[(k + 1) % poly.length];
    const dp = a * p[0] + b * p[1] + c;
    const dq = a * q[0] + b * q[1] + c;
    if (dp >= 0) out.push(p);
    if (dp >= 0 !== dq >= 0) out.push([p[0] + ((q[0] - p[0]) * dp) / (dp - dq), p[1] + ((q[1] - p[1]) * dp) / (dp - dq)]);
  }
  return out;
}

/**
 * A flat triangle cut along the terrain triangles it overlaps (see `terrainAt`), so each piece lies
 * exactly on the ground once its corners take the terrain height. Parts outside the terrain grid are
 * dropped; without terrain the triangle comes back whole.
 */
export function drape(t: TerrainGeom | undefined, tri: Vec2[]): Vec2[][] {
  if (!t) return [tri];
  const g = tri.map(([x, z]): Vec2 => [(x - t.x0) / t.cellM, (z - t.z0) / t.cellM]);
  const span = (k: 0 | 1, n: number) => [Math.max(0, Math.floor(Math.min(...g.map((p) => p[k])))), Math.min(n - 2, Math.floor(Math.max(...g.map((p) => p[k]))))];
  const [i0, i1] = span(0, t.cols);
  const [j0, j1] = span(1, t.rows);
  const out: Vec2[][] = [];
  for (let i = i0; i <= i1; i++)
    for (let j = j0; j <= j1; j++)
      for (const upper of [true, false]) {
        // the cell's two triangles: u - i >= v - j (north-east of the diagonal) and the rest
        const poly = upper ? clip(clip(clip(g, -1, 0, i + 1), 0, 1, -j), 1, -1, j - i) : clip(clip(clip(g, 1, 0, -i), 0, -1, j + 1), -1, 1, i - j);
        const w = poly.map(([u, v]): Vec2 => [t.x0 + u * t.cellM, t.z0 + v * t.cellM]);
        for (let k = 1; k < w.length - 1; k++) out.push([w[0], w[k], w[k + 1]]);
      }
  return out;
}

/** Spatial lookup of building footprints standing on the terrain, for keeping props and people out of walls. */
export class Footprints {
  private cells = new Map<string, BuildingGeom[]>();
  private size = 20;
  private bases = new Map<BuildingGeom, number>();
  /** Each building's bounding box, so most point tests skip the polygon walk. */
  private boxes = new Map<BuildingGeom, [number, number, number, number]>();
  constructor(
    buildings: BuildingGeom[],
    readonly terrain?: TerrainGeom,
  ) {
    for (const b of buildings) {
      let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [x, z] of b.outer) [x0, z0, x1, z1] = [Math.min(x0, x), Math.min(z0, z), Math.max(x1, x), Math.max(z1, z)];
      this.boxes.set(b, [x0, z0, x1, z1]);
      for (let cx = Math.floor(x0 / this.size); cx <= Math.floor(x1 / this.size); cx++)
        for (let cz = Math.floor(z0 / this.size); cz <= Math.floor(z1 / this.size); cz++) {
          const k = `${cx},${cz}`;
          const list = this.cells.get(k) ?? [];
          list.push(b);
          this.cells.set(k, list);
        }
    }
  }
  /** True when the point is outside every building by at least `margin` metres. */
  free(x: number, z: number, margin = 0): boolean {
    const seen = new Set<BuildingGeom>();
    const r = Math.ceil(margin / this.size);
    const cx = Math.floor(x / this.size);
    const cz = Math.floor(z / this.size);
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++)
        for (const b of this.cells.get(`${cx + i},${cz + j}`) ?? []) {
          if (seen.has(b)) continue;
          seen.add(b);
          if (!this.near(b, x, z, margin)) continue;
          if (inPolygon(x, z, b.outer, b.holes)) return false;
          if (margin > 0 && ringDist(x, z, b.outer) < margin) return false;
        }
    return true;
  }
  /** The building covering the point, if any. */
  at(x: number, z: number): BuildingGeom | undefined {
    return this.cells.get(`${Math.floor(x / this.size)},${Math.floor(z / this.size)}`)?.find((b) => this.near(b, x, z, 0) && inPolygon(x, z, b.outer, b.holes));
  }
  private near(b: BuildingGeom, x: number, z: number, margin: number): boolean {
    const [x0, z0, x1, z1] = this.boxes.get(b)!;
    return x >= x0 - margin && x <= x1 + margin && z >= z0 - margin && z <= z1 + margin;
  }
  /** Height of the building covering the point, or 0. */
  heightAt(x: number, z: number): number {
    return this.at(x, z)?.heightM ?? 0;
  }
  /** Ground height the building's walls start from. */
  base(b: BuildingGeom): number {
    let h = this.bases.get(b);
    if (h === undefined) this.bases.set(b, (h = groundUnder(this.terrain, b.outer)));
    return h;
  }
}

export function nearWay(x: number, z: number, ways: WayGeom[], kinds: Set<string>, pad = 0): boolean {
  return ways.some((w) => kinds.has(w.kind) && w.points.some((p, i) => i > 0 && segDist(x, z, w.points[i - 1], p) < w.widthM / 2 + pad));
}
