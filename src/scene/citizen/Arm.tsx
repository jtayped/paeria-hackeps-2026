import type { ReactNode, Ref } from "react";
import * as THREE from "three";
import type { CitizenLook } from "@/game/look";
import type { FigureDims } from "./dims";
import { cloth, shade, skinPaint } from "./paint";
import { SLEEVE } from "./Top";

const ARM_LEN = 0.45;
const ARM = new THREE.CapsuleGeometry(0.075, 0.3, 4, 10);
const HAND = new THREE.SphereGeometry(0.07, 10, 8);
const CUFF = new THREE.CylinderGeometry(0.088, 0.088, 0.05, 10);

/** One arm hanging from the shoulder: skin with a sleeve of the top's length, the hand, and whatever it holds. */
export function Arm({ look, d, side, ref, children }: { look: CitizenLook; d: FigureDims; side: -1 | 1; ref?: Ref<THREE.Group>; children?: ReactNode }) {
  const share = SLEEVE[look.top.kind];
  const skin = skinPaint(look.skin);
  const sleeve = cloth(look.top.color);
  return (
    <group ref={ref} position={[side * d.armX, d.shoulder, 0]}>
      {share >= 1 ? (
        <mesh geometry={ARM} position-y={-0.21} material={sleeve} castShadow />
      ) : (
        <>
          <mesh geometry={ARM} position-y={-0.21} material={skin} castShadow />
          <mesh geometry={ARM} position-y={0.015 - (ARM_LEN * share) / 2} scale={[1.18, share, 1.18]} material={sleeve} castShadow />
        </>
      )}
      {look.top.kind === "jumper" && <mesh geometry={CUFF} position-y={-0.36} material={shade(look.top.color, 0.72)} />}
      <mesh geometry={HAND} position-y={-0.42} material={skin} />
      {children}
    </group>
  );
}
