import type { CitizenLook } from "@/game/look";

const HEIGHT = { short: 0.93, average: 1, tall: 1.07 };
const AGE_SCALE = { child: 0.68, young: 1, adult: 1, older: 0.92 };
const BUILD = { slim: 0.86, average: 1, broad: 1.16 };
const SHOULDERS = { masc: 1.06, fem: 0.93, neutral: 1 };

/** Where each part of a figure sits, in figure units before `FIGURE_SCALE`; the head of an average adult is at 1.5. */
export interface FigureDims {
  /** Uniform scale for height and age. */
  scale: number;
  /** Torso width factor from the build. */
  width: number;
  hip: number;
  shoulder: number;
  neck: number;
  head: number;
  /** Children get a bigger head for their size. */
  headScale: number;
  armX: number;
  legX: number;
  legR: number;
  /** Distance from the body axis to the front of the chest, where aprons and badges sit. */
  front: number;
  /** Forward lean of the upper body around the hips. */
  stoop: number;
}

/** Torso radius of an average build; the torso geometry is made at this size and scaled by `width`. */
export const TORSO_R = 0.27;
/** Torso depth relative to its width. */
export const TORSO_DEPTH = 0.9;

export function figureDims(body: CitizenLook["body"], seated: boolean): FigureDims {
  const lift = seated ? 0.14 : 0;
  const width = BUILD[body.build];
  const headScale = body.age === "child" ? 1.25 : 1;
  return {
    scale: HEIGHT[body.height] * AGE_SCALE[body.age],
    width,
    hip: 0.5 + lift,
    shoulder: 1.14 + lift,
    neck: 1.34 + lift,
    head: 1.5 + lift + 0.18 * (headScale - 1),
    headScale,
    armX: 0.3 * width * SHOULDERS[body.shape],
    legX: (body.shape === "fem" ? 0.12 : 0.11) * Math.min(width, 1.08),
    legR: 0.085 * (0.5 + width * 0.5),
    front: TORSO_R * width * TORSO_DEPTH,
    stoop: body.age === "older" ? 0.14 : 0,
  };
}
