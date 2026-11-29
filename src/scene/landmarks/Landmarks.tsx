import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { Layer } from "../dev/Layer";
import { env } from "../env";
import { buildLandmark } from "./build";
import type { PlacedLandmark } from "./layout";
import { disposeMaterials, makeMaterials, setNight, type Role } from "./materials";

/** The place's hand-modelled landmarks, each in its own dev layer group so a click names it. */
export function Landmarks({ marks }: { marks: PlacedLandmark[] }) {
  const mats = useMemo(makeMaterials, []);
  const built = useMemo(() => marks.map((m) => buildLandmark(m.def, m.sink, m.steps)), [marks]);
  useEffect(() => () => built.forEach((b) => Object.values(b).forEach((g) => g.dispose())), [built]);
  useEffect(() => () => disposeMaterials(mats), [mats]);
  useFrame(() => setNight(mats, env.night));

  return marks.map((m, i) => (
    <Layer key={m.def.name} id="landmarks" name={m.def.name}>
      <group position={[m.def.at[0], m.y, m.def.at[1]]} rotation-y={"yaw" in m.def ? m.def.yaw : 0}>
        {(Object.entries(built[i]) as [Role, THREE.BufferGeometry][]).map(([role, g]) => (
          <mesh key={role} geometry={g} material={mats[role]} castShadow receiveShadow />
        ))}
      </group>
    </Layer>
  ));
}
