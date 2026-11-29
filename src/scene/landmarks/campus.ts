import * as THREE from "three";
import type { Vec2 } from "@/game/geometry-types";
import { add, box, merge, type Built, type Parts } from "./shapes";

/** Height of the library drum's roof on its low and its high side. */
const DRUM = { low: 9, high: 12.5 };
export const DRUM_TOP = DRUM.high + 0.35;
const BENCH = { length: 2.2, width: 0.6, height: 0.45, gap: 1.2 };
const RACK = { gap: 0.9, height: 0.85, width: 0.7 };
/** Rise of each step down from the street to the campus, and how high the side walls stand over the street. */
const STEP = { rise: 0.16, parapet: 0.9, wall: 0.4 };

/** A cylinder of radius `r` whose bottom and top follow `bottom(x)` and `top(x)`, so the top can slope along x. */
export function tilted(r: number, bottom: (x: number) => number, top: (x: number) => number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, 1, 48, 1).translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) > 0.5 ? top(p.getX(i)) : bottom(p.getX(i)));
  g.computeVertexNormals();
  return g;
}

/**
 * The round reading room by the library: grey stone panels in courses, a door on its low side and a pale
 * metal roof that slopes up towards +x, overhanging the wall a little. Walls reach `sink` below the ground.
 */
export function buildDrum(r: number, sink: number): Built {
  const parts: Parts = {};
  const roof = (x: number) => DRUM.low + ((DRUM.high - DRUM.low) * (x / r + 1)) / 2;
  add(parts, "concrete", tilted(r, () => -sink, roof));
  add(parts, "white", tilted(r + 0.35, roof, (x) => roof(x) + 0.35));
  for (let y = 1.5; y < DRUM.low - 0.5; y += 1.5) add(parts, "shaft", new THREE.CylinderGeometry(r + 0.02, r + 0.02, 0.05, 48).translate(0, y, 0));
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    const x = Math.cos(a) * (r + 0.01);
    add(parts, "shaft", new THREE.BoxGeometry(0.05, roof(x) - 0.2, 0.05).translate(x, (roof(x) - 0.2) / 2, Math.sin(a) * (r + 0.01)));
  }
  add(parts, "dark", box(-r - 0.08, -r + 0.6, 0, 2.6, -0.9, 0.9));
  add(parts, "white", box(-r - 0.6, -r + 0.6, 2.7, 2.9, -1.3, 1.3));
  return merge(parts);
}

/** Half extents along x and z of a row of `count` benches or bike stands, centred on the origin. */
export function furnitureHalf(kind: "bench" | "bike-rack", count: number): Vec2 {
  if (kind === "bench") return [(count * BENCH.length + (count - 1) * BENCH.gap) / 2, BENCH.width / 2];
  return [(count * RACK.gap) / 2, RACK.width / 2];
}

/** Top height of a row of benches or bike stands. */
export const furnitureTop = (kind: "bench" | "bike-rack") => (kind === "bench" ? BENCH.height : RACK.height);

/**
 * A row along x of plain stone block benches, or of steel hoop bike stands with a bike in every other one.
 * Everything reaches `sink` below the ground.
 */
export function buildFurniture(kind: "bench" | "bike-rack", count: number, sink: number): Built {
  const parts: Parts = {};
  const [hx] = furnitureHalf(kind, count);
  if (kind === "bench") {
    for (let i = 0; i < count; i++) {
      const x0 = -hx + i * (BENCH.length + BENCH.gap);
      add(parts, "trim", box(x0, x0 + BENCH.length, -sink, BENCH.height, -BENCH.width / 2, BENCH.width / 2));
    }
    return merge(parts);
  }
  for (let i = 0; i < count; i++) {
    const x = -hx + (i + 0.5) * RACK.gap;
    for (const z of [-0.3, 0.3]) add(parts, "iron", new THREE.CylinderGeometry(0.025, 0.025, RACK.height + sink, 6).translate(x, (RACK.height - sink) / 2, z));
    add(parts, "iron", new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6).rotateX(Math.PI / 2).translate(x, RACK.height, 0));
    if (i % 2) continue;
    // a parked bike leaning on the hoop: two wheels and a frame
    for (const z of [-0.5, 0.5]) add(parts, "dark", new THREE.TorusGeometry(0.33, 0.03, 4, 16).rotateY(Math.PI / 2).translate(x + 0.12, 0.34, z));
    add(parts, "door", new THREE.BoxGeometry(0.04, 0.04, 0.9).rotateX(0.35).translate(x + 0.12, 0.55, 0));
    add(parts, "door", new THREE.CylinderGeometry(0.02, 0.02, 0.5, 5).translate(x + 0.12, 0.55, 0.25));
  }
  return merge(parts);
}

/** Outline (frame metres) of a flight of steps `width` wide running `length` down along x from its top edge at the origin, side walls included. */
export function stepsOutline(width: number, length: number): Vec2[] {
  const h = width / 2 + STEP.wall;
  return [[0, -h], [length, -h], [length, h], [0, h]];
}

export const STEPS_TOP = STEP.parapet;

/**
 * Steps from the street down to the campus, filling the bank between them: from the street's level
 * (y = 0) down along x to the ground at their foot, which is the lowest ground round them, `sink` less
 * the 0.3 m everything reaches below it. Stone side walls stand a parapet's height over the street.
 */
export function buildSteps(width: number, length: number, sink: number): Built {
  const parts: Parts = {};
  const drop = Math.max(sink - 0.3, STEP.rise);
  const n = Math.max(2, Math.round(drop / STEP.rise));
  const tread = length / n;
  for (let i = 0; i < n; i++) {
    add(parts, "concrete", box(i * tread, (i + 1) * tread, -sink, -i * (drop / n), -width / 2, width / 2));
    add(parts, "trim", box(i * tread, i * tread + 0.06, -i * (drop / n) - 0.02, -i * (drop / n) + 0.01, -width / 2, width / 2));
  }
  for (const side of [-1, 1]) add(parts, "trim", box(0, length, -sink, STEP.parapet, side < 0 ? -width / 2 - STEP.wall : width / 2, side < 0 ? -width / 2 : width / 2 + STEP.wall));
  return merge(parts);
}
