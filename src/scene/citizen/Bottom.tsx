import * as THREE from "three";
import type { CitizenLook } from "@/game/look";
import { TORSO_DEPTH, type FigureDims } from "./dims";
import { cloth, shade, skinPaint } from "./paint";
import { hemRadius, hemY } from "./Top";

const LEG = new THREE.CapsuleGeometry(1, 0.3 / 0.085, 4, 10);
const HIPS = new THREE.CylinderGeometry(1, 1, 1, 20);
const SKIRT = new THREE.CylinderGeometry(0.8, 1, 1, 18, 1, true);
const CUFF = new THREE.CylinderGeometry(1, 1, 1, 10);

/** Waistband, shown under short tops. Drawn for seated citizens too, where the chair carries the legs. */
export function Hips({ look, d }: { look: CitizenLook; d: FigureDims }) {
  if (look.top.kind === "dress") return null;
  // inside the torso and only just above its hem, so the two never z-fight where they overlap
  const r = d.width * (hemRadius(look.body.shape) - 0.02);
  const [lo, hi] = [d.hip - 0.13, hemY(look.top.kind, d) + 0.02];
  return <mesh geometry={HIPS} position-y={(lo + hi) / 2} scale={[r, hi - lo, r * TORSO_DEPTH]} material={cloth(look.bottom.color)} castShadow />;
}

/** Legs dressed in the bottom (or bare under a dress or skirt), from the hips to the ankles. */
export function Bottom({ look, d }: { look: CitizenLook; d: FigureDims }) {
  const { color } = look.bottom;
  const kind = look.top.kind === "dress" ? "dress" : look.bottom.kind;
  const bare = kind === "dress" || kind === "skirt" || kind === "shorts";
  const legMat = bare ? skinPaint(look.skin) : cloth(color);
  const r = d.legR;
  return (
    <>
      {[-1, 1].map((s) => (
        <group key={s} position-x={s * d.legX}>
          <mesh geometry={LEG} position-y={0.22} scale={[bare ? r * 0.85 : r, r, bare ? r * 0.85 : r]} material={legMat} castShadow />
          {kind === "shorts" && <mesh geometry={CUFF} position-y={0.37} scale={[r * 1.25, 0.18, r * 1.25]} material={cloth(color)} castShadow />}
          {kind === "jeans" && <mesh geometry={CUFF} position-y={0.07} scale={[r * 1.12, 0.05, r * 1.12]} material={shade(color, 1.3)} />}
        </group>
      ))}
      {kind === "skirt" && <mesh geometry={SKIRT} position-y={d.hip - 0.14} scale={[0.3 * d.width, 0.34, 0.27 * d.width]} material={cloth(color)} castShadow />}
    </>
  );
}
