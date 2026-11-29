import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, test } from "vitest";
import type { SceneGeometry } from "@/game/geometry-types";
import { inPolygon, segDist } from "../geometry";
import { layoutPlace } from "../place-layout";
import { buildLotUse, lotUse, type LotUse } from "./lot-builds";

describe("the Carrer de Boters lot", () => {
  const baked = JSON.parse(readFileSync("public/scenes/boters.json", "utf8")) as SceneGeometry;
  const lot = layoutPlace("boters", baked).landmarks.find((m) => m.def.kind === "lot")!.def;
  if (lot.kind !== "lot") throw new Error("no lot at boters");

  test("the first measure that puts a build on the lot picks it", () => {
    expect(lotUse([])).toBe("bare");
    expect(lotUse(["lighting", "lot_dog_park", "lot_garden"])).toBe("dog-park");
    expect(lotUse(["lot_youth_space"])).toBe("youth");
  });

  test.each<LotUse>(["bare", "garden", "dog-park", "youth"])("%s stays inside the lot's outline, where nobody stands or walks", (use) => {
    const built = buildLotUse(lot, use);
    expect(Object.keys(built).length).toBeGreaterThan(1);
    const v = new THREE.Vector3();
    for (const g of Object.values(built)) {
      const pos = g.getAttribute("position");
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const [x, z] = [v.x + lot.at[0], v.z + lot.at[1]];
        const near = lot.outline.some((p, k) => segDist(x, z, p, lot.outline[(k + 1) % lot.outline.length]) < 0.2);
        expect(inPolygon(x, z, lot.outline, []) || near).toBe(true);
      }
    }
  });
});
