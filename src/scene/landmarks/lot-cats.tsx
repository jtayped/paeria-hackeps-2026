import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type * as THREE from "three";
import { useGame } from "@/game/store";
import { reducedMotion } from "../env";
import { CITIZEN_INK, softToon } from "../materials";
import { LotFrame } from "./lot-frame";
import type { LotShape } from "./boters-lot";

type Pose = "sit" | "lie" | "walk";
interface CatSpot {
  pose: Pose;
  coat: string;
  patch?: string;
  /** Position in the lot's frame, and the turn about y from the street's direction. */
  u: number;
  v: number;
  turn: number;
}

/** Along the foot of the back wall and the east end, clear of the beds, benches, court and fountain of every build. */
const SPOTS: CatSpot[] = [
  { pose: "sit", coat: "#d98a3d", u: -9, v: -5.6, turn: 0.6 },
  { pose: "lie", coat: "#2d2d33", u: -4, v: -6.1, turn: 2.2 },
  { pose: "sit", coat: "#8d9096", u: 3, v: -6.5, turn: -0.4 },
  { pose: "walk", coat: "#f1ece2", patch: "#d98a3d", u: 14.2, v: -4.6, turn: 2.8 },
  { pose: "lie", coat: "#f1ece2", patch: "#2d2d33", u: 16.8, v: -5.3, turn: 0.9 },
  { pose: "walk", coat: "#d98a3d", u: -17.2, v: -1.6, turn: 1.2 },
];

/** Spot by the east back wall where the colony is fed: two bowls and a wooden shelter box. */
const FEEDING = { u: 11.4, v: -5.35 };

const bowlAt = ([x, y, z]: THREE.Vector3Tuple): THREE.Vector3Tuple => [x, y + 0.03, z];
const ink = (c: string) => softToon(c, CITIZEN_INK);

/** A tail hanging back along local -z from its group's origin, swaying slowly. */
function Tail({ speed, coat }: { speed: number; coat: string }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current && !reducedMotion) ref.current.rotation.y = Math.sin(clock.elapsedTime * speed) * 0.35;
  });
  return (
    <group ref={ref}>
      <mesh rotation-x={Math.PI / 2} position={[0, 0, -0.11]} material={ink(coat)}>
        <cylinderGeometry args={[0.012, 0.02, 0.22, 5]} />
      </mesh>
    </group>
  );
}

function Head({ y, z, m, dark }: { y: number; z: number; m: THREE.Material; dark: THREE.Material }) {
  return (
    <group position={[0, y, z]}>
      <mesh castShadow material={m}>
        <sphereGeometry args={[0.062, 10, 8]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.04, 0.06, -0.005]} rotation-z={-s * 0.2} material={m}>
          <coneGeometry args={[0.025, 0.05, 4]} />
        </mesh>
      ))}
      <mesh position={[0, -0.01, 0.06]} material={dark}>
        <sphereGeometry args={[0.012, 6, 5]} />
      </mesh>
    </group>
  );
}

