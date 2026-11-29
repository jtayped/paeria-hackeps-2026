import { useEffect, useMemo } from "react";
import { useDev } from "@/game/dev-view";
import type { TerrainGeom, Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { figureDims } from "../citizen/dims";
import { Figure } from "../citizen/Figure";
import { FIGURE_SCALE } from "../citizen-look";

/**
 * The look being edited in the dev panel, with the camera flown in close. It stands a few metres in front of a
 * pigeon flock's spot: open ground in sight of the camera, with the pigeons behind it rather than at its feet.
 */
export function LookPreview({ spot, azimuth, terrain }: { spot: Vec2; azimuth: number; terrain: TerrainGeom | undefined }) {
  const look = useDev((s) => s.look);
  const open = look !== null;
  const at = useMemo(() => {
    const [x, z] = [spot[0] + Math.sin(azimuth) * 5, spot[1] + Math.cos(azimuth) * 5];
    return [x, terrainAt(terrain, x, z), z] as const;
  }, [spot, azimuth, terrain]);

  useEffect(() => {
    if (!open) return;
    const [x, y, z] = at;
    // lower than the game camera, so the face and the clothes' front read
    const [dist, polar, ty] = [24, 1.1, y + 2.4];
    const out = dist * Math.sin(polar);
    useDev.getState().flyTo({ cam: [x + Math.sin(azimuth) * out, ty + dist * Math.cos(polar), z + Math.cos(azimuth) * out], target: [x, ty, z] });
  }, [open, at, azimuth]);

  if (!look) return null;
  const d = figureDims(look.body, false);
  return (
    <group position={at} rotation-y={azimuth} scale={FIGURE_SCALE * d.scale}>
      <Figure look={look} d={d} />
    </group>
  );
}
