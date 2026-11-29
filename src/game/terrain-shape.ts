import type { TerrainGeom, Vec2 } from "./geometry-types";
import { terrainAt } from "./terrain";

/**
 * Ground the 5 m elevation model smears, set right at bake time. The model interpolates the ground
 * under every building from its neighbours, so a forecourt between a raised street and a building
 * that also opens one floor lower on the far side comes out as a long gentle slope.
 */
export type TerrainShape =
  /**
   * A terrace at the height of the street running straight from `street[0]` to `street[1]`: on the
   * side to the left of that direction (seen on a map with north up), out to `edge` metres from it (pairs of distance along the
   * street and reach, linear between), the ground is raised to the street's own height there. Past
   * the edge the model's lower ground carries on, so the bank falls within one cell.
   */
  | { kind: "terrace"; street: [Vec2, Vec2]; edge: Vec2[] }
  /** A low hill on an oval centred on `at`, with semi-axes `radii`, the first along (cos yaw, -sin yaw), rising `height` in its middle. */
  | { kind: "mound"; at: Vec2; radii: Vec2; yaw: number; height: number };

/** Per place. Campus de Cappont: Carrer de Jaume II's embankment, and the lawn of the Plaça de la Torre Abizanda. */
export const TERRAIN_SHAPES: Record<string, TerrainShape[]> = {
  "eps-cappont": [
    {
      kind: "terrace",
      street: [[6.6, -131.1], [-134.7, 19.9]],
      // 3 m inside the street fronts of the library, the EPS and the FDET, so their bank falls under them; further out in the passages between them, where steps go down
      edge: [[-15, 27], [55, 27], [58, 32], [71, 32], [74, 27], [126, 27], [128, 32], [142, 32], [145, 27], [192, 27], [195, 32], [210, 32], [213, 27], [245, 27]],
    },
    { kind: "mound", at: [20.9, 73], radii: [64, 45], yaw: 0.471, height: 2.2 },
  ],
};

/** Linear between the pairs of `pts`, which are sorted by their first value; undefined outside them. */
function lerpAt(pts: Vec2[], s: number): number | undefined {
  for (let i = 1; i < pts.length; i++) {
    const [[s0, a], [s1, b]] = [pts[i - 1], pts[i]];
    if (s >= s0 && s <= s1) return a + ((b - a) * (s - s0)) / (s1 - s0);
  }
  return undefined;
}

function shapedAt(raw: TerrainGeom, h: number, x: number, z: number, shape: TerrainShape): number {
  if (shape.kind === "mound") {
    const [c, s] = [Math.cos(shape.yaw), Math.sin(shape.yaw)];
    const [dx, dz] = [x - shape.at[0], z - shape.at[1]];
    const r = Math.hypot((dx * c - dz * s) / shape.radii[0], (dx * s + dz * c) / shape.radii[1]);
    if (r >= 1) return h;
    // flat at the top and at the foot, so it meets the paving without a crease
    return h + shape.height * (1 - r * r * (3 - 2 * r));
  }
  const [a, b] = shape.street;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [dx, dz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const along = (x - a[0]) * dx + (z - a[1]) * dz;
  // to the left of the street's direction, with x east and z south
  const off = (x - a[0]) * dz - (z - a[1]) * dx;
  const reach = lerpAt(shape.edge, along);
  if (reach === undefined || off < 0 || off > reach) return h;
  return Math.max(h, terrainAt(raw, a[0] + dx * along, a[1] + dz * along));
}

/** The grid with each shape applied in turn, rounded to 0.1 m like the baked heights. */
export function shapeTerrain(t: TerrainGeom, shapes: TerrainShape[]): TerrainGeom {
  let cur = t;
  for (const shape of shapes) {
    const raw = cur;
    const heights = raw.heights.map((h, i) => {
      const [x, z] = [raw.x0 + (i % raw.cols) * raw.cellM, raw.z0 + Math.floor(i / raw.cols) * raw.cellM];
      return Math.round(shapedAt(raw, h, x, z, shape) * 10) / 10;
    });
    cur = { ...raw, heights };
  }
  return cur;
}
