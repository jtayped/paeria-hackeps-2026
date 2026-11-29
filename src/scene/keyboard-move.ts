import type { CameraControlsImpl } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, type RefObject } from "react";
import { useGame } from "@/game/store";
import { noteInput } from "./idle";

const AXES: Record<string, [forward: number, right: number, turn: number]> = {
  KeyW: [1, 0, 0],
  ArrowUp: [1, 0, 0],
  KeyS: [-1, 0, 0],
  ArrowDown: [-1, 0, 0],
  KeyD: [0, 1, 0],
  ArrowRight: [0, 1, 0],
  KeyA: [0, -1, 0],
  ArrowLeft: [0, -1, 0],
  KeyE: [0, 0, 1],
  KeyQ: [0, 0, -1],
};
/** Metres per second per metre of camera distance, so a key press covers the same share of the view at any zoom. */
const SPEED_PER_METRE = 0.6;
const FAST = 2.5;
/** Radians per second. */
const TURN_SPEED = 1.1;
/** Higher is snappier; velocity closes this share of the gap per second, whatever the frame rate. */
const RESPONSE = 7;
const STOPPED = 1e-3;

/** Sums the held keys into a forward, right and turn direction, each in -1..1. */
export function keysToDirection(held: Iterable<string>): [number, number, number] {
  const d: [number, number, number] = [0, 0, 0];
  for (const k of held) AXES[k]?.forEach((v, i) => (d[i] += v));
  return d.map((v) => Math.max(-1, Math.min(1, v))) as [number, number, number];
}

/** Ground speed in metres per second at this camera distance. */
export const groundSpeed = (distance: number, fast: boolean) => distance * SPEED_PER_METRE * (fast ? FAST : 1);

/** Moves a velocity toward its target by an exponential ease, so the result does not depend on the frame length. */
export const easeVelocity = (v: number, target: number, dt: number) => v + (target - v) * (1 - Math.exp(-RESPONSE * dt));

/** Text entry swallows every key; arrows also stay with any other focused element except the canvas, so lists keep scrolling. */
export function typingTarget(el: Element | null, arrow: boolean) {
  if (!el || el === document.body) return false;
  if (el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return true;
  return arrow && el.tagName !== "CANVAS";
}

const touchOnly = () => window.matchMedia("(hover: none) and (pointer: coarse)").matches;

/** WASD and arrow keys move the camera's target over the ground, Q and E turn it around the target, Shift speeds it up. */
export function useKeyboardMove(ref: RefObject<CameraControlsImpl | null>, enabled: boolean) {
  const held = useRef(new Set<string>());
  const fast = useRef(false);
  const vel = useRef([0, 0, 0]);

  useEffect(() => {
    if (!enabled || touchOnly()) return;
    const keys = held.current;
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !(e.code in AXES) || typingTarget(document.activeElement, e.code.startsWith("Arrow"))) return;
      e.preventDefault();
      fast.current = e.shiftKey;
      if (!keys.has(e.code)) useGame.getState().setKeyboardMoved();
      keys.add(e.code);
    };
    const up = (e: KeyboardEvent) => {
      fast.current = e.shiftKey;
      keys.delete(e.code);
    };
    const clear = () => keys.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      keys.clear();
      vel.current = [0, 0, 0];
    };
  }, [enabled]);

  useFrame((_, dt) => {
    const c = ref.current;
    const v = vel.current;
    if (!c || (held.current.size === 0 && v.every((x) => Math.abs(x) < STOPPED))) return;
    const step = Math.min(dt, 0.1);
    const dir = keysToDirection(held.current);
    const speed = groundSpeed(c.distance, fast.current);
    const goal = [dir[0] * speed, dir[1] * speed, dir[2] * TURN_SPEED];
    for (let i = 0; i < 3; i++) v[i] = easeVelocity(v[i], goal[i], step);
    noteInput();
    // camera-controls clamps these moves to the boundary the rig sets
    if (v[0] || v[1]) {
      c.forward(v[0] * step, false);
      c.truck(v[1] * step, 0, false);
    }
    if (v[2]) c.rotate(v[2] * step, 0, false);
  });
}
