import { CameraControls, CameraControlsImpl } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import type * as THREE from "three";
import { useDev } from "@/game/dev-view";
import type { TerrainGeom, Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { env } from "../env";
import { followNear, sceneUniforms } from "../materials";
import type { Circle } from "../landmarks/layout";
import type { SituationView } from "../spots";

/** Free orbit for inspecting a place: close zoom, low angles, no boundary, and none of the game's framing. */
export function DevCamera({ placeId, spots, radius, azimuth, view, frame, overview, terrain }: { placeId: string; spots: Vec2[]; radius: number; azimuth: number; view: SituationView; frame: Circle; overview: boolean; terrain: TerrainGeom | undefined }) {
  const ref = useRef<CameraControlsImpl>(null);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const [tx, tz] = overview ? frame.at : [spots.reduce((s, p) => s + p[0], 0) / spots.length, spots.reduce((s, p) => s + p[1], 0) / spots.length];
    const [dist, polar, az] = overview ? [frame.radius * 5.2, 0.9, azimuth] : [view.distance, view.polar, azimuth];
    const ty = terrainAt(terrain, tx, tz);
    const aim = overview ? 0 : view.lift * dist;
    c.setLookAt(tx + dist * Math.sin(polar) * Math.sin(az), ty + dist * Math.cos(polar), tz + dist * Math.sin(polar) * Math.cos(az), tx, ty + aim, tz, false);
  }, [placeId, overview, spots, radius, azimuth, view, frame, terrain]);

  useEffect(
    () =>
      useDev.subscribe((s, prev) => {
        if (s.flight && s.flight !== prev.flight) ref.current?.setLookAt(...s.flight.cam, ...s.flight.target, true);
      }),
    [],
  );

  useFrame(() => {
    const c = ref.current;
    if (!c) return;
    // fog distance follows this value; a floor keeps the far side of the island clear when zoomed in close
    env.camDistance = Math.max(c.distance, 150);
    followNear(camera, c.distance, 0.3);
    // no cut-down buildings: what is drawn must match what a click hits
    sceneUniforms.uFocusOn.value = 0;
  });

  return (
    <CameraControls
      ref={ref}
      makeDefault
      smoothTime={0.25}
      minDistance={1.5}
      maxDistance={frame.radius * 6}
      minPolarAngle={0}
      maxPolarAngle={Math.PI / 2 - 0.02}
      dollyToCursor
      mouseButtons={{ left: CameraControlsImpl.ACTION.ROTATE, middle: CameraControlsImpl.ACTION.DOLLY, right: CameraControlsImpl.ACTION.TRUCK, wheel: CameraControlsImpl.ACTION.DOLLY }}
    />
  );
}
