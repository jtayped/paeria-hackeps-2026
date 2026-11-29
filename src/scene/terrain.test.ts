import { describe, expect, test } from "vitest";
import type { TerrainGeom, Vec2 } from "@/game/geometry-types";
import { terrainAt, terrainPath } from "@/game/terrain";
import { drape, groundUnder, terrainSlope } from "./geometry";

// 3x3 samples 10 m apart from (-10, -10): a slope rising 1 m per 10 m eastward, with a 4 m bump at the centre
const t: TerrainGeom = { x0: -10, z0: -10, cellM: 10, cols: 3, rows: 3, heights: [0, 1, 2, 0, 5, 2, 0, 1, 2] };

describe("terrainAt", () => {
  test("is 0 everywhere without terrain", () => {
    expect(terrainAt(undefined, 37, -12)).toBe(0);
    expect(terrainSlope(undefined, 37, -12)).toBe(0);
    expect(groundUnder(undefined, [[0, 0], [5, 0], [5, 5]])).toBe(0);
  });

  test("hits every sample exactly", () => {
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) expect(terrainAt(t, -10 + i * 10, -10 + j * 10)).toBeCloseTo(t.heights[j * 3 + i], 9);
  });

  test("is linear along cell edges and the north-west to south-east diagonal", () => {
    expect(terrainAt(t, -5, -10)).toBeCloseTo(0.5, 9);
    expect(terrainAt(t, 0, -5)).toBeCloseTo(3, 9);
    expect(terrainAt(t, -5, -5)).toBeCloseTo(2.5, 9);
    expect(terrainAt(t, 5, 5)).toBeCloseTo(3.5, 9);
  });

  test("is linear inside each half of a cell", () => {
    // north-east half of the north-west cell: corners (-10,-10)=0, (0,-10)=1, (0,0)=5
    expect(terrainAt(t, -2, -8)).toBeCloseTo(0 + 0.8 * 1 + 0.2 * 4, 9);
    // south-west half: corners (-10,-10)=0, (-10,0)=0, (0,0)=5
    expect(terrainAt(t, -8, -2)).toBeCloseTo(0.2 * 5, 9);
  });

  test("holds the edge height outside the grid", () => {
    expect(terrainAt(t, 50, -10)).toBeCloseTo(2, 9);
    expect(terrainAt(t, -50, 50)).toBeCloseTo(0, 9);
  });
});

describe("terrainPath", () => {
  test("splits a segment so the height is linear between consecutive points", () => {
    const path = terrainPath(t, [-9, -7], [8, 6]);
    expect(path[0]).toEqual([-9, -7]);
    expect(path.at(-1)).toEqual([8, 6]);
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1], path[i]];
      const mid = terrainAt(t, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      expect(mid).toBeCloseTo((terrainAt(t, a[0], a[1]) + terrainAt(t, b[0], b[1])) / 2, 9);
    }
  });
});

describe("drape", () => {
  const area = (p: Vec2[]) => Math.abs((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1])) / 2;
  const tri: Vec2[] = [[-9, -9], [9, -3], [-2, 9]];

  test("keeps a triangle whole without terrain", () => {
    expect(drape(undefined, tri)).toEqual([tri]);
  });

  test("covers the same area with pieces that each lie flat on the terrain", () => {
    const pieces = drape(t, tri);
    expect(pieces.length).toBeGreaterThan(4);
    expect(pieces.reduce((s, p) => s + area(p), 0)).toBeCloseTo(area(tri), 6);
    for (const p of pieces) {
      const c: Vec2 = [(p[0][0] + p[1][0] + p[2][0]) / 3, (p[0][1] + p[1][1] + p[2][1]) / 3];
      expect(terrainAt(t, c[0], c[1])).toBeCloseTo(p.reduce((s, q) => s + terrainAt(t, q[0], q[1]), 0) / 3, 6);
    }
  });
});
