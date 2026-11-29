import type { Vec2 } from "@/game/geometry-types";
import { bellTower } from "./seu-vella-tower";
import { church } from "./seu-vella-church";
import { cloister } from "./seu-vella-cloister";
import { esplanade, toFrame } from "./seu-vella-hill";
import { merge, type Built, type Parts } from "./shapes";

/**
 * The Seu Vella on its walled hilltop, in its own frame: origin at the middle of the cloister garth,
 * u (x) along the church from the cloister to the apses, v (z) across toward the city, y up from the
 * esplanade. The esplanade's retaining walls reach `sink` below it, deep into the hill the island grows round it.
 */
export function buildSeuVella({ at, yaw, outline }: { at: Vec2; yaw: number; outline: Vec2[] }, sink: number): Built {
  const parts: Parts = {};
  esplanade(parts, toFrame(outline, at, yaw), sink);
  cloister(parts);
  bellTower(parts);
  church(parts);
  return merge(parts);
}
