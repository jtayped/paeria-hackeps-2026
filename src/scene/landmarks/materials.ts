import type * as THREE from "three";
import { makeSoftToon, softToon } from "../materials";
import { PALETTE, tone } from "../palette";

/** What a piece of a landmark is made of; each role gets one material. */
export type Role =
  | "stone"
  | "shade"
  | "accent"
  | "trim"
  | "roof"
  | "glass"
  | "dark"
  | "door"
  | "shaft"
  | "concrete"
  | "brick"
  | "iron"
  | "globe"
  | "white"
  | "green"
  | "blue"
  | "bronze"
  | "dome"
  | "slate"
  | "solar"
  | "paving"
  | "garden"
  | "corten"
  | "yellow"
  | "orange"
  | "lit"
  | "banner"
  | "neon-red"
  | "neon-yellow"
  | "neon-teal"
  | "neon-blue"
  | "pane"
  | "wood"
  | "soil";

export const ROLES: Role[] = ["stone", "shade", "accent", "trim", "roof", "glass", "dark", "door", "shaft", "concrete", "brick", "iron", "globe", "white", "green", "blue", "bronze", "dome", "slate", "solar", "paving", "garden", "corten", "yellow", "orange", "lit", "banner", "neon-red", "neon-yellow", "neon-teal", "neon-blue", "pane", "wood", "soil"];

/** Large surfaces get the same saturation as the walls around them, so the citizens' colours still read first. */
const calm = (c: string) => tone(c, 0.86);

/** Brand-palette colours per role: warm sandstone church, clay roof, red door, the lamp tower's teal, white and navy tiles, the campus's dark metal cladding and solar panels, the bars' awnings, interiors and neon signs, the orange-red HackEPS banner at the EPS, the pale teal of the lift's glass and the square's parapets, the lot's timber and earth. */
const COLOR: Record<Role, string> = {
  stone: calm("#ffe6b8"),
  shade: calm("#f2cf96"),
  accent: calm("#ffd59a"),
  trim: calm("#fff6e0"),
  roof: PALETTE.roof[0],
  glass: "#3b5da8",
  dark: "#2f2f2f",
  door: "#e94447",
  shaft: "#efe6d4",
  concrete: "#c9c5ba",
  brick: calm("#f2c9a8"),
  iron: "#2f2f2f",
  globe: "#fdfbf2",
  white: "#fefcfb",
  green: "#03c8aa",
  blue: "#3b5da8",
  bronze: "#8a7b52",
  dome: calm("#d8e8c8"),
  slate: calm("#8c8a80"),
  solar: "#33476f",
  paving: PALETTE.paving,
  garden: PALETTE.grass,
  corten: calm("#c8643c"),
  yellow: "#ffe245",
  orange: "#ff7430",
  lit: "#5b4650",
  banner: "#e0502e",
  "neon-red": "#e94447",
  "neon-yellow": "#ffe245",
  "neon-teal": "#03c8aa",
  "neon-blue": "#3b5da8",
  pane: calm("#a9dcd2"),
  wood: calm("#b98a5e"),
  soil: calm("#7a5a44"),
};

/** Glow colour and its strength by day and at full night: the tower's globes and the church windows light up, the church stone takes a warm floodlit wash, bar interiors glow amber and their signs burn neon. */
const GLOW: Partial<Record<Role, [string, number, number]>> = {
  globe: ["#ffe2b0", 0.15, 3],
  glass: ["#ffe245", 0, 1],
  stone: ["#ffb070", 0, 0.2],
  accent: ["#ffb070", 0, 0.2],
  trim: ["#ffb070", 0, 0.2],
  lit: ["#ffa04a", 0.05, 1.4],
  banner: ["#ff6a3d", 0, 0.12],
  "neon-red": ["#ff4d6a", 0.25, 3],
  "neon-yellow": ["#ffd23a", 0.25, 2.6],
  "neon-teal": ["#2bffd9", 0.25, 2.6],
  "neon-blue": ["#7f9bff", 0.25, 3],
};

export type Materials = Record<Role, THREE.MeshToonMaterial>;

/**
 * Every landmark material is picked here, with the scene's soft-toon shading. Roles that glow at night
 * get their own material, since their emissive changes per frame; the rest share the scene's `softToon`.
 */
export function makeMaterials(): Materials {
  return Object.fromEntries(
    ROLES.map((r) => {
      const glow = GLOW[r];
      return [r, glow ? makeSoftToon(COLOR[r], { emissive: glow[0], emissiveIntensity: glow[1] }) : softToon(COLOR[r])];
    }),
  ) as Materials;
}

/** Frees the materials `makeMaterials` made for this owner, leaving the shared ones alone. */
export function disposeMaterials(mats: Materials) {
  for (const r of Object.keys(GLOW) as Role[]) mats[r].dispose();
}

/** Fades the glow between day and night (0 day, 1 night). */
export function setNight(mats: Materials, night: number) {
  for (const [role, [, day, full]] of Object.entries(GLOW) as [Role, [string, number, number]][]) mats[role].emissiveIntensity = day + (full - day) * night;
}
