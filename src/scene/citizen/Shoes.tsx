import * as THREE from "three";
import type { CitizenLook } from "@/game/look";
import type { FigureDims } from "./dims";
import { cloth, fixed, shade, skinPaint } from "./paint";

const BOX = new THREE.BoxGeometry(1, 1, 1);
const TOE = new THREE.CapsuleGeometry(1, 1, 4, 8);

/** A pair of shoes at the feet. Each kind is its own silhouette so it reads from the game camera. */
export function Shoes({ look, d }: { look: CitizenLook; d: FigureDims }) {
  const { kind, color } = look.shoes;
  const upper = cloth(color);
  const sole = kind === "trainers" ? cloth("white") : fixed("#2a2622");
  return (
    <>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * d.legX, 0, 0.04]}>
          {kind === "trainers" && (
            <>
              <mesh geometry={TOE} position-y={0.06} rotation-x={Math.PI / 2} scale={[0.075, 0.1, 0.06]} material={upper} castShadow />
              <mesh geometry={BOX} position={[0, 0.015, 0.01]} scale={[0.15, 0.03, 0.27]} material={color === "white" ? shade("white", 0.8) : sole} />
            </>
          )}
          {kind === "boots" && (
            <>
              <mesh geometry={BOX} position={[0, 0.09, -0.01]} scale={[0.15, 0.17, 0.2]} material={upper} castShadow />
              <mesh geometry={BOX} position={[0, 0.02, 0.03]} scale={[0.16, 0.04, 0.26]} material={sole} />
            </>
          )}
          {kind === "smart" && (
            <mesh geometry={TOE} position-y={0.04} rotation-x={Math.PI / 2} scale={[0.065, 0.11, 0.04]} material={upper} castShadow />
          )}
          {kind === "sandals" && (
            <>
              <mesh geometry={BOX} position={[0, 0.015, 0.02]} scale={[0.13, 0.03, 0.25]} material={upper} />
              <mesh geometry={TOE} position={[0, 0.055, 0.03]} rotation-x={Math.PI / 2} scale={[0.055, 0.08, 0.035]} material={skinPaint(look.skin)} />
              <mesh geometry={BOX} position={[0, 0.06, 0.06]} scale={[0.14, 0.03, 0.04]} material={upper} />
            </>
          )}
        </group>
      ))}
    </>
  );
}