/** A cat about 0.25 m at the shoulder, facing local +z with its feet on y = 0. */
function Cat({ pose, coat, patch }: Pick<CatSpot, "pose" | "coat" | "patch">) {
  const m = ink(coat);
  const dark = ink("#2a2024");
  const flank = patch ? ink(patch) : m;
  return (
    <group>
      {pose === "sit" && (
        <>
          <mesh castShadow position={[0, 0.1, 0]} scale={[0.9, 1.3, 1]} material={m}>
            <sphereGeometry args={[0.09, 10, 8]} />
          </mesh>
          <mesh position={[0, 0.2, 0.02]} rotation-x={-0.3} material={flank} scale={[1, 1.1, 0.5]}>
            <sphereGeometry args={[0.05, 8, 6]} />
          </mesh>
          <Head y={0.25} z={0.05} m={m} dark={dark} />
          <group position={[0, 0.02, -0.08]}>
            <Tail speed={1.1} coat={coat} />
          </group>
        </>
      )}
      {pose === "lie" && (
        <>
          <mesh castShadow position={[0, 0.065, 0]} scale={[0.95, 0.7, 1.3]} material={m}>
            <sphereGeometry args={[0.1, 10, 8]} />
          </mesh>
          <mesh position={[0, 0.11, -0.03]} scale={[1, 0.4, 1.2]} material={flank}>
            <sphereGeometry args={[0.07, 8, 6]} />
          </mesh>
          <Head y={0.07} z={0.13} m={m} dark={dark} />
          <mesh position={[0.09, 0.025, -0.05]} rotation-z={Math.PI / 2} rotation-y={0.6} material={m}>
            <torusGeometry args={[0.08, 0.017, 5, 12, 4]} />
          </mesh>
        </>
      )}
      {pose === "walk" && (
        <>
          <mesh castShadow position={[0, 0.17, 0]} scale={[0.75, 0.8, 1.7]} material={m}>
            <sphereGeometry args={[0.1, 10, 8]} />
          </mesh>
          <mesh position={[0, 0.22, -0.02]} scale={[0.8, 0.35, 1.4]} material={flank}>
            <sphereGeometry args={[0.07, 8, 6]} />
          </mesh>
          {[-0.04, 0.04].flatMap((x) => [-0.1, 0.1].map((z) => (
            <mesh key={`${x}${z}`} position={[x, 0.08, z]} material={m}>
              <cylinderGeometry args={[0.014, 0.012, 0.16, 5]} />
            </mesh>
          )))}
          <Head y={0.25} z={0.17} m={m} dark={dark} />
          <group position={[0, 0.2, -0.16]} rotation-x={-0.9}>
            <Tail speed={1.6} coat={coat} />
          </group>
        </>
      )}
    </group>
  );
}

/** The feeding spot's bowls and shelter box, in the lot's frame like the cats. */
function Feeding({ place, street }: { place: (u: number, v: number) => THREE.Vector3Tuple; street: number }) {
  const [wood, roof, bowl, dark] = [ink("#b98a5e"), ink("#8a5a3c"), ink("#e8e4da"), ink("#2a2024")];
  return (
    <>
      <group position={place(FEEDING.u + 1.1, FEEDING.v)} rotation-y={street + 0.1}>
        <mesh castShadow position={[0, 0.17, 0]} material={wood}>
          <boxGeometry args={[0.56, 0.34, 0.4]} />
        </mesh>
        <mesh position={[0, 0.36, 0]} material={roof}>
          <boxGeometry args={[0.64, 0.05, 0.48]} />
        </mesh>
        <mesh position={[0, 0.1, 0.205]} material={dark}>
          <boxGeometry args={[0.18, 0.2, 0.01]} />
        </mesh>
      </group>
      {[0, 0.35].map((du, i) => (
        <mesh key={du} position={bowlAt(place(FEEDING.u + du, FEEDING.v + 0.1))} material={i ? ink("#d96a3a") : bowl}>
          <cylinderGeometry args={[0.11, 0.08, 0.06, 10]} />
        </mesh>
      ))}
    </>
  );
}

/**
 * The cat colony on the vacant lot: it lives there until the removal is built, and the managed or volunteer-run
 * options add a feeding spot. Cats keep to the back wall and the east end so no build covers them.
 */
export function LotCats({ placeId, lot }: { placeId: string; lot: LotShape }) {
  const measures = useGame((s) => s.city.measures[placeId] ?? []);
  const fed = measures.includes("cats_cer") || measures.includes("cats_volunteers");
  const frame = useMemo(() => (lot.laid ? new LotFrame({ ...lot, laid: lot.laid }) : null), [lot]);
  if (!frame || measures.includes("cats_removed")) return null;
  const place = (u: number, v: number) => frame.at3(u, v, 0);
  return (
    <group>
      {SPOTS.map((c) => (
        <group key={`${c.u}${c.v}`} position={place(c.u, c.v)} rotation-y={lot.street + c.turn}>
          <Cat pose={c.pose} coat={c.coat} patch={c.patch} />
        </group>
      ))}
      {fed && <Feeding place={place} street={lot.street} />}
    </group>
  );
}
