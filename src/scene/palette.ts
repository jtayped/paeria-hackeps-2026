import * as THREE from "three";

/** Scales a colour's saturation, for taming big flat surfaces so the citizens' full colours read first. */
export function tone(hex: string, sat: number) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  return "#" + c.setHSL(hsl.h, hsl.s * sat, hsl.l).getHexString();
}

/** Saturation left on walls, roofs and ground. */
const CALM = 0.86;
const calm = (c: string) => tone(c, CALM);

export const PALETTE = {
  walls: ["#fefcfb", "#fff3c4", "#ffd9c2", "#ffd0d0", "#d6eafb", "#c9f0e6", "#fefcfb", "#f6efe4"].map(calm),
  /** Terracotta leaning orange: the brand orange reads as a flat sheet over a whole roof. */
  roof: ["#ee8a5e", "#e57b52", "#f29b6f", "#dc7550"].map(calm),
  roofFlat: ["#ebe8e3", "#e0ddd7", "#e8e6e1", "#efede7"],
  glass: tone("#5874b8", 0.85),
  ground: "#fbeedd",
  plinth: "#3b5da8",
  road: calm("#b9c2cf"),
  footway: "#fbf5ec",
  paving: "#fdf3e6",
  park: calm("#7fdcb9"),
  grass: calm("#8fe3c2"),
  playground: calm("#ffe57a"),
  water: calm("#94cbf5"),
  path: calm("#f6e8cc"),
  /** Bare earth on the steep hillsides. */
  slope: calm("#efc48d"),
};
