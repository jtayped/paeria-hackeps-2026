import * as THREE from "three";
import type { TerrainGeom, Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { dense, reachAround, type Lobe } from "../island-lobe";
// the ICGC 5 m bare-ground model south-east of the baked grid, on the same cells, in metres over the scene centre
import SEGRE_TERRAIN from "./segre-terrain.json";
import { add, merge, type Built, type Parts } from "./shapes";

/** How much river the island takes in past the water's edge, and how far round the rim (radians either way) it widens into the island. */
const WATER = 18;
const SPREAD = 0.3;
const DECK_WIDTH = 19;
/** How far the reeds reach below the ground they stand on. */
export const REED_ROOT = 0.2;
/** The deck stops this far inside the island's edge. */
const DECK_CLEAR = 1.5;

type Bank = { edge: Vec2[]; trees: Vec2[] };

/** The riverbank the island grows past its rim: round the water's edge and a strip of river, on the ICGC model's ground. */
export function riverLobe({ edge, trees }: Bank, radius: number): Lobe {
  // the river runs from the water's edge out past the island's outline, which cuts it
  const out = edge.map(([x, z]): Vec2 => [x * (1 + WATER * 3 / Math.hypot(x, z)), z * (1 + WATER * 3 / Math.hypot(x, z))]);
  const river = { id: "segre", kind: "water" as const, name: "Segre", outer: [...edge, ...out.reverse()], holes: [] };
  return { reach: reachAround(edge, radius, WATER, SPREAD), terrain: SEGRE_TERRAIN, areas: [river], trees };
}

type V3 = [number, number, number];

/** Where the riverbank's parts stand on the ground, worked out when the place is laid out. */
export interface BankLayout {
  /** The deck's height, level with the street at the bridge's start, and its far end inside the island's edge. */
  deck: number;
  end: Vec2;
  /** World points at the foot of each pier and each clump of reeds. */
  piers: V3[];
  reeds: V3[];
}

export function layBank({ edge, bridge: [a, b] }: { edge: Vec2[]; bridge: [Vec2, Vec2] }, t: TerrainGeom | undefined, reach: Lobe["reach"]): BankLayout {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const at = (s: number): Vec2 => [a[0] + ((b[0] - a[0]) * s) / len, a[1] + ((b[1] - a[1]) * s) / len];
  // the deck is DECK_WIDTH wide, so both its corners must stay inside
  const inside = (p: Vec2) => Math.hypot(...p) + DECK_WIDTH / 2 + DECK_CLEAR < reach(Math.atan2(p[1], p[0]));
  let s = len;
  while (s > 0 && !inside(at(s))) s -= 0.5;
  const ground = ([x, z]: Vec2): V3 => [x, terrainAt(t, x, z), z];
  // piers every 30 m past the wall
  const piers = Array.from({ length: Math.max(0, Math.ceil((s - 18) / 30)) }, (_, i) => ground(at(14 + i * 30)));
  return { deck: terrainAt(t, ...a), end: at(s), piers, reeds: dense(edge, 2.2, false).map(ground) };
}

/** Reeds along the water's edge and the bridge deck on stone piers, in world metres less `at` (heights are world heights). */
export function buildRiverbank({ at, bridge }: { at: Vec2; bridge: [Vec2, Vec2] }, { deck, end, piers, reeds }: BankLayout): Built {
  const parts: Parts = {};
  const start = bridge[0];
  const len = Math.hypot(end[0] - start[0], end[1] - start[1]);
  const yaw = -Math.atan2(end[1] - start[1], end[0] - start[0]);
  const mid: Vec2 = [(start[0] + end[0]) / 2 - at[0], (start[1] + end[1]) / 2 - at[1]];
  const slab = (w: number, h: number, y: number, off: number, role: "stone" | "trim" | "concrete") =>
    add(parts, role, new THREE.BoxGeometry(len, h, w).rotateY(yaw).translate(mid[0] + Math.sin(yaw) * off, y + h / 2, mid[1] + Math.cos(yaw) * off));
  slab(DECK_WIDTH, 1.4, deck - 1.4, 0, "stone");
  slab(DECK_WIDTH - 5, 0.05, deck, 0, "concrete");
  for (const side of [-1, 1]) slab(0.5, 1.1, deck, side * (DECK_WIDTH / 2 - 0.25), "trim");
  for (const [x, y, z] of piers) add(parts, "stone", new THREE.BoxGeometry(3.2, deck - y, DECK_WIDTH - 2).rotateY(yaw).translate(x - at[0], (deck + y) / 2 - 1, z - at[1]));
  reeds.forEach(([x, y, z], k) => {
    for (let i = 0; i < 3; i++) {
      const [dx, dz] = [Math.cos(k + i * 2.1) * 0.5, Math.sin(k + i * 2.1) * 0.5];
      const h = 1.3 + ((k + i) % 3) * 0.35;
      add(parts, "garden", new THREE.CylinderGeometry(0.05, 0.14, h + REED_ROOT, 4).translate(x + dx - at[0], y + (h - REED_ROOT) / 2, z + dz - at[1]));
    }
  });
  return merge(parts);
}
