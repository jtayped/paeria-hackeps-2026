import * as THREE from "three";
import type { Vec2 } from "@/game/geometry-types";
import { reachAround, type Lobe } from "../island-lobe";
// the ICGC 5 m bare-ground model north of the baked grid, on the same cells, in metres over the scene centre
import HILL_TERRAIN from "./seu-vella-terrain.json";
import { add, prism, type Parts } from "./shapes";

/** How far the hill reaches past the walls on its far side, and how far round the rim (radians either way) it widens into the island. */
const MARGIN = 14;
const SPREAD = 0.45;

/** The esplanade's outline, given in scene metres, in the landmark's own frame. */
export function toFrame(outline: Vec2[], at: Vec2, yaw: number): [number, number][] {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return outline.map(([x, z]) => [(x - at[0]) * c - (z - at[1]) * s, (x - at[0]) * s + (z - at[1]) * c]);
}

/** The walled esplanade the Seu Vella stands on: paving at y = 0 on sandstone retaining walls reaching `sink` down into the hill, and a parapet round its edge. */
export function esplanade(parts: Parts, ring: [number, number][], sink: number) {
  add(parts, "shade", prism(ring, -sink, -0.3));
  add(parts, "paving", prism(ring, -0.3, 0));
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    add(parts, "shade", new THREE.BoxGeometry(len + 0.5, 1.1, 0.6).rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, 0.55, (a[1] + b[1]) / 2));
  });
}

/** How far the hill's ground stays under the esplanade inside its walls, so their foot shows and the paving is never buried. */
const WALL_FOOT = 1;

/**
 * The hill the island grows past its rim to carry the esplanade: its outline widens smoothly out of the rim round the
 * walls and round the `flank` line, and its ground is the ICGC model's, so it carries on from the island's own terrain.
 */
export function hillLobe({ outline, flank, trees, floor }: { outline: Vec2[]; flank: Vec2[]; trees: Vec2[]; floor: number }, radius: number): Lobe {
  const [walls, side] = [reachAround([...outline, outline[0]], radius, MARGIN, SPREAD), reachAround(flank, radius, MARGIN, SPREAD)];
  return { reach: (a) => Math.max(walls(a), side(a)), terrain: HILL_TERRAIN, trees, level: { outline, y: floor - WALL_FOOT } };
}
