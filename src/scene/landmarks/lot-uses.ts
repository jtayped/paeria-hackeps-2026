import * as THREE from "three";
import type { Vec2 } from "@/game/geometry-types";
import type { LotFrame } from "./lot-frame";
import type { Role } from "./materials";
import { add, along, box } from "./shapes";

/*
 * The three builds the neighbours can choose for the Carrer de Boters lot, laid in the lot's frame: u runs along the
 * street from about -18.5 to 17.5, v from the back walls at about -5.3 to the street front at about +5.5 (`frontV`).
 */

/**
 * The pilot urban garden the Paeria proposed with the Jaume I neighbourhood association: gravel paths between two
 * rows of raised timber beds, a tool shed and a water tank at the west end, fruit trees at the east end, a low
 * picket fence along the street with a gate, and the association's sign beside it.
 */
export function garden(f: LotFrame) {
  f.cover("shade", 0.02);
  const crops: Role[] = ["garden", "door", "yellow"];
  [-12, -9.5, -7, -2.5, 0, 2.5, 5, 7.5].forEach((u, i) => {
    for (const [v, k] of [[-3.6, i], [0.6, i + 1]] as const) {
      f.put("wood", box(-0.6, 0.6, -0.15, 0.45, -1.6, 1.6), u, v);
      f.put("soil", box(-0.52, 0.52, 0.45, 0.5, -1.52, 1.52), u, v);
      const crop = crops[k % 3];
      for (let j = 0; j < 5; j++) {
        const z = -1.2 + j * 0.6;
        if (crop === "door") f.put("wood", box(-0.02, 0.02, 0.5, 1.4, z - 0.02, z + 0.02), u, v);
        f.put("garden", new THREE.SphereGeometry(crop === "garden" ? 0.24 : 0.2, 8, 6).translate(0, crop === "door" ? 0.9 : 0.62, z), u, v);
        if (crop !== "garden") f.put(crop, new THREE.SphereGeometry(0.08, 6, 4).translate(0.12, crop === "door" ? 0.85 : 0.78, z + 0.1), u, v);
      }
    }
  });
  // the tool shed, its door to the path
  f.put("wood", box(-1.2, 1.2, -0.15, 2.2, -1.1, 1.1), -16.6, -3.4);
  f.put("roof", box(-1.4, 1.4, -0.07, 0.07, -1.35, 1.35).rotateX(-0.18).translate(0, 2.4, 0), -16.6, -3.4);
  f.put("door", box(-0.45, 0.45, 0, 1.9, 1.1, 1.14), -16.6, -3.4);
  // a cube water tank in its steel cage on a pallet
  f.put("wood", box(-0.55, 0.55, -0.15, 0.15, -0.5, 0.5), -16.6, 0.8);
  f.put("white", box(-0.5, 0.5, 0.15, 1.15, -0.45, 0.45), -16.6, 0.8);
  for (const y of [0.5, 0.85, 1.18]) f.put("iron", box(-0.53, 0.53, y - 0.02, y + 0.02, -0.48, 0.48), -16.6, 0.8);
  f.tree(11.5, -3.4, "orange");
  f.tree(15, -2.6, "yellow", 0.9);
  f.tree(13.2, 1.6, "door", 0.85);
  f.fence("wood", -18.8, 18.8, 1, 0.3, [[-5.5, -4]], 0.15);
  // the association's sign by the gate: a board on two posts, facing the street
  const v = f.frontV(-8) - 0.9;
  for (const x of [-0.7, 0.7]) f.put("wood", box(x - 0.05, x + 0.05, -0.15, 1.9, -0.05, 0.05), -8, v);
  f.put("white", box(-0.85, 0.85, 1.05, 1.85, 0.05, 0.1), -8, v);
  f.put("green", box(-0.85, 0.85, 1.6, 1.85, 0.1, 0.12), -8, v);
}

/**
 * A fenced dog park: grass with a sand area, a steel fence along the street whose gate opens into a small pen
 * with a second gate (so no dog slips out), bins with bag dispensers, a drinking fountain, two benches, a couple of
 * low jumps and a shade tree.
 */
