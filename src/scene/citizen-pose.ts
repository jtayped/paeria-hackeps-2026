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
  toCenter: number;
}

/** Where a citizen faces. */
export function targetYaw({ mood, phase, t, open, toCam, toCenter }: PoseInput): number {
  let yaw = toCam;
  if (phase === "waiting") yaw = toCenter;
  if (phase === "menu" || phase === "report") yaw = toCam + Math.sin(t * 0.3) * 0.6;
  if (mood === "annoyed" && !open) yaw = toCam + 1.9;
  if (mood === "uneasy" && !open) yaw = toCam + Math.sin(t * 0.9) * 0.5;
  return yaw;
}

/** Body language for a mood. Arm angles are [x (forward), z (outward)] for the left and right arm. */
export function pose({ mood, phase, t, seated, open, motion: m }: PoseInput) {
  let hop = 0;
  let lean = 0;
  let sway = 0;
  let roll = 0;
  let headYaw = Math.sin(t * 0.4) * 0.15;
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
  if (open) headYaw = 0;
  if (open && mood === "angry") lean = 0.28;
  return { hop, lean, sway, roll, headYaw, aL, aR };
}
