import type { Phase } from "@/game/store";
import type { Mood } from "@/game/types";

export function angleTo(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export interface PoseInput {
  mood: Mood | null;
  phase: Phase;
  /** Seconds, offset per citizen so they don't move in step. */
  t: number;
  seated: boolean;
  /** Hovered or pinned: the citizen turns to face the player. */
  open: boolean;
  /** 0 with reduced motion, 1 otherwise. */
  motion: number;
  toCam: number;
  /** Toward the middle of the group's circle. */
  toCenter: number;
  /** This citizen holds the floor. */
  talking: boolean;
  /** Toward whoever else holds the floor; null when nobody else does. */
  toTalker: number | null;
}

/** Where a citizen faces: into the group, turned partly toward whoever talks, the mood played to the group. */
export function targetYaw({ mood, t, open, toCam, toCenter, talking, toTalker, motion: m }: PoseInput): number {
  if (open) return toCam;
  let yaw = toCenter + Math.sin(t * 0.23) * 0.08 * m;
  if (toTalker !== null) yaw += angleTo(toCenter, toTalker) * 0.6;
  if (talking) return yaw;
  if (mood === "annoyed") yaw = toCenter + 1.9;
  if (mood === "uneasy") yaw += Math.sin(t * 0.9) * 0.5 * m;
  return yaw;
}

/** A listener's nod: two short dips of the head every eight seconds or so, 0 the rest of the time. */
const nodAt = (t: number) => {
  const p = (t * 0.12) % 1;
  return p < 0.1 ? (1 - Math.cos((p / 0.1) * Math.PI * 4)) * 0.09 : 0;
};

/** Body language for a mood. Arm angles are [x (forward), z (outward)] for the left and right arm. */
export function pose({ mood, phase, t, seated, open, talking, motion: m }: PoseInput) {
  let hop = 0;
  let lean = 0;
  // weight shifting from foot to foot
  let sway = seated ? 0 : Math.sin(t * 0.5) * 0.035 * m;
  let roll = seated ? 0 : Math.sin(t * 0.5) * 0.025 * m;
  let headYaw = Math.sin(t * 0.4) * 0.15;
  let nod = talking ? Math.sin(t * 3.1) * 0.05 * m : nodAt(t) * m;
  let aL: [number, number] = seated ? [-0.55, -0.15] : [0, -0.08];
  let aR: [number, number] = seated ? [-0.55, 0.15] : [0, 0.08];

  switch (mood) {
    case "delighted":
      hop = Math.max(0, Math.sin(t * 6)) * 0.32 * m;
      aL = [-0.2, -2.5 + Math.sin(t * 6) * 0.2];
      aR = [-0.2, 2.5 - Math.sin(t * 6) * 0.2];
      if (seated) lean = -0.18 - Math.max(0, Math.sin(t * 6)) * 0.12 * m;
      break;
    case "happy":
      sway = Math.sin(t * 1.4) * 0.04 * m;
      aL = seated ? aL : [0.05, -0.25];
      aR = seated ? aR : [0.05, 0.25];
      break;
    case "neutral":
      headYaw = 0;
      sway = roll = 0;
      break;
    case "uneasy":
      sway = Math.sin(t * 1.7) * 0.1 * m;
      roll = Math.sin(t * 1.7) * 0.07 * m;
      headYaw = Math.sin(t * 1.1) * 0.7 * m;
      aL = [-0.35, 0.35];
      aR = [-0.35, -0.35];
      break;
    case "annoyed":
      aL = [-1.25, 0.95];
      aR = [-1.1, -0.95];
      lean = -0.05;
      break;
    case "angry":
      lean = 0.28;
      aR = [-1.5 + Math.sign(Math.sin(t * 7)) * 0.25 * m, 0.2];
      aL = [0.2, -0.45];
      break;
    default:
      if (phase === "waiting") headYaw = Math.sin(t * 0.8) * 0.35 * m;
  }
  // the talker talks with a hand, unless the mood already moves both arms
  if (talking && mood !== "angry" && mood !== "delighted") aR = [-0.95 + Math.sin(t * 2.6) * 0.35 * m, 0.3 + Math.sin(t * 1.3) * 0.15 * m];
  if (open) headYaw = nod = 0;
  if (open && mood === "angry") lean = 0.28;
  return { hop, lean, sway, roll, headYaw, nod, aL, aR };
}
