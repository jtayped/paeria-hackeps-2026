import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, test } from "vitest";
import type { SceneGeometry } from "@/game/geometry-types";
import { PLACES } from "@/game/places";
import { terrainAt } from "@/game/terrain";
import { inPolygon } from "../geometry";
import { layoutPlace } from "../place-layout";
import { buildLandmark } from "./build";
import { lobesOf, obstacles } from "./layout";
import { LANDMARKS } from "./table";

describe.each(Object.keys(PLACES))("%s", (id) => {
  const baked = JSON.parse(readFileSync(`public/scenes/${id}.json`, "utf8")) as SceneGeometry;
  const layout = layoutPlace(id, baked);
  const ground = (x: number, z: number) => terrainAt(baked.terrain, x, z);
  const drawn = (x: number, z: number) => terrainAt(layout.geom.terrain, x, z);

  test("every building a landmark replaces is in the baked scene and left out of the drawn one", () => {
    for (const ref of (LANDMARKS[id] ?? []).flatMap((d) => d.replaces ?? [])) {
      expect(baked.buildings.some((b) => b.id === ref)).toBe(true);
      expect(layout.geom.buildings.some((b) => b.id === ref)).toBe(false);
    }
  });

  test("landmarks stand on the ground: their walls reach below it all round, and their floor is not buried", () => {
    for (const m of layout.landmarks) {
      const built = buildLandmark(m.def, m.sink, m.steps);
      const box = new THREE.Box3();
      for (const g of Object.values(built)) box.union(new THREE.Box3().setFromBufferAttribute(g.getAttribute("position") as THREE.BufferAttribute));
      expect(box.min.y).toBeCloseTo(-m.sink, 3);
      if (m.def.kind === "seu-vella") {
        // the island grows a hill round the esplanade: it reaches past the walls, and its ground stays under the paving there, so the walls rise out of it
        const lobe = lobesOf(id, baked.radiusM)[0];
        for (const [x, z] of m.def.outline) {
          expect(lobe.reach(Math.atan2(z, x))).toBeGreaterThan(Math.hypot(x, z) + 5);
          expect(drawn(x, z)).toBeLessThan(m.y - 0.5);
          expect(drawn(x, z)).toBeGreaterThan(m.y - m.sink);
        }
        // the bell tower's top matches the survey point on it, 274.4 m above sea level, 122.4 m over the square
        expect(m.y + box.max.y).toBeCloseTo(122.4, -0.5);
        // the overview frames the whole outline
        const { at, radius } = layout.overview;
        for (let a = -Math.PI; a < Math.PI; a += 0.05) expect(Math.hypot(Math.cos(a) * layout.reach(a) - at[0], Math.sin(a) * layout.reach(a) - at[1])).toBeLessThanOrEqual(radius + 0.5);
        continue;
      }
      if (m.def.kind === "retaining-wall") {
        // the face reaches below the lower ground and the cap stands on the upper ground at every station
        for (const s of m.def.stations!) {
          expect(drawn(s.p[0] + s.n[0] * s.face, s.p[1] + s.n[1] * s.face)).toBeGreaterThan(s.low - 0.6);
          expect(drawn(s.p[0] + s.n[0] * s.back, s.p[1] + s.n[1] * s.back)).toBeCloseTo(s.top, 1);
        }
        continue;
      }
      if (m.def.kind === "riverbank") {
        // the deck stays inside the island and its piers stand on the ground
        const { end, piers, deck } = m.def.laid!;
        expect(Math.hypot(...end)).toBeLessThan(layout.reach(Math.atan2(end[1], end[0])));
        for (const [x, y, z] of piers) {
          expect(y).toBeCloseTo(drawn(x, z), 3);
          expect(y).toBeLessThan(deck - 2);
        }
        continue;
      }
      if (!m.obstacle) {
        // a dome stands on a roof, well above the street
        expect(m.y - ground(...m.def.at)).toBeGreaterThan(6);
        continue;
      }
      const ring = m.obstacle.outer;
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length];
        for (let t = 0; t <= 1; t += 0.1) {
          const g = ground(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
          expect(m.y - m.sink).toBeLessThan(g);
          expect(m.y).toBeGreaterThan(g - 4);
        }
      });
    }
  });

  test("no citizen, pigeon, tree, lamp or passer-by route falls inside a landmark footprint", () => {
    const blocks = obstacles(layout.landmarks);
    const placed = [...layout.spots, ...layout.flocks, ...layout.trees.map((t) => t.p), ...layout.lamps.map((l) => l.p), ...layout.ways.flat()];
    for (const [x, z] of placed) for (const b of blocks) expect(inPolygon(x, z, b.outer, b.holes)).toBe(false);
  });
});
