import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { SceneGeometry, TerrainGeom, Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { useGame } from "@/game/store";
import { env } from "./env";
import { terrainNormal, type Footprints } from "./geometry";
import { softToon } from "./materials";

const dummy = new THREE.Object3D();
const up = new THREE.Vector3(0, 1, 0);
const normal = new THREE.Vector3();
const facingUp = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

export interface LampSpot {
  p: Vec2;
}

/**
 * Places with a corner left without lamps until a lighting measure is built there. The corner sits
 * just behind the citizens as seen from the camera, so it stays in frame.
 */
const DARK_CORNERS: Record<string, { behind: number; r: number }> = {
  "camps-elisis": { behind: 30, r: 22 },
};

/** A lamp every 24 m along the walkable streets near the centre, off the citizens' spots. */
export function placeLamps(geom: SceneGeometry, foot: Footprints, spots: Vec2[]): LampSpot[] {
  const lamps: LampSpot[] = [];
  for (const w of geom.ways) {
    if (!["pedestrian", "footway", "residential", "tertiary", "primary", "secondary", "living_street", "path"].includes(w.kind)) continue;
    for (let i = 1; i < w.points.length; i++) {
      const [ax, az] = w.points[i - 1];
      const [bx, bz] = w.points[i];
      const len = Math.hypot(bx - ax, bz - az);
      for (let s = 6; s < len; s += 24) {
        const off = w.widthM / 2 + 0.6;
        const x = ax + ((bx - ax) * s) / len + (-(bz - az) / len) * off;
        const z = az + ((bz - az) * s) / len + ((bx - ax) / len) * off;
        if (Math.hypot(x, z) > 110 || !foot.free(x, z, 0.8)) continue;
        if (lamps.some((l) => Math.hypot(l.p[0] - x, l.p[1] - z) < 14)) continue;
        if (spots.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3)) continue;
        lamps.push({ p: [x, z] });
      }
    }
  }
  return lamps;
}

/** The place's lamps, minus its dark corner while no lighting measure is built there. */
export function PlaceLamps({ placeId, lamps: all, spots, azimuth, terrain }: { placeId: string; lamps: LampSpot[]; spots: Vec2[]; azimuth: number; terrain: TerrainGeom | undefined }) {
  const lit = useGame((s) => (s.city.measures[placeId] ?? []).some((m) => m === "lighting" || m === "lighting_strong"));
  const lamps = useMemo(() => {
    const dark = DARK_CORNERS[placeId];
    if (!dark || lit) return all;
    const cx = spots.reduce((s, p) => s + p[0], 0) / spots.length - Math.sin(azimuth) * dark.behind;
    const cz = spots.reduce((s, p) => s + p[1], 0) / spots.length - Math.cos(azimuth) * dark.behind;
    return all.filter((l) => Math.hypot(l.p[0] - cx, l.p[1] - cz) > dark.r);
  }, [all, spots, azimuth, placeId, lit]);
  const near = useMemo(() => {
    const cx = spots.reduce((s, p) => s + p[0], 0) / spots.length;
    const cz = spots.reduce((s, p) => s + p[1], 0) / spots.length;
    return [...lamps].sort((a, b) => Math.hypot(a.p[0] - cx, a.p[1] - cz) - Math.hypot(b.p[0] - cx, b.p[1] - cz)).slice(0, 3);
  }, [lamps, spots]);
  return <Lamps lamps={lamps} near={near} terrain={terrain} />;
}

/**
 * Street lamps: dark posts by day; at night warm heads that bloom and a soft pool of light on the ground.
 * Only the few lamps `near` the citizens carry a real light, so the figures get warm light without
 * paying for dozens of point lights.
 */
function Lamps({ lamps, near, terrain }: { lamps: LampSpot[]; near: LampSpot[]; terrain: TerrainGeom | undefined }) {
  const lights = useRef<(THREE.PointLight | null)[]>([]);
  const posts = useRef<THREE.InstancedMesh>(null);
  const heads = useRef<THREE.InstancedMesh>(null);
  const pools = useRef<THREE.InstancedMesh>(null);
  const postGeo = useMemo(() => {
    const pole = new THREE.CylinderGeometry(0.07, 0.1, 4.2, 6).translate(0, 2.1, 0);
    const cap = new THREE.CylinderGeometry(0.28, 0.12, 0.2, 8).translate(0, 4.45, 0);
    return mergeGeometries([pole, cap])!;
  }, []);
  const headMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#e9e1cf", toneMapped: false }), []);
  const poolMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uNight: { value: 0 } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }",
        fragmentShader:
          "uniform float uNight; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.2) * 0.55 * uNight; gl_FragColor = vec4(vec3(1.0, 0.7, 0.4) * a, a); }",
      }),
    [],
  );
  const dayHead = useMemo(() => new THREE.Color("#e9e1cf"), []);
  const nightHead = useMemo(() => new THREE.Color(4, 2.6, 1.3), []);

  useLayoutEffect(() => {
    lamps.forEach((l, i) => {
      const ground = terrainAt(terrain, l.p[0], l.p[1]);
      dummy.position.set(l.p[0], ground, l.p[1]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      posts.current?.setMatrixAt(i, dummy.matrix);
      dummy.position.y = ground + 4.22;
      dummy.updateMatrix();
      heads.current?.setMatrixAt(i, dummy.matrix);
      // the pool lies on the slope under the lamp
      dummy.position.y = ground + 0.15;
      dummy.quaternion.setFromUnitVectors(up, normal.set(...terrainNormal(terrain, l.p[0], l.p[1]))).multiply(facingUp);
      dummy.scale.setScalar(14);
      dummy.updateMatrix();
      pools.current?.setMatrixAt(i, dummy.matrix);
    });
    for (const m of [posts, heads, pools]) {
      if (!m.current) continue;
      m.current.instanceMatrix.needsUpdate = true;
      m.current.computeBoundingSphere();
    }
  }, [lamps, terrain]);

  useFrame(() => {
    headMat.color.lerpColors(dayHead, nightHead, env.night);
    poolMat.uniforms.uNight.value = env.night;
    for (const l of lights.current) if (l) l.intensity = env.night * 90;
  });

  if (!lamps.length) return null;
  return (
    <>
      <instancedMesh key={`p${lamps.length}`} ref={posts} args={[postGeo, undefined, lamps.length]} castShadow material={softToon("#3b5da8")}>
      </instancedMesh>
      <instancedMesh key={`h${lamps.length}`} ref={heads} args={[undefined, headMat, lamps.length]}>
        <sphereGeometry args={[0.2, 10, 8]} />
      </instancedMesh>
      <instancedMesh key={`l${lamps.length}`} ref={pools} args={[undefined, poolMat, lamps.length]} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
      </instancedMesh>
      {[0, 1, 2].map((i) => (
        <pointLight
          key={i}
          ref={(l) => {
            lights.current[i] = l;
          }}
          position={near[i] ? [near[i].p[0], terrainAt(terrain, near[i].p[0], near[i].p[1]) + 4, near[i].p[1]] : [0, -500, 0]}
          color="#ffb46b"
          intensity={0}
          distance={26}
          decay={1.6}
        />
      ))}
    </>
  );
}
