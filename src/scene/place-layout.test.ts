import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, test } from "vitest";
import type { SceneGeometry } from "@/game/geometry-types";
import { PLACES } from "@/game/places";
import { terrainAt } from "@/game/terrain";
import { WALL_SINK } from "./buildings";
import { layoutPlace } from "./place-layout";
import { CIRCLE_RADIUS, inSight } from "./spots";

describe.each(Object.keys(PLACES))("%s", (id) => {
  const geom = JSON.parse(readFileSync(`public/scenes/${id}.json`, "utf8")) as SceneGeometry;
  const layout = layoutPlace(id, geom);
  // the drawn terrain: the baked one grown by the place's lobes
  const ground = (x: number, z: number) => terrainAt(layout.geom.terrain, x, z);

  test("trees, lamps and walking routes stay on the island", () => {
    const within = (p: number[]) => Math.hypot(p[0], p[1]) <= layout.reach(Math.atan2(p[1], p[0]));
    expect(layout.trees.length).toBeGreaterThan(0);
    for (const t of layout.trees) expect(within(t.p)).toBe(true);
    for (const l of layout.lamps) expect(within(l.p)).toBe(true);
    for (const w of layout.ways) for (const p of w) expect(within(p)).toBe(true);
  });

  test("no building floats: every wall reaches below the ground under it", () => {
    const pos = layout.buildings.getAttribute("position");
    const uv = layout.buildings.getAttribute("uv");
    const kind = layout.buildings.getAttribute("aFloor");
    let walls = 0;
    for (let i = 0; i < pos.count; i++) {
      if (kind.getZ(i) < 0.75 || uv.getY(i) > 0) continue;
      walls++;
      expect(pos.getY(i)).toBeLessThanOrEqual(ground(pos.getX(i), pos.getZ(i)) - WALL_SINK + 1e-3);
    }
    expect(walls).toBeGreaterThan(0);
  });

  test("citizens, trees, lamps and pigeons stand on the drawn ground", () => {
    const meshes = [new THREE.Mesh(layout.island), new THREE.Mesh(layout.ground)];
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const placed = [...layout.spots, ...layout.flocks, ...layout.lamps.map((l) => l.p), ...layout.trees.filter((_, i) => i % 6 === 0).map((t) => t.p)];
    for (const [x, z] of placed) {
      ray.set(new THREE.Vector3(x, 500, z), down);
      const top = ray.intersectObjects(meshes)[0];
      expect(top).toBeDefined();
      // ground layers sit at most 8 cm above the bare terrain
      expect(top.point.y - ground(x, z)).toBeGreaterThan(-0.01);
      expect(top.point.y - ground(x, z)).toBeLessThan(0.1);
    }
  });

  test("citizens stand in one loose circle, in view and clear of each other's rings", () => {
    const { spots, foot, azimuth, view } = layout;
    expect(spots).toHaveLength(4);
    const cx = spots.reduce((s, p) => s + p[0], 0) / 4;
    const cz = spots.reduce((s, p) => s + p[1], 0) / 4;
    for (const [i, s] of spots.entries()) {
      expect(foot.free(s[0], s[1], 1.5)).toBe(true);
      expect(inSight(foot, s[0], s[1], azimuth, view.polar)).toBe(true);
      expect(Math.hypot(s[0] - cx, s[1] - cz)).toBeLessThan(CIRCLE_RADIUS + 1);
      for (const t of spots.slice(i + 1)) expect(Math.hypot(s[0] - t[0], s[1] - t[1])).toBeGreaterThan(4.3);
    }
  });

  test("the waiting camera has room to swing round the group", () => {
    expect(layout.orbit[1] - layout.orbit[0]).toBeGreaterThan(0.2);
  });

  test("bunting hangs from facades, above head height", () => {
    for (const end of layout.bunting.flat()) expect(end.y - ground(end.x, end.z)).toBeGreaterThan(4);
  });
});
