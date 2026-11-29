import { describe, expect, it } from "vitest";
import { parseArcGrid } from "./terrain";

// 3x3 cells of 5 m whose lower-left corner is (1000, 2000); the local origin sits on the middle cell's centre
const grid = `NCOLS 3
NROWS 3
XLLCORNER 1000.0
YLLCORNER 2000.0
CELLSIZE 5.0
NODATA_VALUE -9999.0
110.04 112 114
100 105.5 108
90 95 101`;
const fromUtm = (e: number, n: number): [number, number] => [e - 1007.5, -(n - 2007.5)];

describe("parseArcGrid", () => {
  it("places the first sample at the north-west cell centre and keeps rows north to south", () => {
    const t = parseArcGrid(grid, fromUtm);
    expect([t.x0, t.z0, t.cellM, t.cols, t.rows]).toEqual([-5, -5, 5, 3, 3]);
    expect(t.heights[0]).toBeCloseTo(4.5, 9);
    expect(t.heights[6]).toBeCloseTo(-15.5, 9);
  });

  it("makes heights relative to the scene centre, rounded to 0.1 m", () => {
    const t = parseArcGrid(grid, fromUtm);
    expect(t.heights[4]).toBe(0);
    for (const h of t.heights) expect(Math.round(h * 10) / 10).toBe(h);
  });

  it("rejects grids with missing values", () => {
    expect(() => parseArcGrid(grid.replace("101", "-9999.0"), fromUtm)).toThrow(/no-data/);
    expect(() => parseArcGrid(grid.replace("90 95 101", "90 95"), fromUtm)).toThrow(/bad grid/);
  });
});
