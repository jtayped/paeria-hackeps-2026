import type { Vec2 } from "@/game/geometry-types";
import type { Built } from "./shapes";
import type { LandmarkDef } from "./table";
import { buildFrontage, FRONT_DEPTH } from "./vins-front";
import { buildPavilion, buildSpiralMound, buildStele, MOUND_HALF, MOUND_TOP, PAVILION_TOP } from "./vins-square";
import { buildTerrace, TERRACE_TOP, terraceHalf } from "./vins-terrace";

/** The nightlife pieces of Plaça de Ricard Vinyes. */
export type VinsDef = Extract<LandmarkDef, { kind: "frontage" | "terrace" | "pavilion" | "spiral-mound" | "stele" }>;

const rect = (x0: number, x1: number, z0: number, z1: number): Vec2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** Footprint in the piece's own frame and its height above its base; a frontage's is the strip of pavement its awnings cover. */
export function vinsFootprint(def: VinsDef): { outline: Vec2[]; top: number } {
  switch (def.kind) {
    case "frontage":
      return { outline: rect(0, def.length, 0, FRONT_DEPTH), top: 3.2 };
    case "terrace": {
      const [hx, hz] = terraceHalf(def.cols, def.rows);
      return { outline: rect(-hx, hx, -hz, hz), top: TERRACE_TOP };
    }
    case "pavilion":
      return { outline: def.outline, top: PAVILION_TOP };
    case "spiral-mound":
      return { outline: rect(-MOUND_HALF[0], MOUND_HALF[0], -MOUND_HALF[1], MOUND_HALF[1]), top: MOUND_TOP };
    case "stele":
      return { outline: rect(-1.1, 1.1, -1.1, 1.1), top: def.height };
  }
}

export function buildVins(def: VinsDef, sink: number): Built {
  switch (def.kind) {
    case "frontage":
      return buildFrontage(def.name, def.length, def.units, def.storeys, sink);
    case "terrace":
      return buildTerrace(def.name, def.cols, def.rows, sink);
    case "pavilion":
      return buildPavilion(def.outline, sink);
    case "spiral-mound":
      return buildSpiralMound(sink);
    case "stele":
      return buildStele(def.height, sink);
  }
}
