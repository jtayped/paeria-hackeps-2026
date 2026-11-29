import * as THREE from "three";
import { buildDrum, buildFurniture, buildSteps } from "./campus";
import { buildLot } from "./boters-lot";
import { buildChurch } from "./church";
import { buildEps } from "./eps";
import { buildLampTower } from "./lamp-tower";
import { buildLibrary } from "./library";
import { buildPelton } from "./pelton";
import { buildRetainingWall } from "./retaining-wall";
import { buildRiverbank } from "./segre-bank";
import { buildSeuVella } from "./seu-vella";
import { buildSantJoan } from "./sant-joan";
import { add, merge, type Built, type Parts } from "./shapes";
import type { LandmarkDef } from "./table";
import { buildVins } from "./vins";

/** A landmark's geometry per material role, in its own frame: origin at `at`, y = 0 at its base, unrotated. */
export function buildLandmark(def: LandmarkDef, sink: number, steps: number): Built {
  switch (def.kind) {
    case "church":
      return buildChurch({ length: def.length, width: def.width, sink, steps });
    case "lamp-tower":
      return buildLampTower(sink);
    case "dome":
      return dome(def.radius, def.length, sink);
    case "eps":
      return buildEps(sink);
    case "drum":
      return buildDrum(def.radius, sink);
    case "library":
      return buildLibrary(sink);
    case "steps":
      return buildSteps(def.width, def.length, sink);
    case "pelton":
      return buildPelton(sink);
    case "bench":
    case "bike-rack":
      return buildFurniture(def.kind, def.count, sink);
    case "seu-vella":
      return buildSeuVella(def, sink);
    case "retaining-wall":
      if (!def.stations) throw new Error(`${def.name}: not laid out`);
      return buildRetainingWall(def.stations, def.at, def.top);
    case "riverbank":
      if (!def.laid) throw new Error(`${def.name}: not laid out`);
      return buildRiverbank(def, def.laid);
    case "lot":
      return buildLot(def);
    case "frontage":
    case "terrace":
    case "pavilion":
    case "spiral-mound":
    case "stele":
      return buildVins(def, sink);
    case "flan":
    case "lift":
    case "escalator":
    case "walkway":
    case "rotunda":
    case "tents":
    case "dressing":
      return buildSantJoan(def, sink);
  }
}

/** Oval ribbed dome on a low drum, long along x, with a small lantern on top. The drum reaches `sink` into the roofs under it. */
function dome(r: number, length: number, sink: number): Built {
  const parts: Parts = {};
  const stretch = length / (2 * r);
  add(parts, "shaft", new THREE.CylinderGeometry(r, r, 1.4 + sink, 32).scale(stretch, 1, 1).translate(0, (1.4 - sink) / 2, 0));
  // flat-shaded facets read as the ribs between the dome's panels
  const cap = new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(stretch, 0.8, 1).translate(0, 1.4, 0).toNonIndexed();
  cap.deleteAttribute("normal");
  add(parts, "dome", cap);
  const top = 1.4 + r * 0.8;
  add(parts, "dome", new THREE.CylinderGeometry(0.55, 0.6, 1.1, 12).translate(0, top + 0.4, 0));
  add(parts, "bronze", new THREE.SphereGeometry(0.4, 12, 8).translate(0, top + 1.1, 0));
  return merge(parts);
}
