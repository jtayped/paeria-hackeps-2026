import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { env, reducedMotion } from "./env";
import { rng } from "./geometry";
import { makeSoftToon } from "./materials";

/** Flat puffy clouds drifting around the island by day. */
export function Clouds({ radius }: { radius: number }) {
  const group = useRef<THREE.Group>(null);
  const mat = useMemo(() => makeSoftToon("#ffffff", { transparent: true, fog: false, emissive: "#ffffff", emissiveIntensity: 0.35 }), []);
  const clouds = useMemo(() => {
    const rand = rng(0.42);
    return Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 + rand() * 0.5;
      const r = radius * (1.25 + rand() * 0.4);
      const puffs = Array.from({ length: 4 + Math.floor(rand() * 3) }, (_, k) => ({ x: (k - 2) * 7 + rand() * 4, y: rand() * 3, z: rand() * 6 - 3, s: 5 + rand() * 4 }));
      return { pos: [Math.cos(a) * r, 70 + rand() * 50, Math.sin(a) * r] as [number, number, number], puffs, scale: 0.8 + rand() * 0.6 };
    });
  }, [radius]);
  useFrame((_, dt) => {
    if (group.current && !reducedMotion) group.current.rotation.y += dt * 0.004;
    mat.opacity = 1 - env.night * 0.85;
    if (group.current) group.current.visible = mat.opacity > 0.05;
  });
  return (
    <group ref={group}>
      {clouds.map((c, i) => (
        <group key={i} position={c.pos} scale={c.scale}>
          {c.puffs.map((p, k) => (
            <mesh key={k} position={[p.x, p.y, p.z]} scale={[p.s, p.s * 0.7, p.s]} material={mat}>
              <icosahedronGeometry args={[1, 1]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
