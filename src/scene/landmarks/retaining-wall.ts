import * as THREE from "three";
import type { TerrainGeom, Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { dense } from "../island-lobe";
import { add, merge, type Built, type Parts } from "./shapes";

/**
 * One station along a retaining wall: the point on its line, the unit normal toward the lower side, the upper
 * ground's height `top` and the lower ground's `low`, and how far the cap starts behind the line (`back`, negative)
 * and how far in front of it the face stands (`face`).
 */
export interface WallStation {
  p: Vec2;
  n: Vec2;
  top: number;
  low: number;
  back: number;
  face: number;
  /** A building stands against the wall here, so the wall is left out and the building's own wall holds the slope. */
  open?: boolean;
}

/** What crowns the wall: a balustrade with piers along a street, or a plain fortress parapet. */
export type WallTop = "balustrade" | "parapet";

/** Ground steeper than this (rise per metre) belongs to the scarp the wall replaces. */
const STEEP = 0.35;
/** How far either side of the mapped line the scarp is looked for. */
const SEARCH = 9;
/** Most a scarp is followed up behind and down in front of its steepest point; on a steep hillside the slope goes on past both. */
const UP = 6;
const DOWN = 4;
const PARAPET = 1.1;
/** How far the face reaches below the lower ground, so its foot never shows a gap. */
export const FOOT = 0.6;

/**
 * Stations every 2 m along `line`. The terrain model holds a sheer wall as a scarp a cell or two wide, which draws
 * as a sawtooth slope; each station finds that scarp across the line, so the face can stand at its foot and a cap
 * at the upper ground's height can cover it.
 */
export function wallStations(t: TerrainGeom | undefined, line: Vec2[]): WallStation[] {
  const pts = dense(line, 2, false);
  const raw = pts.map((p, i) => {
    const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let n: Vec2 = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    const h = (d: number) => terrainAt(t, p[0] + n[0] * d, p[1] + n[1] * d);
    if (h(SEARCH) > h(-SEARCH)) n = [-n[0], -n[1]];
    const drop = (d: number) => (h(d - 0.5) - h(d + 0.5)) / 1;
    let steepest = 0;
    for (let d = -SEARCH + 1; d <= SEARCH - 1; d += 0.5) if (drop(d) > drop(steepest)) steepest = d;
    let [back, face] = [steepest, steepest];
    if (drop(steepest) > STEEP) {
      while (back > Math.max(-SEARCH, steepest - UP) && drop(back - 0.5) > STEEP) back -= 0.5;
      while (face < Math.min(SEARCH, steepest + DOWN) && drop(face + 0.5) > STEEP) face += 0.5;
    }
    return { p, n, back: back - 0.5, face: face + 0.5, top: 0, low: 0 };
  });
  // smoothed along the wall, so the face runs straight where the model's scarp wobbles from cell to cell
  const smooth = (k: "back" | "face", i: number) => {
    const win = raw.slice(Math.max(0, i - 3), i + 4);
    return win.reduce((s, r) => s + r[k], 0) / win.length;
  };
  return raw.map((r, i) => {
    const [back, face] = [Math.min(-0.5, smooth("back", i)), Math.max(0.5, smooth("face", i))];
    const at = (d: number) => terrainAt(t, r.p[0] + r.n[0] * d, r.p[1] + r.n[1] * d);
    return { ...r, back, face, top: at(back), low: Math.min(at(face), at(face + 1)) };
  });
}

/** The ground the wall and its cap cover, for keeping props and walkers off it. */
export function wallFootprint(st: WallStation[]): Vec2[] {
  const off = (s: WallStation, d: number): Vec2 => [s.p[0] + s.n[0] * d, s.p[1] + s.n[1] * d];
  return [...st.map((s) => off(s, s.face + 0.8)), ...st.map((s) => off(s, s.back - 0.3)).reverse()];
}

type V3 = [number, number, number];

/** A quad from four corners in order round its edge, wound to face along `n`. */
function quad(parts: Parts, role: "stone" | "paving" | "trim" | "shade", c: V3[], n: V3) {
  const [a, b, d] = [new THREE.Vector3(...c[0]), new THREE.Vector3(...c[1]), new THREE.Vector3(...c[2])];
  const facing = b.clone().sub(a).cross(d.clone().sub(a)).dot(new THREE.Vector3(...n)) >= 0;
  const order = facing ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(order.flatMap((i) => c[i]), 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(order.flatMap(() => n), 3));
  add(parts, role, g);
}

/**
 * A sheer stone wall along the stations, in world metres less `at`: the face from under the lower ground up to a
 * parapet, and a paved cap over the scarp at the upper ground's height. A balustrade gets piers every few metres.
 * The wall breaks off at open stations.
 */
export function buildRetainingWall(st: WallStation[], at: Vec2, top: WallTop): Built {
  const parts: Parts = {};
  const P = (s: WallStation, d: number, y: number): V3 => [s.p[0] + s.n[0] * d - at[0], y, s.p[1] + s.n[1] * d - at[1]];
  const capRole = top === "balustrade" ? "paving" : "shade";
  for (let i = 1; i < st.length; i++) {
    const [s, e] = [st[i - 1], st[i]];
    if (s.open || e.open) continue;
    const out: V3 = [(s.n[0] + e.n[0]) / 2, 0, (s.n[1] + e.n[1]) / 2];
    const [sTop, eTop] = [s.top + PARAPET, e.top + PARAPET];
    quad(parts, "stone", [P(s, s.face, s.low - FOOT), P(e, e.face, e.low - FOOT), P(e, e.face, eTop), P(s, s.face, sTop)], out);
    quad(parts, capRole, [P(s, s.back, s.top + 0.05), P(e, e.back, e.top + 0.05), P(e, e.face - 0.45, e.top + 0.05), P(s, s.face - 0.45, s.top + 0.05)], [0, 1, 0]);
    quad(parts, "stone", [P(s, s.face - 0.45, s.top), P(e, e.face - 0.45, e.top), P(e, e.face - 0.45, eTop), P(s, s.face - 0.45, sTop)], [-out[0], 0, -out[2]]);
    quad(parts, "trim", [P(s, s.face + 0.08, sTop + 0.12), P(e, e.face + 0.08, eTop + 0.12), P(e, e.face - 0.53, eTop + 0.12), P(s, s.face - 0.53, sTop + 0.12)], [0, 1, 0]);
    for (const d of [0.08, -0.53]) quad(parts, "trim", [P(s, s.face + d, sTop), P(e, e.face + d, eTop), P(e, e.face + d, eTop + 0.12), P(s, s.face + d, sTop + 0.12)], d > 0 ? out : [-out[0], 0, -out[2]]);
    if (top === "balustrade" && i % 3 === 0) {
      const [x, , z] = P(e, e.face - 0.22, 0);
      add(parts, "trim", new THREE.BoxGeometry(0.75, PARAPET + 0.45, 0.75).translate(x, e.top + (PARAPET + 0.45) / 2, z));
    }
  }
  // the ends of each stretch of wall, from its foot up to the cap
  const ends = st.flatMap((s, i): [WallStation, number][] => (s.open ? [] : [...(i === 0 || st[i - 1].open ? [[s, -1] as [WallStation, number]] : []), ...(i === st.length - 1 || st[i + 1].open ? [[s, 1] as [WallStation, number]] : [])]));
  for (const [s, sign] of ends) {
    const along: V3 = [s.n[1] * sign, 0, -s.n[0] * sign];
    quad(parts, "stone", [P(s, s.back, s.top), P(s, s.face, s.low - FOOT), P(s, s.face, s.top + PARAPET), P(s, s.back, s.top + 0.05)], along);
  }
  return merge(parts);
}
