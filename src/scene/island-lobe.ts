import type { AreaGeom, TerrainGeom, Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { inPolygon, segDist } from "./geometry";

/** Ground the island grows past its rim on one side. */
export interface Lobe {
  /** The outline's distance from the centre at each angle; at most the island's radius where the lobe doesn't reach. */
  reach: (angle: number) => number;
  /** Measured ground past the baked terrain grid, on the same cells, for a lobe that reaches beyond it. */
  terrain?: TerrainGeom;
  /** Ground areas the lobe carries, drawn with the city's own; the island's outline cuts them. */
  areas?: AreaGeom[];
  /** Trees standing on the lobe. */
  trees?: Vec2[];
  /** A flat top the ground must stay under, like a walled esplanade: inside `outline` and within a cell of it, the ground is lowered to `y`. */
  level?: { outline: Vec2[]; y: number };
}

const angleGap = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** Points every `step` metres along a closed or open polyline. */
export function dense(line: Vec2[], step: number, closed: boolean): Vec2[] {
  const n = closed ? line.length : line.length - 1;
  const out = Array.from({ length: n }).flatMap((_, i): Vec2[] => {
    const [p, q] = [line[i], line[(i + 1) % line.length]];
    const k = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
    return Array.from({ length: k }, (_, j) => [p[0] + ((q[0] - p[0]) * j) / k, p[1] + ((q[1] - p[1]) * j) / k]);
  });
  return closed ? out : [...out, line[line.length - 1]];
}

/**
 * A lobe outline round `line`: `margin` past each of its points, widening smoothly back into the island's rim
 * over `spread` radians either way, so the outline never kinks where it leaves the circle.
 */
export function reachAround(line: Vec2[], radius: number, margin: number, spread: number): Lobe["reach"] {
  const bumps = dense(line, 5, false).map(([x, z]) => [Math.atan2(z, x), Math.hypot(x, z) + margin - radius]);
  return (a) =>
    radius +
    Math.max(
      0,
      ...bumps.map(([b, h]) => {
        const d = Math.abs(angleGap(a, b));
        return d < spread ? h * Math.cos(((d / spread) * Math.PI) / 2) ** 2 : 0;
      }),
    );
}

/** The island's outline at each angle: its own radius, or the lobe that reaches farthest there. */
export const islandReach =
  (radius: number, lobes: Lobe[]) =>
  (a: number): number =>
    Math.max(radius, ...lobes.map((l) => l.reach(a)));

/** The outline as points, one per step of `n` round the centre, counter-clockwise seen from above (x east, z south). */
export const outlinePoints = (reach: (a: number) => number, n: number): Vec2[] =>
  Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    return [Math.cos(a) * reach(a), Math.sin(a) * reach(a)];
  });

/**
 * The baked terrain grown by the lobes' measured ground: one grid on the same cells covering all of them, with the
 * baked heights wherever the baked grid has them, lowered under any lobe's `level`. Past every grid it keeps the
 * nearest edge's height, as `terrainAt` does.
 */
export function extendTerrain(t: TerrainGeom | undefined, lobes: Lobe[]): TerrainGeom | undefined {
  const patches = lobes.flatMap((l) => (l.terrain ? [l.terrain] : []));
  if (!t || !lobes.length) return t;
  const grids = [t, ...patches];
  const x0 = Math.min(...grids.map((g) => g.x0));
  const z0 = Math.min(...grids.map((g) => g.z0));
  const x1 = Math.max(...grids.map((g) => g.x0 + (g.cols - 1) * g.cellM));
  const z1 = Math.max(...grids.map((g) => g.z0 + (g.rows - 1) * g.cellM));
  const cols = Math.round((x1 - x0) / t.cellM) + 1;
  const rows = Math.round((z1 - z0) / t.cellM) + 1;
  const pick = (x: number, z: number) => {
    const g = grids.find((g) => x >= g.x0 - 0.01 && z >= g.z0 - 0.01 && x <= g.x0 + (g.cols - 1) * g.cellM + 0.01 && z <= g.z0 + (g.rows - 1) * g.cellM + 0.01);
    return g ? g.heights[Math.round((z - g.z0) / g.cellM) * g.cols + Math.round((x - g.x0) / g.cellM)] : terrainAt(t, x, z);
  };
  const levels = lobes.flatMap((l) => (l.level ? [l.level] : []));
  const level = (x: number, z: number, h: number) =>
    levels.reduce((h, { outline, y }) => (inPolygon(x, z, outline, []) || outline.some((p, i) => segDist(x, z, outline[i ? i - 1 : outline.length - 1], p) < t.cellM) ? Math.min(h, y) : h), h);
  const heights = Array.from({ length: cols * rows }, (_, k) => {
    const [x, z] = [x0 + (k % cols) * t.cellM, z0 + Math.floor(k / cols) * t.cellM];
    return level(x, z, pick(x, z));
  });
  return { x0, z0, cellM: t.cellM, cols, rows, heights };
}
