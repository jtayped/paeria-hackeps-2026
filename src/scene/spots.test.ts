import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import type { SceneGeometry } from "@/game/geometry-types";
import { PLACES } from "@/game/places";
import { buildBuildings } from "./buildings";
import { Footprints } from "./geometry";
import { ANCHORS, bestAzimuth, findSpots, inSight, situationView } from "./spots";

describe.each(Object.keys(PLACES))("%s", (id) => {
  const anchor = ANCHORS[id] ?? [0, 0];
  const geom = JSON.parse(readFileSync(`public/scenes/${id}.json`, "utf8")) as SceneGeometry;
  const foot = new Footprints(geom.buildings, geom.terrain);

  test("citizen spots stand on open ground, apart and in view of the camera", () => {
    const { polar, azimuth } = situationView(id);
    const az = azimuth ?? bestAzimuth(foot, anchor, polar, 0.45);
    const spots = findSpots(geom, 4, foot, anchor, (x, z) => inSight(foot, x, z, az, polar));
    expect(spots).toHaveLength(4);
    for (const [i, s] of spots.entries()) {
      expect(foot.free(s[0], s[1], 2)).toBe(true);
      expect(inSight(foot, s[0], s[1], az, polar)).toBe(true);
      for (const t of spots.slice(i + 1)) expect(Math.hypot(s[0] - t[0], s[1] - t[1])).toBeGreaterThanOrEqual(4);
    }
  });

  test("building mesh has matching attribute counts", () => {
    const g = buildBuildings(geom);
    const n = g.getAttribute("position").count;
    expect(n).toBeGreaterThan(0);
    for (const a of ["normal", "uv", "color", "aFloor", "aCentroid"]) expect(g.getAttribute(a).count).toBe(n);
  });
});
