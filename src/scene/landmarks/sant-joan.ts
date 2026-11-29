import type { Vec2 } from "@/game/geometry-types";
import { buildDressing, buildTents, DRESS_DEPTH, TENT, TENT_TOP } from "./sant-joan-front";
import { buildFlan, buildLift, FLAN, flanOutline, LIFT } from "./sant-joan-flan";
import { buildEscalator, buildRotunda, buildWalkway, ESCALATOR, ROTUNDA_TOP, WALK } from "./sant-joan-walk";
import type { Built } from "./shapes";
import type { LandmarkDef } from "./table";

/** The pieces of Plaça de Sant Joan round the flan, the lift and the east walkway, and the dressing on its walls. */
export type SantJoanDef = Extract<LandmarkDef, { kind: "flan" | "lift" | "escalator" | "walkway" | "rotunda" | "tents" | "dressing" }>;

const rect = (x0: number, x1: number, z0: number, z1: number): Vec2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** The strip `half` metres either side of the line from a to b, `ends` metres past both ends. */
function strip(a: Vec2, b: Vec2, half: number, ends = 0): Vec2[] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [dx, dz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const [nx, nz] = [-dz * half, dx * half];
  const [a0, b0]: Vec2[] = [[a[0] - dx * ends, a[1] - dz * ends], [b[0] + dx * ends, b[1] + dz * ends]];
  return [[a0[0] + nx, a0[1] + nz], [b0[0] + nx, b0[1] + nz], [b0[0] - nx, b0[1] - nz], [a0[0] - nx, a0[1] - nz]];
}

/** Footprint in the piece's own frame (unturned for the escalator and the walkway, whose points are in world metres) and its height above its base. */
export function santJoanFootprint(def: SantJoanDef): { outline: Vec2[]; top: number } {
  switch (def.kind) {
    case "flan":
      return { outline: flanOutline(def.radius, def.deck), top: def.steps * FLAN.rise + 1.1 };
    case "lift":
      return { outline: rect(-LIFT.half[0], def.bridge, -LIFT.half[1], LIFT.half[1]), top: def.upper + LIFT.roof };
    case "escalator":
      return { outline: strip([0, 0], [def.to[0] - def.at[0], def.to[1] - def.at[1]], ESCALATOR.half, ESCALATOR.landing), top: 1.2 };
    case "walkway": {
      // the stair blocks and the deck as one outline: each side's offset corners, out along one side and back along the other
      const pts = def.path.map(([x, z]): Vec2 => [x - def.at[0], z - def.at[1]]);
      const sides = [0, 1, 2].map((i) => strip(pts[i], pts[i + 1], WALK.half));
      return { outline: [...sides.flatMap((s) => [s[0], s[1]]), ...[...sides].reverse().flatMap((s) => [s[2], s[3]])], top: def.height + 1.2 };
    }
    case "rotunda":
      return { outline: Array.from({ length: 20 }, (_, i): Vec2 => [Math.cos((i / 20) * Math.PI * 2) * (def.radius + 0.6), Math.sin((i / 20) * Math.PI * 2) * (def.radius + 0.6)]), top: ROTUNDA_TOP };
    case "tents":
      return { outline: rect((-def.count * TENT.step) / 2, (def.count * TENT.step) / 2, -TENT.half - 0.3, TENT.half + 0.3), top: TENT_TOP };
    case "dressing":
      return { outline: rect(0, def.length, 0, DRESS_DEPTH), top: 3 };
  }
}

export function buildSantJoan(def: SantJoanDef, sink: number): Built {
  switch (def.kind) {
    case "flan":
      return buildFlan(def.radius, def.steps, def.stair - def.yaw, def.deck, sink);
    case "lift":
      return buildLift(def.upper, def.bridge, sink);
    case "escalator":
      return buildEscalator([def.to[0] - def.at[0], def.to[1] - def.at[1]], def.rise ?? 0, sink);
    case "walkway":
      return buildWalkway(def.path.map(([x, z]): Vec2 => [x - def.at[0], z - def.at[1]]), def.height, sink);
    case "rotunda":
      return buildRotunda(def.radius, def.piers, sink);
    case "tents":
      return buildTents(def.count, sink);
    case "dressing":
      return buildDressing(def.name, def.length, def.style, def.storeys, sink);
  }
}
