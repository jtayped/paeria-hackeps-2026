import type * as THREE from "three";
import type { SceneGeometry, Vec2 } from "@/game/geometry-types";
import { buildBuildings } from "./buildings";
import { buntingStrings } from "./Bunting";
import { Footprints } from "./geometry";
import { buildGround } from "./ground";
import { buildIsland } from "./island";
import { islandReach, type Lobe } from "./island-lobe";
import { clearOf, lobesOf, obstacles, placeLandmarks, sceneCircle, withLobes, withoutReplaced, type Circle, type PlacedLandmark } from "./landmarks/layout";
import { placeLamps, type LampSpot } from "./Lamps";
import { ANCHORS, bestAzimuth, circleAround, findSpots, inSight, orbitArc, situationView, type SituationView } from "./spots";
import { placeTrees, type TreeSpot } from "./Trees";
import { walkways } from "./Walkers";

/** Everything laid out once per place: meshes, where the citizens stand, and where props go around them. */
export interface PlaceLayout {
  /** The scene as drawn: without the Catastro blocks the landmarks replace, on the terrain grown by the lobes. */
  geom: SceneGeometry;
  landmarks: PlacedLandmark[];
  buildings: THREE.BufferGeometry;
  ground: THREE.BufferGeometry;
  island: THREE.BufferGeometry;
  /** The island's outline: its distance from the centre at each angle. */
  reach: (a: number) => number;
  spots: Vec2[];
  flocks: Vec2[];
  trees: TreeSpot[];
  ways: Vec2[][];
  lamps: LampSpot[];
  azimuth: number;
  /** How far the camera swings while reactions load either side of `azimuth`, keeping the citizens in sight. */
  orbit: [number, number];
  view: SituationView;
  /** What the overview frames: the island, and the landmarks that stand outside it. */
  overview: Circle;
  foot: Footprints;
  bunting: [THREE.Vector3, THREE.Vector3][];
}

const cache = new Map<string, PlaceLayout>();

export function layoutPlace(placeId: string, baked: SceneGeometry): PlaceLayout {
  const hit = cache.get(placeId);
  if (hit) return hit;
  const geom = withLobes(placeId, withoutReplaced(placeId, baked));
  const landmarks = placeLandmarks(placeId, geom);
  const lobes = lobesOf(placeId, geom.radiusM);
  const reach = islandReach(geom.radiusM, lobes);
  // landmark footprints count as buildings, so nothing is placed inside one and they block the camera's view like one
  const foot = new Footprints([...geom.buildings, ...obstacles(landmarks)], geom.terrain);
  const anchor = ANCHORS[placeId] ?? [0, 0];
  const view = situationView(placeId);
  const azimuth = view.azimuth ?? bestAzimuth(foot, anchor, view.polar, 0.45);
  const visible = (x: number, z: number) => inSight(foot, x, z, azimuth, view.polar);
  const spotsAll = findSpots(geom, 7, foot, anchor, visible);
  const spots = circleAround(geom, foot, spotsAll, 4, visible, seedOf(placeId));
  const center: Vec2 = [spots.reduce((s, p) => s + p[0], 0) / spots.length, spots.reduce((s, p) => s + p[1], 0) / spots.length];
  const layout: PlaceLayout = {
    geom,
    landmarks,
    buildings: buildBuildings(geom),
    ground: buildGround(geom),
    island: buildIsland(geom, reach),
    reach,
    spots,
    flocks: spotsAll.slice(4).filter((p) => Math.hypot(p[0] - center[0], p[1] - center[1]) > 9),
    trees: [...placeTrees(geom, foot, placeId), ...lobeTrees(lobes, foot)].filter((t) => Math.hypot(center[0] - t.p[0], center[1] - t.p[1]) > 16 && spots.every((p) => Math.hypot(p[0] - t.p[0], p[1] - t.p[1]) > 9)),
    ways: clearOf(walkways(geom), landmarks),
    lamps: placeLamps(geom, foot, spots),
    azimuth,
    orbit: orbitArc(foot, spots, azimuth, view.polar),
    view,
    overview: sceneCircle(reach),
    foot,
    bunting: buntingStrings(foot, center, spots),
  };
  cache.set(placeId, layout);
  return layout;
}

/** A number in [0, 1) that stays the same for a place. */
const seedOf = (placeId: string) => [...placeId].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7) / 9973;

/** The trees the lobes carry past the island's rim, sized and tinted from their order so they stay the same each time. */
const lobeTrees = (lobes: Lobe[], foot: Footprints): TreeSpot[] =>
  lobes
    .flatMap((l) => l.trees ?? [])
    .filter(([x, z]) => foot.free(x, z, 2.5))
    .map((p, i) => ({ p, scale: 0.9 + ((i * 37) % 10) / 25, tint: ((i * 53) % 100) / 100 }));
