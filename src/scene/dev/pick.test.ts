import { describe, expect, it } from "vitest";
import type { SceneGeometry, Vec2 } from "@/game/geometry-types";
import { Footprints } from "../geometry";
import { buildingAt, groundAt } from "./pick";

const square = (x0: number, z0: number, s: number): Vec2[] => [
  [x0, z0],
  [x0 + s, z0],
  [x0 + s, z0 + s],
  [x0, z0 + s],
];

const geom: SceneGeometry = {
  center: { lat: 0, lng: 0 },
  radiusM: 100,
  buildings: [
    { id: "A", outer: square(0, 0, 10), holes: [], floors: 3, heightM: 10 },
    { id: "B", outer: square(10, 0, 10), holes: [], floors: 5, heightM: 16 },
  ],
  ways: [{ id: "w1", kind: "footway", name: "carrer", widthM: 4, points: [[-30, -20], [30, -20]] }],
  areas: [
    { id: "w2", kind: "park", outer: square(-40, -40, 80), holes: [] },
    { id: "w3", kind: "square", name: "plaça", outer: square(-40, -40, 30), holes: [] },
  ],
  points: [],
  attribution: [],
};

describe("buildingAt", () => {
  const foot = new Footprints(geom.buildings, geom.terrain);
  it("finds the building whose wall was hit, even on a shared wall line", () => {
    // west wall of B faces west (normal -x); the hit sits on x = 10, which is also A's east edge
    expect(buildingAt(foot, 10, 5, -1, 0)?.id).toBe("B");
    // east wall of A faces east
    expect(buildingAt(foot, 10, 5, 1, 0)?.id).toBe("A");
  });
  it("finds the building under a roof hit", () => {
    expect(buildingAt(foot, 15, 5, 0, 0)?.id).toBe("B");
  });
  it("finds nothing on open ground", () => {
    expect(buildingAt(foot, 30, 30, 0, 0)).toBeUndefined();
  });
});

describe("groundAt", () => {
  it("prefers the street ribbon over the areas under it", () => {
    expect(groundAt(geom, 0, -19)?.id).toBe("w1");
  });
  it("picks the topmost area off the street", () => {
    expect(groundAt(geom, -30, -30)?.id).toBe("w3");
    expect(groundAt(geom, 30, 30)?.id).toBe("w2");
  });
  it("returns nothing off every area and street", () => {
    expect(groundAt(geom, 90, 0)).toBeUndefined();
  });
});
