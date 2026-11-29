import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TerrainGeom, Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { env } from "./env";
import { rng } from "./geometry";
import { softToon } from "./materials";

const dummy = new THREE.Object3D();

const PER_FLOCK = 7;
const PIGEON_SCALE = 1.5;

/** Pigeons pecking on the paving; a click nearby sends the flock up and around before it lands again. */
export function Pigeons({ flocks, terrain }: { flocks: Vec2[]; terrain: TerrainGeom | undefined }) {
  const bodies = useRef<THREE.InstancedMesh>(null);
  const wings = useRef<THREE.InstancedMesh>(null);
  const bodyGeo = useMemo(() => {
    const b = new THREE.SphereGeometry(1, 10, 8).scale(0.13, 0.11, 0.2).translate(0, 0.14, 0);
    const h = new THREE.SphereGeometry(0.07, 8, 6).translate(0, 0.26, 0.15);
    const tail = new THREE.ConeGeometry(0.06, 0.14, 4).rotateX(-Math.PI / 2 - 0.3).translate(0, 0.16, -0.22);
    return mergeGeometries([b, h, tail])!;
  }, []);
  const wingGeo = useMemo(() => {
    // a shallow V: flipping its y scale flaps both wings at once
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.1, -0.32, 0.12, 0, 0, 0, -0.1, 0, 0, 0.1, 0, 0, -0.1, 0.32, 0.12, 0], 3));
    g.computeVertexNormals();
    return g.translate(0, 0.18, 0);
  }, []);
  const birds = useMemo(() => {
    const rand = rng(0.71);
    return flocks.flatMap((f) =>
      Array.from({ length: PER_FLOCK }, () => {
        const a = rand() * Math.PI * 2;
        const r = 0.6 + rand() * 2.4;
        return { home: [f[0] + Math.cos(a) * r, f[1] + Math.sin(a) * r] as Vec2, yaw: rand() * 6.28, flyAt: -99, dir: [0, 0] as Vec2, seed: rand() * 10, rand };
      }),
    );
  }, [flocks]);

  useLayoutEffect(() => {
    env.scatter = (p) => {
      const now = performance.now() / 1000;
      for (const b of birds) {
        const d = Math.hypot(b.home[0] - p[0], b.home[1] - p[1]);
        if (d > 12 || now - b.flyAt < 6) continue;
        const ang = Math.atan2(b.home[1] - p[1], b.home[0] - p[0]) + (b.rand() - 0.5) * 1.2;
        b.dir = [Math.cos(ang), Math.sin(ang)];
        b.flyAt = now + b.rand() * 0.25;
      }
    };
    return () => {
      env.scatter = null;
    };
  }, [birds]);

  useFrame((state) => {
    if (!bodies.current || !wings.current) return;
    const now = performance.now() / 1000;
    const tc = state.clock.elapsedTime;
    birds.forEach((b, i) => {
      const t = now - b.flyAt;
      let x = b.home[0];
      let z = b.home[1];
      let y = 0;
      let yaw = b.yaw + Math.sin(tc * 0.5 + b.seed) * 0.6;
      let flap = 0.25;
      let pitch = Math.max(0, Math.sin(tc * 3 + b.seed * 3)) ** 8 * 0.5;
      if (t > 0 && t < 6) {
        // out and up for 2.5 s, circle back, glide down to the same spot
        const outT = Math.min(t, 2.5) / 2.5;
        const back = THREE.MathUtils.smoothstep(t, 2.5, 6);
        const reach = 14 * Math.sin(outT * Math.PI * 0.5) * (1 - back);
        x += b.dir[0] * reach + Math.sin(t * 1.3) * 2 * (1 - back);
        z += b.dir[1] * reach;
        y = 9 * Math.sin(Math.min(1, t / 2) * Math.PI * 0.5) * (1 - back);
        yaw = back > 0.01 ? Math.atan2(-b.dir[0], -b.dir[1]) : Math.atan2(b.dir[0], b.dir[1]);
        flap = Math.sin(now * 28 + b.seed) * (back > 0.85 ? 0.3 : 1);
        pitch = 0;
      }
      dummy.position.set(x, terrainAt(terrain, x, z) + y, z);
      dummy.rotation.set(pitch, yaw, 0);
      dummy.scale.setScalar(PIGEON_SCALE);
      dummy.updateMatrix();
      bodies.current!.setMatrixAt(i, dummy.matrix);
      dummy.scale.set(PIGEON_SCALE * (Math.abs(flap) > 0.3 ? 1 : 0.35), PIGEON_SCALE * flap * 2, PIGEON_SCALE);
      dummy.updateMatrix();
      wings.current!.setMatrixAt(i, dummy.matrix);
    });
    bodies.current.instanceMatrix.needsUpdate = true;
    wings.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh key={`b${birds.length}`} ref={bodies} args={[bodyGeo, undefined, birds.length]} castShadow frustumCulled={false} material={softToon("#8e95a3")}>
      </instancedMesh>
      <instancedMesh key={`w${birds.length}`} ref={wings} args={[wingGeo, undefined, birds.length]} frustumCulled={false} material={softToon("#79808f", { side: THREE.DoubleSide })}>
      </instancedMesh>
    </>
  );
}
