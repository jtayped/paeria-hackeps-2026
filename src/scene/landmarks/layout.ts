import type { BuildingGeom, SceneGeometry, Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { buildingBox, floorCount } from "../buildings";
import { groundUnder, inPolygon, segDist } from "../geometry";
import { extendTerrain, islandReach, type Lobe } from "../island-lobe";
import { layLot } from "./boters-lot";
import { DRUM_TOP, furnitureHalf, furnitureTop, stepsOutline, STEPS_TOP } from "./campus";
import { CHURCH_TOP, naveHalf, TERRACE, terraceSpan } from "./church";
import { FRONT_HALF } from "./church-front";
import { EPS_ENTRY, EPS_OUTLINE, EPS_TOP } from "./eps";
import { TOWER } from "./lamp-tower";
import { santJoanFootprint } from "./sant-joan";
import { FOOT, wallFootprint, wallStations } from "./retaining-wall";
import { layBank, REED_ROOT, riverLobe } from "./segre-bank";
import { hillLobe } from "./seu-vella-hill";
import { LIBRARY_ENTRY, LIBRARY_OUTLINE, LIBRARY_TOP } from "./library";
import { PELTON_OUTLINE, PELTON_TOP } from "./pelton";
import { LANDMARKS, type LandmarkDef } from "./table";
import { vinsFootprint } from "./vins";

/** A landmark set on the place's ground. */
export interface PlacedLandmark {
  def: LandmarkDef;
  /** World height of the landmark's own y = 0: the church floor (its terrace), the ground under the tower, the lowest ground round the flan and the walkway, the ground at the top of the escalator, the roof under the dome, the Seu Vella's esplanade. */
  y: number;
  /** How far its walls reach below y, so no side floats over lower ground. */
  sink: number;
  /** Steps from the church terrace down to the square; 0 for the rest. */
  steps: number;
  /** Footprint that keeps citizens, trees and lamps out and blocks the camera's view up to its top; none for a dome on a roof or for the Seu Vella outside the island. */
  obstacle?: BuildingGeom;
}

/** Deepest a dome's drum reaches below the highest roof under it. */
const DOME_REACH = 8;

/** How high the church terrace stands over the square in front of its middle. */
const PLATFORM = 1.2;

/** The scene without the buildings the place's landmarks draw themselves. */
export function withoutReplaced(placeId: string, geom: SceneGeometry): SceneGeometry {
  const ids = new Set((LANDMARKS[placeId] ?? []).flatMap((d) => d.replaces ?? []));
  return ids.size ? { ...geom, buildings: geom.buildings.filter((b) => !ids.has(b.id)) } : geom;
}

/** World point at (u, v) in a frame at `at` turned by `yaw` about y: u along its x axis, v along its z axis. */
export function inFrame(at: Vec2, yaw: number, u: number, v: number): Vec2 {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return [at[0] + u * c + v * s, at[1] - u * s + v * c];
}

const ring = (at: Vec2, r: number, n: number): Vec2[] => Array.from({ length: n }, (_, i) => [at[0] + Math.cos((i / n) * Math.PI * 2) * r, at[1] + Math.sin((i / n) * Math.PI * 2) * r]);

const obstacle = (def: LandmarkDef, outer: Vec2[], base: number, top: number): BuildingGeom => ({ id: `landmark:${def.name}`, outer, holes: [], floors: null, heightM: top - base });

/**
 * The place's landmarks on its ground. `geom` must already be without the buildings they replace, so a dome finds the
 * roof it sits on, and carry the terrain grown by the lobes (`withLobes`), so what stands on them finds its ground.
 */
export function placeLandmarks(placeId: string, geom: SceneGeometry): PlacedLandmark[] {
  const reach = islandReach(geom.radiusM, lobesOf(placeId, geom.radiusM));
  return (LANDMARKS[placeId] ?? []).map((def) => place(def, geom, reach));
}

function place(def: LandmarkDef, geom: SceneGeometry, reach: (a: number) => number): PlacedLandmark {
  const t = geom.terrain;
  switch (def.kind) {
    case "church": {
      const at = (u: number, v: number) => inFrame(def.at, def.yaw, u, v);
      const floor = terrainAt(t, ...at(-TERRACE.depth, 0)) + PLATFORM;
      const [z0, z1] = terraceSpan();
      // enough steps to reach the lowest ground a few metres out from the terrace
      let low = Infinity;
      for (let v = z0; v <= z1; v += 1) low = Math.min(low, terrainAt(t, ...at(-TERRACE.depth - 3, v)));
      const steps = Math.min(24, Math.max(1, Math.ceil((floor - low) / TERRACE.rise)));
      const u0 = -TERRACE.depth - steps * TERRACE.run;
      const hw = Math.max(naveHalf(def.width), FRONT_HALF);
      // terrace and steps in front of the front wall, the church body behind it
      const outer = [at(u0, z0), at(-1, z0), at(-1, -hw), at(def.length, -hw), at(def.length, hw), at(-1, hw), at(-1, z1), at(u0, z1)];
      const base = groundUnder(t, outer);
      return { def, y: floor, sink: floor - base + 0.5, steps, obstacle: obstacle(def, outer, base, floor + CHURCH_TOP) };
    }
    case "lamp-tower": {
      const y = terrainAt(t, ...def.at);
      const base = groundUnder(t, ring(def.at, TOWER.radius + 0.1, 16));
      // the footprint is the balcony's, so nothing grows into it or stands under it
      const outer = ring(def.at, TOWER.balcony, 16);
      return { def, y, sink: y - base + 0.3, steps: 0, obstacle: obstacle(def, outer, groundUnder(t, outer), y + TOWER.top) };
    }
    case "flan":
    case "lift":
    case "escalator":
    case "walkway":
    case "rotunda":
    case "tents":
    case "dressing": {
      // the flan and the walkway start at the lowest ground round them, so uphill their bottom steps sink into the paving;
      // the escalator's y is its top, which stays above every wall it rises past; the rotunda's glazed floor is level with
      // the highest ground round it, so the slope never covers it; a dressing stands on its building's base
      const host = def.kind === "dressing" ? geom.buildings.find((b) => b.id === def.on) : undefined;
      if (def.kind === "dressing" && !host) throw new Error(`${def.name}: building ${def.on} is not in the scene`);
      const hostBox = host && buildingBox(host, geom.radiusM, t);
      const { outline, top } = santJoanFootprint(def);
      const outer = outline.map(([u, v]) => inFrame(def.at, "yaw" in def ? def.yaw : 0, u, v));
      const base = groundUnder(t, outer);
      const y = hostBox
        ? hostBox.base
        : def.kind === "flan" || def.kind === "walkway"
          ? base
          : def.kind === "rotunda"
            ? Math.max(...outer.map((p) => terrainAt(t, ...p)))
            : terrainAt(t, ...(def.kind === "escalator" ? def.to : def.at));
      const placed =
        host && hostBox && def.kind === "dressing" ? { ...def, storeys: { count: floorCount(host), height: hostBox.h / floorCount(host) } } : def.kind === "escalator" ? { ...def, rise: y - terrainAt(t, ...def.at) } : def;
      return { def: placed, y, sink: y - base + 0.3, steps: 0, obstacle: obstacle(def, outer, base, y + (hostBox ? hostBox.h : top)) };
    }
    case "eps": {
      // the floor is the paving at the entrance; the hall on the square side stands on the lower ground
      const outer = EPS_OUTLINE.map(([u, v]) => inFrame(def.at, def.yaw, u, v));
      const y = terrainAt(t, ...inFrame(def.at, def.yaw, ...EPS_ENTRY));
      const base = groundUnder(t, outer);
      return { def, y, sink: y - base + 0.5, steps: 0, obstacle: obstacle(def, outer, base, y + EPS_TOP) };
    }
    case "drum":
    case "bench":
    case "bike-rack": {
      const [hx, hz] = def.kind === "drum" ? [0, 0] : furnitureHalf(def.kind, def.count);
      const outer = def.kind === "drum" ? ring(def.at, def.radius, 24) : [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([u, v]) => inFrame(def.at, def.yaw, u, v));
      const y = terrainAt(t, ...def.at);
      const base = groundUnder(t, outer);
      return { def, y, sink: y - base + 0.3, steps: 0, obstacle: obstacle(def, outer, base, y + (def.kind === "drum" ? DRUM_TOP : furnitureTop(def.kind))) };
    }
    case "library":
    case "steps":
    case "pelton": {
      // the library's floor is the square at its atrium, the steps' the street at their top, the wheel's the lawn under it
      const [outline, top, floor] =
        def.kind === "library" ? [LIBRARY_OUTLINE, LIBRARY_TOP, LIBRARY_ENTRY] : def.kind === "steps" ? [stepsOutline(def.width, def.length), STEPS_TOP, [0, 0] as Vec2] : [PELTON_OUTLINE, PELTON_TOP, [0, 0] as Vec2];
      const outer = outline.map(([u, v]) => inFrame(def.at, def.yaw, u, v));
      const y = terrainAt(t, ...inFrame(def.at, def.yaw, ...floor));
      const base = groundUnder(t, outer);
      return { def, y, sink: y - base + 0.3, steps: 0, obstacle: obstacle(def, outer, base, y + top) };
    }
    case "dome": {
      const rim = Array.from({ length: 24 }, (_, i) => inFrame(def.at, def.yaw, (Math.cos((i / 24) * Math.PI * 2) * def.length) / 2, Math.sin((i / 24) * Math.PI * 2) * def.radius));
      const roofs = rim.flatMap(([x, z]) => {
        const b = geom.buildings.find((g) => inPolygon(x, z, g.outer, g.holes));
        const box = b && buildingBox(b, geom.radiusM, t);
        return box ? [box.base + box.h] : [];
      });
      if (!roofs.length) return { def, y: terrainAt(t, ...def.at), sink: 0.3, steps: 0 };
      // the drum reaches down into the roofs under its rim, but not to a much lower wing it overhangs
      const y = Math.max(...roofs);
      const low = Math.min(...roofs.filter((r) => r > y - DOME_REACH));
      return { def, y, sink: y - low + 0.3, steps: 0 };
    }
    case "frontage":
    case "terrace":
    case "pavilion":
    case "spiral-mound":
    case "stele": {
      // a frontage stands on its building's base, so its balconies line up with the window rows drawn on the wall
      const host = def.kind === "frontage" ? geom.buildings.find((b) => b.id === def.on) : undefined;
      if (def.kind === "frontage" && !host) throw new Error(`${def.name}: building ${def.on} is not in the scene`);
      const hostBox = host && buildingBox(host, geom.radiusM, t);
      const { outline, top } = vinsFootprint(def);
      const outer = outline.map(([u, v]) => inFrame(def.at, def.yaw, u, v));
      const y = hostBox ? hostBox.base : terrainAt(t, ...def.at);
      const base = groundUnder(t, outer);
      const placed = host && hostBox && def.kind === "frontage" ? { ...def, storeys: { count: floorCount(host), height: hostBox.h / floorCount(host) } } : def;
      return { def: placed, y, sink: y - base + 0.3, steps: 0, obstacle: obstacle(def, outer, base, y + (hostBox ? hostBox.h : top)) };
    }
    case "lot": {
      // built in world heights, so y is 0
      const laid = layLot(def, geom);
      return { def: { ...def, laid }, y: 0, sink: -laid.low, steps: 0, obstacle: obstacle(def, def.outline, laid.low, laid.top) };
    }
    case "seu-vella":
      // on the hill past the rim, where nothing else is placed: no footprint
      return { def, y: def.floor, sink: def.floor - groundUnder(t, def.outline) + 1, steps: 0 };
    case "retaining-wall": {
      const roof = (b: BuildingGeom) => {
        const { base, h } = buildingBox(b, geom.radiusM, t);
        return base + h;
      };
      // built in world heights, so y is 0
      // the wall breaks off wherever a building stands in it, from the cap's back to a metre in front of the face, and
      // rises to the upper ground; a lower one is buried in the slope behind the wall
      const boxes = geom.buildings.map((b) => boundsOf(b.outer, 0));
      const stations = wallStations(t, def.line).map((s) => {
        const band = [s.back, (s.back + s.face) / 2, s.face + 1].map((d): Vec2 => [s.p[0] + s.n[0] * d, s.p[1] + s.n[1] * d]);
        const rises = (b: BuildingGeom, i: number) => band.some(([x, z]) => boxes[i](x, z) && inPolygon(x, z, b.outer, b.holes)) && roof(b) > s.top - 1.5;
        return { ...s, open: geom.buildings.some(rises) };
      });
      const outer = wallFootprint(stations);
      const low = Math.min(...stations.filter((s) => !s.open).map((s) => s.low)) - FOOT;
      return { def: { ...def, stations }, y: 0, sink: -low, steps: 0, obstacle: obstacle(def, outer, low, Math.max(...stations.map((s) => s.top)) + 1.2) };
    }
    case "riverbank": {
      const laid = layBank(def, t, reach);
      return { def: { ...def, laid }, y: 0, sink: -Math.min(...laid.reeds.map((r) => r[1] - REED_ROOT), ...laid.piers.map((p) => p[1] - 1)), steps: 0 };
    }
  }
}

/** A circle the overview frames: centre and radius in metres. */
export interface Circle {
  at: Vec2;
  radius: number;
}

/** The scene with its terrain grown by the place's lobes. */
export function withLobes(placeId: string, geom: SceneGeometry): SceneGeometry {
  const lobes = lobesOf(placeId, geom.radiusM);
  return { ...geom, terrain: extendTerrain(geom.terrain, lobes), areas: [...geom.areas, ...lobes.flatMap((l) => l.areas ?? [])] };
}

/** The ground the place's landmarks grow the island by past its rim. */
export function lobesOf(placeId: string, radius: number): Lobe[] {
  return (LANDMARKS[placeId] ?? []).flatMap((d) => (d.kind === "seu-vella" ? [hillLobe(d, radius)] : d.kind === "riverbank" ? [riverLobe(d, radius)] : []));
}

/** The circle round the island's outline, as `reach` gives it at each angle, that the overview frames. */
export function sceneCircle(reach: (a: number) => number): Circle {
  const pts = Array.from({ length: 360 }, (_, i): Vec2 => {
    const a = (i / 180) * Math.PI;
    return [Math.cos(a) * reach(a), Math.sin(a) * reach(a)];
  });
  // the middle of the outline's bounding box, and the farthest point from it
  const at: Vec2 = [(Math.min(...pts.map((p) => p[0])) + Math.max(...pts.map((p) => p[0]))) / 2, (Math.min(...pts.map((p) => p[1])) + Math.max(...pts.map((p) => p[1]))) / 2];
  return { at, radius: Math.max(...pts.map((p) => Math.hypot(p[0] - at[0], p[1] - at[1]))) };
}

/**
 * Whether a point lies within `margin` of a ring's bounding box: a cheap test to run before the polygon ones, which
 * against every footprint and every point are most of the time spent laying out a place.
 */
function boundsOf(ring: Vec2[], margin: number): (x: number, z: number) => boolean {
  const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
  const [x0, x1, z0, z1] = [Math.min(...xs) - margin, Math.max(...xs) + margin, Math.min(...zs) - margin, Math.max(...zs) + margin];
  return (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1;
}

export const obstacles = (marks: PlacedLandmark[]): BuildingGeom[] => marks.flatMap((m) => (m.obstacle ? [m.obstacle] : []));

/** How far passers-by keep from a landmark's footprint; they walk up to 1.2 m either side of their route. */
const WALK_CLEAR = 1.5;

/** Walking routes with every stretch that comes near a landmark cut out, so passers-by never walk through one. */
export function clearOf(lines: Vec2[][], marks: PlacedLandmark[]): Vec2[][] {
  const blocks = obstacles(marks);
  if (!blocks.length) return lines;
  const boxes = blocks.map((b) => boundsOf(b.outer, WALK_CLEAR));
  const blocked = ([x, z]: Vec2) =>
    blocks.some((b, i) => boxes[i](x, z) && (inPolygon(x, z, b.outer, b.holes) || b.outer.some((p, j) => segDist(x, z, b.outer[j ? j - 1 : b.outer.length - 1], p) < WALK_CLEAR)));
  const out: Vec2[][] = [];
  for (const line of lines) {
    let cur: Vec2[] = [];
    // checked every metre, so a segment that only passes through a footprint is cut too
    const dense = line.flatMap((b, i): Vec2[] => {
      if (!i) return [b];
      const a = line[i - 1];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
      return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n]);
    });
    for (const p of [...dense, null]) {
      if (p && !blocked(p)) cur.push(p);
      else {
        if (cur.length > 4) out.push(cur);
        cur = [];
      }
    }
  }
  return out;
}
