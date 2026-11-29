import * as THREE from "three";
import type { CitizenLook } from "@/game/look";
import { hairPaint } from "./paint";

const CAP = new THREE.SphereGeometry(0.215, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2);
const BALL = new THREE.SphereGeometry(1, 14, 10);
const STRAND = new THREE.CapsuleGeometry(1, 1, 4, 8);
const FIN = new THREE.BoxGeometry(1, 1, 1);

/** Curls around the crown, as [x, y, z] on the head. */
const CURLS: [number, number, number][] = [
  [0, 0.19, 0.02], [0.12, 0.15, 0.08], [-0.12, 0.15, 0.08], [0.16, 0.12, -0.06], [-0.16, 0.12, -0.06], [0, 0.15, -0.14], [0.08, 0.17, -0.06], [-0.08, 0.17, -0.06], [0, 0.14, 0.13],
];

/**
 * Hair on a head of radius 0.22 facing +z. `covered` drops the crown under a cap, beanie or beret and keeps
 * what hangs below it.
 */
export function Hair({ hair, covered }: { hair: CitizenLook["hair"]; covered: boolean }) {
  const mat = hairPaint(hair.color);
  const crown = (s: [number, number, number] = [1.05, 0.8, 1.05], y = 0.06) =>
    !covered && <mesh geometry={CAP} position={[0, y, -0.02]} scale={s} material={mat} />;
  // a shell behind the face, wider than the head at the sides and back
  const bob = <mesh geometry={BALL} position={[0, 0.0, -0.06]} scale={[0.25, 0.25, 0.245]} material={mat} />;

  switch (hair.style) {
    case "bald":
      return null;
    case "buzz":
      // tall enough to clear the crown of the head, or the scalp shows through and it reads as bald
      return crown([1.04, 0.9, 1.04], 0.035);
    case "short":
      return crown();
    case "side_part":
      return (
        <>
          {crown([1.06, 0.84, 1.06])}
          {!covered && <mesh geometry={BALL} position={[0.07, 0.17, 0.06]} scale={[0.15, 0.08, 0.13]} rotation-z={-0.3} material={mat} />}
        </>
      );
    case "curly":
      return (
        <>
          {crown([1.04, 0.75, 1.04])}
          {!covered && CURLS.map((p, i) => <mesh key={i} geometry={BALL} position={p} scale={0.075} material={mat} />)}
        </>
      );
    case "afro":
      return covered ? bob : <mesh geometry={BALL} position={[0, 0.1, -0.05]} scale={[0.32, 0.29, 0.3]} material={mat} />;
    case "bob":
      return (
        <>
          {crown()}
          {bob}
        </>
      );
    case "long":
      return (
        <>
          {crown()}
          {bob}
          <mesh geometry={FIN} position={[0, -0.36, -0.13]} rotation-x={0.08} scale={[0.4, 0.66, 0.1]} material={mat} />
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={FIN} position={[s * 0.19, -0.2, 0.0]} scale={[0.07, 0.4, 0.14]} material={mat} />
          ))}
        </>
      );
    case "ponytail":
      return (
        <>
          {crown()}
          <mesh geometry={STRAND} position={[0, 0.0, -0.26]} rotation-x={0.5} scale={[0.06, 0.18, 0.06]} material={mat} />
        </>
      );
    case "bun":
      return (
        <>
          {crown()}
          <mesh geometry={BALL} position={[0, 0.13, -0.19]} scale={0.1} material={mat} />
        </>
      );
    case "braids":
      return (
        <>
          {crown()}
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={STRAND} position={[s * 0.16, -0.2, -0.08]} rotation-z={s * -0.12} scale={[0.045, 0.2, 0.045]} material={mat} />
          ))}
        </>
      );
    case "mohawk":
      return (
        <>
          {crown([1.01, 0.55, 1.01], 0.03)}
          {!covered && <mesh geometry={FIN} position={[0, 0.2, -0.02]} rotation-x={-0.15} scale={[0.07, 0.14, 0.36]} material={mat} />}
        </>
      );
  }
}
