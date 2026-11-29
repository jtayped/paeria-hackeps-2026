import * as THREE from "three";
import type { CitizenLook } from "@/game/look";
import type { FigureDims } from "./dims";
import { cloth, shade } from "./paint";

const BOX = new THREE.BoxGeometry(1, 1, 1);
const RING = new THREE.TorusGeometry(1, 0.32, 8, 20);

/** What is carried on the body: backpack, shoulder bag and scarf, in the look's accessory colour. */
export function Accessories({ look, d }: { look: CitizenLook; d: FigureDims }) {
  const { items, color } = look.accessories;
  const mat = cloth(color);
  const strap = shade(color, 0.7);
  const back = -d.front - 0.07;
  return (
    <>
      {items.includes("backpack") && (
        <>
          <mesh geometry={BOX} position={[0, d.shoulder - 0.28, back]} scale={[0.36 * d.width, 0.44, 0.17]} material={mat} castShadow />
          <mesh geometry={BOX} position={[0, d.shoulder - 0.4, back - 0.09]} scale={[0.26 * d.width, 0.16, 0.04]} material={strap} />
          {[-1, 1].map((s) => (
            // down the chest from the top of the shoulder, clear of the broadest (masc) torso
            <mesh key={s} geometry={BOX} position={[s * 0.12 * d.width, d.shoulder - 0.08, d.front * 1.1]} rotation-x={-0.2} scale={[0.045, 0.3, 0.02]} material={strap} />
          ))}
        </>
      )}
      {items.includes("bag") && (
        <>
          <mesh geometry={BOX} position={[-(d.armX + 0.04), d.hip + 0.06, 0.02]} scale={[0.09, 0.24, 0.28]} material={mat} castShadow />
          <mesh geometry={BOX} position={[0, d.shoulder - 0.18, d.front + 0.01]} rotation-z={-0.85} scale={[0.035, 0.75 * d.width, 0.02]} material={strap} />
        </>
      )}
      {items.includes("scarf") && (
        <>
          <mesh geometry={RING} position-y={d.neck - 0.06} rotation-x={Math.PI / 2} scale={[0.16, 0.15, 0.2]} material={mat} castShadow />
          <mesh geometry={BOX} position={[0.08, d.neck - 0.28, d.front + 0.02]} rotation-z={0.08} scale={[0.09, 0.32, 0.04]} material={mat} />
        </>
      )}
    </>
  );
}
