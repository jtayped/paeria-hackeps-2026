import * as THREE from "three";
import type { CitizenLook } from "@/game/look";
import { cloth, shade } from "./paint";

const DOME = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const BALL = new THREE.SphereGeometry(1, 18, 12);
const DISC = new THREE.CylinderGeometry(1, 1, 1, 16);
const DRAPE = new THREE.CylinderGeometry(0.6, 1, 1, 18, 1, true);
const RIB = new THREE.TorusGeometry(0.228, 0.03, 6, 20);

/** What is worn on the head, of radius 0.22 facing +z. A headscarf frames the face and covers the hair and neck. */
export function Headwear({ headwear }: { headwear: CitizenLook["headwear"] }) {
  const mat = cloth(headwear.color);
  switch (headwear.kind) {
    case "none":
      return null;
    case "cap":
      return (
        <>
          <mesh geometry={DOME} position-y={0.04} scale={[0.232, 0.17, 0.232]} material={mat} />
          <mesh geometry={DISC} position={[0, 0.06, 0.2]} rotation-x={0.12} scale={[0.15, 0.018, 0.13]} material={shade(headwear.color, 0.8)} />
        </>
      );
    case "beanie":
      return (
        <>
          <mesh geometry={DOME} position-y={0.03} scale={[0.235, 0.24, 0.235]} material={mat} />
          <mesh geometry={RIB} position-y={0.045} rotation-x={Math.PI / 2} material={shade(headwear.color, 0.8)} />
          <mesh geometry={BALL} position-y={0.29} scale={0.055} material={shade(headwear.color, 1.3)} />
        </>
      );
    case "headscarf":
      return (
        <>
          <mesh geometry={BALL} position={[0, 0.01, -0.045]} scale={0.25} material={mat} />
          <mesh geometry={DRAPE} position={[0, -0.28, -0.02]} scale={[0.28, 0.2, 0.25]} material={mat} />
        </>
      );
    case "beret":
      return (
        <>
          <mesh geometry={BALL} position={[0.03, 0.16, -0.02]} rotation-z={-0.2} scale={[0.25, 0.08, 0.25]} material={mat} />
          <mesh geometry={DISC} position={[0.0, 0.245, -0.02]} scale={[0.015, 0.03, 0.015]} material={mat} />
        </>
      );
  }
}

/** Headwear that sits on the crown, so short hair under it is not drawn. */
export const coversCrown = (kind: CitizenLook["headwear"]["kind"]) => kind === "cap" || kind === "beanie" || kind === "beret";