export function dogPark(f: LotFrame) {
  f.cover("garden", 0.02);
  f.cover("shade", 0.04, [-18.5, -5.2, -7.5, 2.5]);
  f.fence("iron", -18.8, 18.8, 1.3, 0.3, [[-1.2, 1.2]], 0.15);
  const out = f.frontV(0) - 0.3;
  const pen = out - 2.4;
  f.rail("green", [-1.2, out], [1.2, out], 1.3, 0.15);
  f.rail("iron", [-1.2, out], [-1.2, pen], 1.3, 0.15);
  f.rail("iron", [1.2, out], [1.2, pen], 1.3, 0.15);
  f.rail("green", [-1.2, pen], [1.2, pen], 1.3, 0.15);
  f.bin(-3, out - 0.6, true);
  f.bin(4, out - 0.6, true);
  f.put("stone", box(-0.18, 0.18, -0.15, 0.95, -0.18, 0.18), -12, -4.6);
  f.put("concrete", new THREE.CylinderGeometry(0.4, 0.35, 0.22, 14).translate(0, 0, 0.35), -12, -4.6);
  f.put("iron", box(-0.03, 0.03, 0.85, 0.9, 0.15, 0.32), -12, -4.6);
  f.bench(6.5, -4.6);
  f.bench(10.5, -4.6);
  for (const u of [-15, -11]) {
    for (const x of [-0.6, 0.6]) f.put("white", box(x - 0.04, x + 0.04, -0.15, 0.6, -0.04, 0.04), u, 0.5);
    f.put("orange", box(-0.6, 0.6, 0.44, 0.52, -0.04, 0.04), u, 0.5);
  }
  f.tree(15, -2.4, "garden", 1.15);
}

/**
 * A youth space: a painted half court with a basketball hoop on the back wall, a concrete ping-pong table, benches,
 * and a mural over the bare wall behind.
 */
export function youthSpace(f: LotFrame) {
  const court: [number, number, number, number] = [3, -5.3, 13.5, 3.6];
  f.cover("blue", 0.03, court);
  const line = (u0: number, v0: number, u1: number, v1: number) => f.cover("white", 0.05, [u0, v0, u1, v1]);
  const [u0, v0, u1, v1] = court;
  line(u0, v0, u1, v0 + 0.08);
  line(u0, v1 - 0.08, u1, v1);
  line(u0, v0, u0 + 0.08, v1);
  line(u1 - 0.08, v0, u1, v1);
  line(6.6, v0, 6.68, 0.5);
  line(9.32, v0, 9.4, 0.5);
  line(6.6, 0.42, 9.4, 0.5);
  // the hoop: a post against the back wall, the board and the rim reaching out over the court
  f.put("iron", box(-0.07, 0.07, -0.15, 3.5, -0.37, -0.23), 8, -5);
  f.put("iron", box(-0.05, 0.05, 3.1, 3.2, -0.3, 0.5), 8, -5);
  f.put("white", box(-0.9, 0.9, 2.9, 3.95, 0.5, 0.55), 8, -5);
  f.put("orange", new THREE.TorusGeometry(0.23, 0.02, 6, 16).rotateX(Math.PI / 2).translate(0, 3.05, 0.8), 8, -5);
  // a concrete ping-pong table with its net
  for (const x of [-0.9, 0.9]) f.put("concrete", box(x - 0.08, x + 0.08, -0.15, 0.72, -0.55, 0.55), -8, 0);
  f.put("green", box(-1.37, 1.37, 0.72, 0.8, -0.76, 0.76), -8, 0);
  f.put("white", box(-0.02, 0.02, 0.8, 0.95, -0.8, 0.8), -8, 0);
  f.bench(-15.5, -4.6);
  f.bench(-12.5, -4.6);
  f.bench(-2.5, f.frontV(-2.5) - 1, Math.PI);
  mural(f);
}

/** Blocks of colour over the bare back wall of Carrer de Múrcia 1900904, from the wall's world ends. */
function mural(f: LotFrame) {
  const [a, b]: Vec2[] = [[-8, -8], [1.2, -5.4]];
  const rel = ([x, z]: Vec2): Vec2 => [x - f.lot.at[0], z - f.lot.at[1]];
  const behind = rel([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 3]);
  const y = f.floor(-6, -6.2);
  const pt = (s: number): Vec2 => rel([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]);
  add(f.parts, "yellow", along(pt(0.06), pt(0.94), y + 0.5, y + 4.2, 0.04, 0.09, behind));
  const blocks: [Role, number, number, number, number][] = [
    ["orange", 0.1, 0.3, 1, 3.6],
    ["blue", 0.26, 0.45, 2.2, 4],
    ["green", 0.42, 0.58, 0.8, 2.8],
    ["door", 0.55, 0.72, 2, 3.9],
    ["blue", 0.7, 0.9, 0.9, 2.4],
    ["white", 0.33, 0.66, 3.3, 3.6],
  ];
  for (const [role, s0, s1, h0, h1] of blocks) add(f.parts, role, along(pt(s0), pt(s1), y + h0, y + h1, 0.04, 0.12, behind));
}
