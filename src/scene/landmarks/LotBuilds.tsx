import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import type * as THREE from "three";
import { useGame } from "@/game/store";
import { Layer } from "../dev/Layer";
import { env } from "../env";
import type { PlacedLandmark } from "./layout";
import { buildLotUse, lotUse } from "./lot-builds";
import { LotCats } from "./lot-cats";
import { disposeMaterials, makeMaterials, setNight, type Role } from "./materials";

/** What stands on the place's vacant lot, if it has one, for the measures built there. */
export function LotBuilds({ placeId, marks }: { placeId: string; marks: PlacedLandmark[] }) {
  const lot = marks.find((m) => m.def.kind === "lot")?.def;
  const use = useGame((s) => lotUse(s.city.measures[placeId] ?? []));
  const mats = useMemo(makeMaterials, []);
  const built = useMemo(() => (lot?.kind === "lot" ? buildLotUse(lot, use) : {}), [lot, use]);
  useEffect(() => () => Object.values(built).forEach((g) => g.dispose()), [built]);
  useEffect(() => () => disposeMaterials(mats), [mats]);
  useFrame(() => setNight(mats, env.night));
  if (!lot) return null;

  return (
    <Layer id="landmarks" name={`${lot.name}: ${use}`}>
      <group position={[lot.at[0], 0, lot.at[1]]}>
        {(Object.entries(built) as [Role, THREE.BufferGeometry][]).map(([role, g]) => (
          <mesh key={role} geometry={g} material={mats[role]} castShadow receiveShadow />
        ))}
        {lot.kind === "lot" && <LotCats placeId={placeId} lot={lot} />}
      </group>
    </Layer>
  );
}
