import { Html } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useDev } from "@/game/dev-view";
import type { TerrainGeom } from "@/game/geometry-types";
import { useGame } from "@/game/store";
import { terrainAt, terrainPath } from "@/game/terrain";
import type { PlaceLayout } from "../place-layout";
import { DevCamera } from "./DevCamera";
import { ACCENT } from "./Highlight";
import { LookPreview } from "./LookPreview";
import { Picker } from "./Picker";

const label = "font-heading pointer-events-none rounded-full px-1.5 text-xs font-bold leading-5 shadow-sm";

/** Lines every 10 m across the island, laid on the ground; the two through the centre in the accent colour. */
function Grid({ radius, terrain }: { radius: number; terrain: TerrainGeom | undefined }) {
  const geo = useMemo(() => {
    const pos: number[] = [];
    const col: number[] = [];
    const accent = new THREE.Color(ACCENT);
    const grey = new THREE.Color("#8a8a8a");
    for (let k = -Math.floor(radius / 10) * 10; k < radius; k += 10) {
      const half = Math.sqrt(radius * radius - k * k);
      for (const [a, b] of [[[k, -half], [k, half]], [[-half, k], [half, k]]] as [number, number][][]) {
        const path = terrainPath(terrain, a, b);
        const c = k === 0 ? accent : grey;
        for (let i = 1; i < path.length; i++)
          for (const [x, z] of [path[i - 1], path[i]]) {
            pos.push(x, terrainAt(terrain, x, z) + 0.12, z);
            col.push(c.r, c.g, c.b);
          }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return g;
  }, [radius, terrain]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial vertexColors transparent opacity={0.5} />
    </lineSegments>
  );
}

/** Scene side of the dev view: free camera, picking, pinned notes, a north marker and an optional 10 m grid. */
export default function DevTools({ placeId, layout }: { placeId: string; layout: PlaceLayout }) {
  const overview = useGame((s) => s.phase === "menu");
  const involved = useGame((s) => s.situation().involved);
  const grid = useDev((s) => s.grid);
  const pins = useDev((s) => s.pins[placeId]);
  const R = layout.geom.radiusM;
  const terrain = layout.geom.terrain;

  return (
    <>
      <DevCamera placeId={placeId} spots={layout.spots} radius={R} azimuth={layout.azimuth} view={layout.view} frame={layout.overview} overview={overview} terrain={terrain} />
      <Picker layout={layout} involved={involved} />
      {!overview && <LookPreview spot={layout.flocks[0] ?? layout.spots[0]} azimuth={layout.azimuth} terrain={terrain} />}
      {grid && <Grid radius={R} terrain={terrain} />}
      <Html position={[0, terrainAt(terrain, 0, -R) + 0.5, -R - 4]} center zIndexRange={[10, 0]}>
        <div className={`${label} bg-card text-foreground`}>N</div>
      </Html>
      {pins?.map((pin, i) => (
        <group key={pin.key} position={pin.pick.point}>
          <mesh position-y={0.5} renderOrder={12}>
            <sphereGeometry args={[0.35, 12, 8]} />
            <meshBasicMaterial color={ACCENT} depthTest={false} toneMapped={false} />
          </mesh>
          <Html position={[0, 1.4, 0]} center zIndexRange={[10, 0]}>
            <div className={`${label} bg-primary text-primary-foreground`}>{i + 1}</div>
          </Html>
        </group>
      ))}
    </>
  );
}
