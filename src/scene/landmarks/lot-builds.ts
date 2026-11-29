import * as THREE from "three";
import type { LotShape } from "./boters-lot";
import { LotFrame } from "./lot-frame";
import { dogPark, garden, youthSpace } from "./lot-uses";
import { box, faceted, merge, type Built } from "./shapes";

/** What stands on the vacant lot: one of the three builds the neighbours can choose, or nothing yet. */
export type LotUse = "bare" | "garden" | "dog-park" | "youth";

/** The measure that puts each build on the lot. */
const USE_OF: Record<string, LotUse> = { lot_garden: "garden", lot_dog_park: "dog-park", lot_youth_space: "youth" };

/** The build that shows for the measures built at the lot's place: the first one that puts a build there. */
export const lotUse = (measures: readonly string[]): LotUse => measures.map((m) => USE_OF[m]).find(Boolean) ?? "bare";

/** The lot's build, in world heights relative to the lot's `at`. */
export function buildLotUse(lot: LotShape, use: LotUse): Built {
  if (!lot.laid) throw new Error("lot: not laid out");
  const f = new LotFrame({ ...lot, laid: lot.laid });
  if (use === "garden") garden(f);
  else if (use === "dog-park") dogPark(f);
  else if (use === "youth") youthSpace(f);
  else bare(f);
  return merge(f.parts);
}

/** Deterministic scatter in [0, 1), so the weeds and the rubble stay put between renders. */
const scatter = (i: number) => ((Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1;

/**
 * The lot as it is today: concrete bollards along the street, a wooden utility pole with its wires' crossarm,
 * a litter bin at the corner, weeds in the cracks along the walls and a little rubble in the far corner.
 */
function bare(f: LotFrame) {
  for (let u = -17.5; u <= 17.5; u += 2.3) f.put("shaft", new THREE.CylinderGeometry(0.27, 0.29, 0.65, 12).translate(0, 0.17, 0), u, f.frontV(u) - 0.5);
  f.put("wood", new THREE.CylinderGeometry(0.11, 0.15, 7.6, 8).translate(0, 3.6, 0), 1, f.frontV(1) - 1.2);
  f.put("wood", box(-0.8, 0.8, 6.8, 6.95, -0.06, 0.06), 1, f.frontV(1) - 1.2);
  for (const x of [-0.65, 0, 0.65]) f.put("white", new THREE.CylinderGeometry(0.04, 0.05, 0.14, 6).translate(x, 7.02, 0), 1, f.frontV(1) - 1.2);
  f.bin(-17.8, f.frontV(-17.8) - 0.6);
  for (let i = 0; i < 26; i++) {
    // along the foot of the back walls, and in the cracks of the paving
    const u = -18 + scatter(i) * 30;
    const v = i % 3 ? -5.4 + scatter(i + 50) * 0.6 : -4 + scatter(i + 90) * 8;
    const s = 0.6 + scatter(i + 7) * 0.7;
    f.put("garden", faceted(new THREE.ConeGeometry(0.22 * s, 0.35 * s, 5).translate(0, 0.12 * s, 0)), u, v, i);
  }
  for (let i = 0; i < 9; i++) {
    const s = 0.15 + scatter(i + 20) * 0.25;
    f.put(i % 3 ? "slate" : "brick", box(-s, s, -0.1, s * 0.9, -s * 0.7, s * 0.7), -18 + scatter(i + 30) * 2.5, -4.5 + scatter(i + 40) * 3, i);
  }
}
