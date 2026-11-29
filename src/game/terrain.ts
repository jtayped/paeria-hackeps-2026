import type { TerrainGeom, Vec2 } from "./geometry-types";

/**
 * Ground height at a point, 0 where the scene has no terrain. Each grid cell is split into two
 * triangles along its north-west to south-east diagonal and the height is linear inside each, so a
 * mesh cut along the same triangles lies exactly on it and ground layers stacked a few centimetres
 * apart never cross on a slope (bilinear would bulge up to a third of a metre off such a mesh on the hill).
 * Points outside the grid take the height of the nearest edge.
 */
export function terrainAt(t: TerrainGeom | undefined, x: number, z: number): number {
  if (!t) return 0;
  const gx = Math.min(Math.max((x - t.x0) / t.cellM, 0), t.cols - 1);
  const gz = Math.min(Math.max((z - t.z0) / t.cellM, 0), t.rows - 1);
  const i = Math.min(Math.floor(gx), t.cols - 2);
  const j = Math.min(Math.floor(gz), t.rows - 2);
  const u = gx - i;
  const v = gz - j;
  const h = (a: number, b: number) => t.heights[(j + b) * t.cols + i + a];
  return u >= v ? h(0, 0) + u * (h(1, 0) - h(0, 0)) + v * (h(1, 1) - h(1, 0)) : h(0, 0) + v * (h(0, 1) - h(0, 0)) + u * (h(1, 1) - h(0, 1));
}

/** The segment from `a` to `b`, split wherever it crosses a terrain triangle edge, so the height is linear between consecutive points. */
export function terrainPath(t: TerrainGeom | undefined, a: Vec2, b: Vec2): Vec2[] {
  if (!t) return [a, b];
  const ts = [0, 1];
  const cross = (p: number, q: number) => {
    // grid lines where the linear function p + s * (q - p), s in (0, 1), passes a whole number
    for (let k = Math.ceil(Math.min(p, q)); k <= Math.floor(Math.max(p, q)); k++) if (q !== p) ts.push((k - p) / (q - p));
  };
  const [ua, va, ub, vb] = [(a[0] - t.x0) / t.cellM, (a[1] - t.z0) / t.cellM, (b[0] - t.x0) / t.cellM, (b[1] - t.z0) / t.cellM];
  cross(ua, ub);
  cross(va, vb);
  cross(ua - va, ub - vb);
  return [...new Set(ts.filter((s) => s >= 0 && s <= 1))].sort((p, q) => p - q).map((s) => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]);
}
