import type { TerrainGeom, Vec2 } from "../src/game/geometry-types";
import { terrainAt } from "../src/game/terrain";

const CELL_M = 5;

/**
 * Parses an ARC/INFO ASCII grid (6 header lines, then rows from north to south) into a local grid,
 * with heights relative to the scene centre and rounded to 0.1 m.
 */
export function parseArcGrid(text: string, fromUtm: (e: number, n: number) => Vec2): TerrainGeom {
  const lines = text.trim().split(/\r?\n/);
  const head: Record<string, number> = {};
  for (const l of lines.slice(0, 6)) {
    const [k, v] = l.trim().split(/\s+/);
    head[k.toUpperCase()] = Number(v);
  }
  const { NCOLS: cols, NROWS: rows, XLLCORNER: xll, YLLCORNER: yll, CELLSIZE: cell, NODATA_VALUE: nodata } = head;
  const raw = lines.slice(6).join(" ").trim().split(/\s+/).map(Number);
  if (!cols || !rows || !cell || raw.length !== cols * rows) throw new Error(`bad grid: ${cols}x${rows}, ${raw.length} values`);
  if (raw.some((h) => h === nodata || !Number.isFinite(h))) throw new Error("grid has no-data cells");
  const [x0, z0] = fromUtm(xll + cell / 2, yll + rows * cell - cell / 2);
  const grid: TerrainGeom = { x0: Math.round(x0 * 100) / 100, z0: Math.round(z0 * 100) / 100, cellM: cell, cols, rows, heights: raw };
  const ref = terrainAt(grid, 0, 0);
  return { ...grid, heights: raw.map((h) => Math.round((h - ref) * 10) / 10) };
}

/** ICGC 5x5 m bare-ground elevation model over a square bbox in EPSG:25831, snapped outward to its 5 m grid. */
export async function fetchTerrain(bbox: readonly number[], fromUtm: (e: number, n: number) => Vec2, headers: Record<string, string>): Promise<TerrainGeom | undefined> {
  const [e0, n0, e1, n1] = [Math.floor(bbox[0] / CELL_M) * CELL_M, Math.floor(bbox[1] / CELL_M) * CELL_M, Math.ceil(bbox[2] / CELL_M) * CELL_M, Math.ceil(bbox[3] / CELL_M) * CELL_M];
  // the server appends "5" to the coverage name, so icc:met is served as icc:met5
  const url = `https://geoserveis.icgc.cat/icc_mdt/wcs/service?SERVICE=WCS&VERSION=1.0.0&REQUEST=GetCoverage&COVERAGE=icc:met&CRS=EPSG:25831&BBOX=${e0},${n0},${e1},${n1}&WIDTH=${(e1 - e0) / CELL_M}&HEIGHT=${(n1 - n0) / CELL_M}&FORMAT=ARCGRID`;
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(60000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseArcGrid(await res.text(), fromUtm);
  } catch (e) {
    console.warn("terrain failed, drawing the place flat:", (e as Error).message);
    return undefined;
  }
}
