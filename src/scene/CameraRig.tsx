import { CameraControls, CameraControlsImpl } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { TerrainGeom, Vec2 } from "@/game/geometry-types";
import type { Circle } from "./landmarks/layout";
import { terrainAt } from "@/game/terrain";
import { angleTo } from "./citizen-pose";
import { env, reducedMotion } from "./env";
import { idleSeconds } from "./idle";
import { useKeyboardMove } from "./keyboard-move";
import { useGame } from "@/game/store";
import { followNear, sceneUniforms } from "./materials";
import { DEFAULT_VIEW, liftedPolar, type SituationView } from "./spots";

/** Narrow screens may frame closer than the desktop distance when the group fits, so the figures stay more than a few pixels tall. */
const NARROW_MIN_DISTANCE = 95;
/** Metres kept clear around the outermost citizen: room for the figure, its ring and its hover card. */
const GROUP_MARGIN = 4;
/** Seconds without input before the camera starts swinging round the group, and before it resumes once the player has stopped it. */
const IDLE_START = 4;
const IDLE_RESUME = 8;
/** Radians per second at the middle of the swing. */
const ORBIT_SPEED = 0.04;
/** How far the camera leans from the group's centre toward the citizen speaking. */
const NUDGE = 0.5;

export function CameraRig({ placeId, spots, radius, azimuth, orbit, view, frame, terrain }: { placeId: string; spots: Vec2[]; radius: number; azimuth: number; orbit: [number, number]; view: SituationView; frame: Circle; terrain: TerrainGeom | undefined }) {
  const ref = useRef<CameraControlsImpl>(null);
  const phase = useGame((s) => s.phase);
  const overview = phase === "menu" || phase === "report";
  const size = useThree((s) => s.size);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const wide = size.width > 900;
  // wide screens keep a fixed offset, so only narrow ones reframe when the overlay changes size
  const inset = useGame((s) => (wide ? "" : `${s.inset.top},${s.inset.left},${s.inset.bottom}`));
  const first = useRef(true);
  /** Focal offset per metre of camera distance, reused when a click refocuses. */
  const offsetRef = useRef<[number, number] | null>(null);
  const swing = useRef({ on: false, phase: 0, stopped: false });
  const speaker = useRef<Vec2 | null>(null);
  const center = useMemo<Vec2>(() => [spots.reduce((s, p) => s + p[0], 0) / spots.length, spots.reduce((s, p) => s + p[1], 0) / spots.length], [spots]);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const animate = !first.current && !reducedMotion;
    first.current = false;
    swing.current.stopped = false;
    const [cx, cz] = center;
    const v = wide ? view : DEFAULT_VIEW;
    let dist = v.distance;
    let offset: [number, number] = [wide ? -0.13 : 0, 0];
    if (overview) {
      dist = frame.radius * 5.2;
      offset = [wide ? -0.08 : 0, 0];
    } else if (!wide) {
      // centre the group in the screen area the overlay leaves free, pulling back until it fits
      const { top, left, bottom } = useGame.getState().inset;
      const perPx = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / size.height;
      const free = Math.min(Math.max(size.width - left, size.width * 0.3), Math.max(size.height - top - bottom, size.height * 0.2));
      const spread = Math.max(...spots.map((p) => Math.hypot(p[0] - cx, p[1] - cz))) + GROUP_MARGIN;
      dist = THREE.MathUtils.clamp((2 * spread) / (perPx * free), NARROW_MIN_DISTANCE, radius * 5.5);
      // camera-controls moves the camera down for a positive y offset
      offset = [-(left / 2) * perPx, ((bottom - top) / 2) * perPx];
    }
    offsetRef.current = overview ? null : offset;
    const [tx, tz, polar, az] = overview ? [...frame.at, 0.92, c.azimuthAngle] : [cx, cz, v.polar, azimuth];
    const ty = terrainAt(terrain, tx, tz);
    const aim = overview ? 0 : v.lift * dist;
    const px = tx + dist * Math.sin(polar) * Math.sin(az);
    const py = ty + dist * Math.cos(polar);
    const pz = tz + dist * Math.sin(polar) * Math.cos(az);
    const [low, high] = terrain ? [Math.min(...terrain.heights), Math.max(...terrain.heights)] : [0, 0];
    c.minDistance = 30;
    c.maxDistance = frame.radius * 5.5;
    c.setBoundary(new THREE.Box3(new THREE.Vector3(-radius * 0.7, low - 5, -radius * 0.7), new THREE.Vector3(radius * 0.7, high + 30, radius * 0.7)));
    c.setLookAt(px, py, pz, tx, ty + aim, tz, animate);
    c.setFocalOffset(offset[0] * dist, offset[1] * dist, 0, animate);
  }, [placeId, overview, spots, center, radius, azimuth, view, frame, wide, size.width, size.height, camera, inset, terrain]);

  useEffect(() => {
    env.focus = (p) => {
      const c = ref.current;
      if (!c) return;
      const dist = Math.min(c.distance, 80);
      c.moveTo(p[0], terrainAt(terrain, p[0], p[1]) + 1.5, p[1], !reducedMotion);
      c.dollyTo(dist, !reducedMotion);
      const offset = offsetRef.current;
      if (offset) c.setFocalOffset(offset[0] * dist, offset[1] * dist, 0, !reducedMotion);
    };
    return () => {
      env.focus = null;
    };
  }, [terrain]);

  useKeyboardMove(ref, !overview);

  useFrame((_, dt) => {
    const c = ref.current;
    if (!c) return;
    env.camDistance = c.distance;
    followNear(camera, c.distance, 5);
    c.getTarget(sceneUniforms.uFocus.value);
    sceneUniforms.uFocusOn.value = THREE.MathUtils.damp(sceneUniforms.uFocusOn.value, overview ? 0 : 1, 3, dt);
    if (reducedMotion) return;
    // after a hidden tab dt is the whole time away; uncapped, the eased rotate spins through all of it
    const step = Math.min(dt, 0.1);
    if (overview) {
      c.rotate(step * 0.05, 0, true);
      return;
    }
    if (env.speaker !== speaker.current) {
      speaker.current = env.speaker;
      const [x, z] = env.speaker ? [center[0] + (env.speaker[0] - center[0]) * NUDGE, center[1] + (env.speaker[1] - center[1]) * NUDGE] : center;
      c.moveTo(x, c.getTarget(new THREE.Vector3()).y, z, true);
    }
    // swing back and forth across the arc the group stays in sight from, picking up wherever the camera is
    const s = swing.current;
    const idle = idleSeconds();
    const orbiting = phase === "waiting" || idle > (s.stopped ? IDLE_RESUME : IDLE_START);
    const half = (orbit[1] - orbit[0]) / 2;
    const mid = (orbit[0] + orbit[1]) / 2;
    const rel = angleTo(azimuth, c.azimuthAngle);
    const was = s.on;
    s.on = orbiting && half > 0.1;
    if (was && !s.on && idle < 1) {
      s.stopped = true;
      c.stop();
    }
    if (!s.on) return;
    if (!was) s.phase = Math.asin(THREE.MathUtils.clamp((rel - mid) / half, -1, 1));
    s.phase += (step * ORBIT_SPEED) / half;
    c.rotate(angleTo(rel, mid + half * Math.sin(s.phase)), 0, true);
  });

  return (
    <CameraControls
      ref={ref}
      makeDefault
      smoothTime={0.7}
      minPolarAngle={0.45}
      maxPolarAngle={Math.max(1.1, liftedPolar(view) + 0.02)}
      dollyToCursor
      mouseButtons={{ left: CameraControlsImpl.ACTION.SCREEN_PAN, middle: CameraControlsImpl.ACTION.DOLLY, right: CameraControlsImpl.ACTION.ROTATE, wheel: CameraControlsImpl.ACTION.DOLLY }}
      touches={{ one: CameraControlsImpl.ACTION.TOUCH_SCREEN_PAN, two: CameraControlsImpl.ACTION.TOUCH_DOLLY_ROTATE, three: CameraControlsImpl.ACTION.NONE }}
    />
  );
}
