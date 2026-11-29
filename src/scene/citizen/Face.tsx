import * as THREE from "three";
import { HAIR_COLORS, SKIN_TONES, type CitizenLook } from "@/game/look";
import { blend, cloth, fixed, hairPaint } from "./paint";

const EYE = new THREE.SphereGeometry(0.028, 8, 6);
// lower front of the head: the jaw and chin
const JAW = new THREE.SphereGeometry(1, 16, 8, Math.PI * 0.05, Math.PI * 0.9, Math.PI * 0.57, Math.PI * 0.38);
const CHIN = new THREE.SphereGeometry(1, 16, 6, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.6, Math.PI * 0.32);
const BALL = new THREE.SphereGeometry(1, 10, 8);
const RIM = new THREE.TorusGeometry(0.048, 0.013, 6, 14);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const BAND = new THREE.TorusGeometry(0.235, 0.022, 6, 20, Math.PI);
const CUP = new THREE.CylinderGeometry(0.09, 0.09, 0.07, 14);

const INK = "#2a211d";
const GOLD = "#e3b341";

/** Eyes, facial hair and what is worn on the face and ears, on a head of radius 0.22 facing +z. */
export function Face({ look }: { look: CitizenLook }) {
  const { facial, color } = look.hair;
  const items = look.accessories.items;
  const hair = hairPaint(color);
  const eye = fixed(INK);
  return (
    <>
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={EYE} position={[s * 0.075, 0.03, 0.205]} material={eye} />
      ))}
      {facial === "stubble" && (
        <mesh geometry={CHIN} scale={0.223} material={blend(HAIR_COLORS[color], SKIN_TONES[look.skin], 0.6)} />
      )}
      {facial === "beard" && <mesh geometry={JAW} position={[0, -0.01, 0.01]} scale={[0.232, 0.25, 0.235]} material={hair} />}
      {facial === "moustache" && <mesh geometry={BALL} position={[0, -0.05, 0.205]} scale={[0.07, 0.022, 0.03]} material={hair} />}
      {items.includes("glasses") && (
        <group position={[0, 0.03, 0.222]}>
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={RIM} position-x={s * 0.075} material={eye} />
          ))}
          <mesh geometry={BOX} scale={[0.05, 0.012, 0.012]} material={eye} />
        </group>
      )}
      {items.includes("sunglasses") && (
        <group position={[0, 0.03, 0.218]}>
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={BALL} position-x={s * 0.075} scale={[0.058, 0.04, 0.02]} material={fixed("#17161a")} />
          ))}
          <mesh geometry={BOX} position-y={0.02} scale={[0.22, 0.016, 0.016]} material={fixed("#17161a")} />
        </group>
      )}
      {items.includes("earrings") &&
        [-1, 1].map((s) => <mesh key={s} geometry={BALL} position={[s * 0.215, -0.08, 0.01]} scale={0.032} material={fixed(GOLD)} />)}
      {items.includes("headphones") && (
        <>
          <mesh geometry={BAND} rotation-z={Math.PI / 2} position-y={0.02} material={fixed("#26292f")} />
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={CUP} position={[s * 0.24, -0.01, 0]} rotation-z={Math.PI / 2} material={cloth(look.accessories.color)} />
          ))}
        </>
      )}
    </>
  );
}
