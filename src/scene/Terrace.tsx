import * as THREE from "three";
import type { TerrainGeom, Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import type { Footprints } from "./geometry";
import { softToon } from "./materials";

/** Where a café terrace fits next to `owner`'s spot, on the side away from the group; null if nothing fits. */
export function placeTerrace(spots: Vec2[], owner: number, foot: Footprints): { at: Vec2; yaw: number } | null {
  if (owner < 0) return null;
  const [kx, kz] = spots[owner];
  const cx = spots.reduce((s, p) => s + p[0], 0) / spots.length;
  const cz = spots.reduce((s, p) => s + p[1], 0) / spots.length;
  const away = Math.atan2(kx - cx, kz - cz);
  for (let i = 0; i < 12; i++) {
    const a = away + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 6;
    const p: Vec2 = [kx + Math.sin(a) * 6.5, kz + Math.cos(a) * 6.5];
    if (foot.free(p[0], p[1], 4.5) && spots.every((s) => Math.hypot(s[0] - p[0], s[1] - p[1]) > 5)) return { at: p, yaw: a };
  }
  return null;
}

/** A café terrace: tables, chairs and parasols set out on the paving, each table on the ground where it stands. */
export function Terrace({ at, yaw, terrain }: { at: Vec2; yaw: number; terrain: TerrainGeom | undefined }) {
  const tables = [-3, 0, 3].flatMap((x) => [-1.6, 1.6].map((z) => [x, z] as Vec2));
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const ground = terrainAt(terrain, at[0], at[1]);
  return (
    <group position={[at[0], ground, at[1]]} rotation-y={yaw}>
      {tables.map(([x, z], i) => (
        <group key={i} position={[x, terrainAt(terrain, at[0] + x * c + z * s, at[1] - x * s + z * c) - ground, z]}>
          <mesh position-y={0.75} castShadow material={softToon("#f4efe6")}>
            <cylinderGeometry args={[0.45, 0.45, 0.05, 16]} />
          </mesh>
          <mesh position-y={0.37} material={softToon("#3d3a36")}>
            <cylinderGeometry args={[0.04, 0.04, 0.74, 6]} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.75, 0.45, 0]} castShadow material={softToon("#ff7430")}>
              <boxGeometry args={[0.4, 0.06, 0.4]} />
            </mesh>
          ))}
          {i % 2 === 0 && (
            <>
              <mesh position-y={1.4} material={softToon("#3d3a36")}>
                <cylinderGeometry args={[0.03, 0.03, 1.3, 6]} />
              </mesh>
              <mesh position-y={2.15} castShadow material={softToon(i % 4 === 0 ? "#fefcfb" : "#e94447", { side: THREE.DoubleSide })}>
                <coneGeometry args={[1.5, 0.45, 8, 1, true]} />
              </mesh>
            </>
          )}
        </group>
      ))}
    </group>
  );
}
