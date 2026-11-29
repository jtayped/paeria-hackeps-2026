import { describe, expect, it } from "vitest";
import type { TerrainGeom } from "./geometry-types";
import { shapeTerrain } from "./terrain-shape";
import { terrainAt } from "./terrain";

// 11x11 samples every 5 m from (-25, -25): a street along z = -20 at 4 m, falling 0.2 m per metre southwards
const slope: TerrainGeom = { x0: -25, z0: -25, cellM: 5, cols: 11, rows: 11, heights: Array.from({ length: 121 }, (_, i) => Math.max(0, 4 - 0.2 * Math.max(0, Math.floor(i / 11) * 5 - 5))) };

describe("shapeTerrain", () => {
  it("raises the ground to the street's height out to the edge, and leaves it alone past the edge and behind the street", () => {
    // the street runs west, so its left side is the south
    const t = shapeTerrain(slope, [{ kind: "terrace", street: [[30, -20], [-30, -20]], edge: [[0, 12], [60, 12]] }]);
    expect(terrainAt(t, 0, -10)).toBeCloseTo(4, 5);
    expect(terrainAt(t, 0, -5)).toBeCloseTo(terrainAt(slope, 0, -5), 5);
    expect(terrainAt(t, 0, 0)).toBeCloseTo(terrainAt(slope, 0, 0), 5);
    expect(terrainAt(t, 0, -25)).toBeCloseTo(terrainAt(slope, 0, -25), 5);
  });

  it("adds a mound that is highest in the middle and meets the ground at its rim", () => {
    const t = shapeTerrain(slope, [{ kind: "mound", at: [0, 10], radii: [15, 10], yaw: 0, height: 2 }]);
    expect(terrainAt(t, 0, 10) - terrainAt(slope, 0, 10)).toBeCloseTo(2, 5);
    expect(terrainAt(t, 15, 10)).toBeCloseTo(terrainAt(slope, 15, 10), 5);
    expect(terrainAt(t, 0, 25)).toBeCloseTo(terrainAt(slope, 0, 25), 5);
  });
});
