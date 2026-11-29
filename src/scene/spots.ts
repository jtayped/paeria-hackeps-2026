import type { SceneGeometry, Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { Footprints, inPolygon, nearWay, rng, terrainSlope } from "./geometry";

/**
 * How the situation camera frames the citizens: its polar angle, its distance in metres, and how far
 * above the citizens it aims, in metres per metre of distance, so a place can show what rises behind them.
 * Spots are picked to be visible from it.
 */
export interface SituationView {
  polar: number;
  distance: number;
  lift: number;
  /** A fixed azimuth; without one the camera takes the clearest azimuth near 0.45 (`bestAzimuth`). */
  azimuth?: number;
}

/** The situation camera of every place not in `VIEWS`, and of every place on narrow screens, whose free strip above the panel is too short for a backdrop. */
export const DEFAULT_VIEW: SituationView = { polar: 0.8, distance: 115, lift: 0 };

/**
 * Situation cameras that differ from the default. Sant Joan: from the south-south-east, looking up the square
 * past the Església de Sant Joan to the slopes of the Seu Vella hill. The whole hill with the tower on top only
 * fits the 20° view from about 600 m back, where the citizens shrink to a few pixels, so the camera stays close
 * and leaves the tower to the overview.
 */
const VIEWS: Record<string, SituationView> = {
  "sant-joan": { azimuth: 0.3, polar: 0.9, distance: 145, lift: 0.11 },
};

export const situationView = (placeId: string): SituationView => VIEWS[placeId] ?? DEFAULT_VIEW;

/** The camera's polar angle once it aims `lift` above the citizens: it looks flatter than `polar`. */
export const liftedPolar = (v: SituationView) => Math.atan2(Math.sin(v.polar), Math.cos(v.polar) - v.lift);

/** Steepest ground a citizen stands on, in rise per metre; the paved square itself rises about 0.06. */
const MAX_SLOPE = 0.15;

/**
 * How far what stands at (x, z) reaches above `ground`, padded so a sightline that grazes it counts as
 * blocked: 2 m over a roof (the figure's head must clear it), half a metre over bare ground.
 */
function reach(foot: Footprints, x: number, z: number, ground: number): number {
  const b = foot.at(x, z);
  return b ? foot.base(b) + b.heightM + 2 - ground : terrainAt(foot.terrain, x, z) + 0.5 - ground;
}

/** True when no building or hillside rises above the sightline between the point and a camera at (`azimuth`, `polar`). */
export function inSight(foot: Footprints, x: number, z: number, azimuth: number, polar: number): boolean {
  const slope = Math.tan(Math.PI / 2 - polar);
  const [sx, sz] = [Math.sin(azimuth), Math.cos(azimuth)];
  const ground = terrainAt(foot.terrain, x, z);
  for (const w of [-1.8, 0, 1.8])
    for (let d = 1; d < 70; d += 1) if (reach(foot, x + sx * d + sz * w, z + sz * d - sx * w, ground) > slope * d) return false;
  return true;
}

/** How far the camera may swing either side of `azimuth`, up to `max` radians each way, with the whole group still in sight: [left, right] offsets. */
export function orbitArc(foot: Footprints, spots: Vec2[], azimuth: number, polar: number, max = 0.6): [number, number] {
  const clear = (off: number) => spots.every(([x, z]) => inSight(foot, x, z, azimuth + off, polar));
  let [lo, hi] = [0, 0];
  while (lo > -max && clear(lo - 0.05)) lo -= 0.05;
  while (hi < max && clear(hi + 0.05)) hi += 0.05;
  return [lo, hi];
}

/**
 * Camera azimuth (camera-controls convention: 0 looks from +z toward -z) that keeps buildings
 * out of the line of sight to `target`, preferring angles near `preferred`.
 */
export function bestAzimuth(foot: Footprints, target: Vec2, polar: number, preferred: number): number {
  const slope = Math.tan(Math.PI / 2 - polar);
  const ground = terrainAt(foot.terrain, target[0], target[1]);
  let best = preferred;
  let bestScore = Infinity;
  for (let k = 0; k < 24; k++) {
    const az = preferred + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 12;
    let blocked = 0;
    for (let d = 4; d < 70; d += 2) if (reach(foot, target[0] + Math.sin(az) * d, target[1] + Math.cos(az) * d, ground) > slope * d) blocked++;
    const score = blocked * 10 + Math.abs(az - preferred) * 4;
    if (score < bestScore) [best, bestScore] = [az, score];
  }
  return best;
}

/** Where the citizens gather when the place's centre point falls on a roof or a narrow lane: the nearest open paving. */
export const ANCHORS: Record<string, Vec2> = {
  "carrer-major": [-46, 32],
};

const PAVED = new Set(["pedestrian", "footway", "living_street", "path"]);
const ROADS = new Set(["primary", "secondary", "tertiary", "residential", "primary_link", "service"]);

/**
 * Standing spots for the citizens: close to the centre, on squares or pedestrian ways,
 * on gentle ground clear of buildings and roads, and a few metres apart from each other.
 */
export function findSpots(geom: SceneGeometry, count: number, foot = new Footprints(geom.buildings, geom.terrain), anchor: Vec2 = [0, 0], visible: (x: number, z: number) => boolean = () => true): Vec2[] {
  const paved = geom.areas.filter((a) => a.kind === "square" || a.kind === "pedestrian" || a.kind === "playground" || a.kind === "park");
  const candidates: { p: Vec2; score: number }[] = [];
  for (let x = anchor[0] - 45; x <= anchor[0] + 45; x += 1.5)
    for (let z = anchor[1] - 45; z <= anchor[1] + 45; z += 1.5) {
      const d = Math.hypot(x - anchor[0], z - anchor[1]);
      if (d > 45 || !foot.free(x, z, 3) || terrainSlope(geom.terrain, x, z) > MAX_SLOPE || !visible(x, z)) continue;
      if (nearWay(x, z, geom.ways, ROADS, 1)) continue;
      const onPaving = paved.some((a) => inPolygon(x, z, a.outer, a.holes)) || nearWay(x, z, geom.ways, PAVED, 1);
      candidates.push({ p: [x, z], score: d + (onPaving ? 0 : 25) });
    }
  candidates.sort((a, b) => a.score - b.score);
  let spots: Vec2[] = [];
  // tight places get closer spacing rather than spots behind walls
  for (const gap of [7, 5.5, 4.2]) {
    spots = [];
    for (const c of candidates) {
      if (spots.length === count) break;
      if (spots.every((s) => Math.hypot(s[0] - c.p[0], s[1] - c.p[1]) >= gap)) spots.push(c.p);
    }
    if (spots.length === count) break;
  }
  while (spots.length < count) spots.push([anchor[0] + spots.length * 4, anchor[1]]);
  return spots;
}

/** How far the citizens in a group stand from its centre: enough that neighbours' satisfaction rings don't overlap. */
export const CIRCLE_RADIUS = 3.8;

/**
 * The citizens standing in a loose circle, as people do when they talk: around the first of `centres` where
 * everyone in it stands clear of buildings and roads, on gentle ground and in view, each nudged a little along
 * and across the circle so it doesn't look drilled.
 */
export function circleAround(geom: SceneGeometry, foot: Footprints, centres: Vec2[], count: number, visible: (x: number, z: number) => boolean, seed: number): Vec2[] {
  const ok = (x: number, z: number) => foot.free(x, z, 1.5) && terrainSlope(geom.terrain, x, z) <= MAX_SLOPE && !nearWay(x, z, geom.ways, ROADS, 0.5) && visible(x, z);
  const rand = rng(seed);
  const jitter = Array.from({ length: count }, () => [rand() - 0.5, rand() - 0.5]);
  const ring = ([cx, cz]: Vec2, turn: number) =>
    jitter.map(([da, dr], i): Vec2 => {
      const a = turn + ((i + da * 0.13) / count) * Math.PI * 2;
      const r = CIRCLE_RADIUS + dr * 0.5;
      return [cx + Math.sin(a) * r, cz + Math.cos(a) * r];
    });
  for (const c of centres)
    for (let k = 0; k < 6; k++) {
      const spots = ring(c, (k / 6) * (Math.PI / 2) + rand() * 0.2);
      if (spots.every(([x, z]) => ok(x, z))) return spots;
    }
  return ring(centres[0], 0);
}
