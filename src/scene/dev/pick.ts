import type { AreaGeom, BuildingGeom, SceneGeometry, Vec2, WayGeom } from "@/game/geometry-types";
import { inPolygon, segDist, type Footprints } from "../geometry";
import { AREA_STYLE, WAY_STYLE } from "../ground";

/**
 * The building a ray hit on the merged building mesh. Wall hits sit exactly on the footprint edge,
 * so the point is nudged 0.3 m against the face normal, into the building it belongs to.
 */
export function buildingAt(foot: Footprints, x: number, z: number, nx: number, nz: number): BuildingGeom | undefined {
  return foot.at(x - nx * 0.3, z - nz * 0.3) ?? foot.at(x, z);
}

/** What is drawn on the ground at a point: the topmost street ribbon, else the topmost area, else nothing. */
export function groundAt(geom: SceneGeometry, x: number, z: number): WayGeom | AreaGeom | undefined {
  let way: WayGeom | undefined;
  for (const w of geom.ways) {
    const st = WAY_STYLE[w.kind];
    if (!st || (way && WAY_STYLE[way.kind]!.y >= st.y)) continue;
    if (w.points.some((p, i) => i > 0 && segDist(x, z, w.points[i - 1], p) < w.widthM / 2)) way = w;
  }
  if (way) return way;
  let area: AreaGeom | undefined;
  for (const a of geom.areas) if ((!area || AREA_STYLE[a.kind].y > AREA_STYLE[area.kind].y) && inPolygon(x, z, a.outer, a.holes)) area = a;
  return area;
}

/** The OSM tree mapped at a drawn tree's spot; trees scattered through parks and streets have none. */
export function osmTreeAt(geom: SceneGeometry, x: number, z: number): string | undefined {
  return geom.points.find((p) => p.kind === "tree" && Math.hypot(p.p[0] - x, p.p[1] - z) < 0.5)?.id;
}

/** Index of the spot nearest to a point. */
export function nearest(spots: Vec2[], x: number, z: number): number {
  let best = 0;
  spots.forEach((p, i) => {
    if (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(spots[best][0] - x, spots[best][1] - z)) best = i;
  });
  return best;
}
