import { Edges } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Picked } from "@/game/dev-view";
import type { SceneGeometry } from "@/game/geometry-types";
import { buildingBox, WALL_SINK } from "../buildings";

export const ACCENT = "#ff7430";

/** Ring size per kind, in metres, sized to the object it marks. */
const RING: Partial<Record<Picked["kind"], number>> = { tree: 2.8, citizen: 1.2, lamp: 0.8, walker: 0.8, pigeon: 0.5, prop: 1 };

/** Marks a hovered (faint) or selected (strong) object: a see-through block for buildings, a ring or dot on the ground otherwise. */
export function Highlight({ pick, geom, strong }: { pick: Picked; geom: SceneGeometry; strong: boolean }) {
  const building = pick.kind === "building" ? geom.buildings.find((b) => b.id === pick.id) : undefined;
  const block = useMemo(() => {
    if (!building) return null;
    const shape = new THREE.Shape(building.outer.map(([x, z]) => new THREE.Vector2(x, -z)));
    shape.holes = building.holes.map((h) => new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
    const { h, base } = buildingBox(building, geom.radiusM, geom.terrain);
    return new THREE.ExtrudeGeometry(shape, { depth: h + WALL_SINK + 0.4, bevelEnabled: false })
      .rotateX(-Math.PI / 2)
      .translate(0, base - WALL_SINK, 0);
  }, [building, geom.radiusM, geom.terrain]);
  useEffect(() => () => block?.dispose(), [block]);

  if (block)
    return (
      <mesh geometry={block} renderOrder={10}>
        <meshBasicMaterial color={ACCENT} transparent opacity={strong ? 0.5 : 0.2} depthTest={false} depthWrite={false} toneMapped={false} />
        <Edges color={strong ? ACCENT : "#ffffff"} renderOrder={11} />
      </mesh>
    );

  const r = RING[pick.kind];
  return (
    <mesh position={[pick.point[0], pick.point[1] + 0.15, pick.point[2]]} rotation-x={-Math.PI / 2} renderOrder={10}>
      {r ? <ringGeometry args={[r * 0.75, r, 48]} /> : <circleGeometry args={[strong ? 0.6 : 0.4, 24]} />}
      <meshBasicMaterial color={strong ? ACCENT : "#ffffff"} transparent opacity={strong ? 0.95 : 0.7} depthTest={false} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
