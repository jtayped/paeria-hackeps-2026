import type { CitizenId } from "@/game/types";
import type { FigureDims } from "./citizen/dims";
import { CITIZEN_INK, softToon } from "./materials";

/** Things that belong to a citizen's role rather than their look: Karim's apron, Laia's nurse collar and badge, Roser's cane, Núria's dog. */
export function Props({ id, d }: { id: CitizenId; d: FigureDims }) {
  const torsoY = d.hip + 0.34;
  switch (id) {
    case "karim":
      return (
        <group position={[0, torsoY - 0.12, d.front + 0.02]}>
          <mesh rotation-x={-0.06} material={softToon("#2f2f2f", CITIZEN_INK)}>
            <boxGeometry args={[0.4, 0.62, 0.03]} />
          </mesh>
          <mesh position={[0, 0.06, 0.02]} material={softToon("#454545", CITIZEN_INK)}>
            <boxGeometry args={[0.18, 0.11, 0.02]} />
          </mesh>
        </group>
      );
    case "laia":
      return (
        <>
          <mesh position={[0, torsoY + 0.36, 0]} rotation-x={Math.PI / 2} material={softToon("#ffffff", CITIZEN_INK)}>
            <torusGeometry args={[0.19, 0.045, 6, 18]} />
          </mesh>
          <group position={[0.13, torsoY + 0.17, d.front * 0.97]}>
            <mesh material={softToon("#ffffff", CITIZEN_INK)}>
              <boxGeometry args={[0.1, 0.03, 0.02]} />
            </mesh>
            <mesh material={softToon("#ffffff", CITIZEN_INK)}>
              <boxGeometry args={[0.03, 0.1, 0.02]} />
            </mesh>
          </group>
        </>
      );
    case "roser":
      return (
        <group position={[0.42, 0, 0.16]}>
          <mesh position-y={0.42} rotation-z={-0.06} material={softToon("#6b4630", CITIZEN_INK)}>
            <cylinderGeometry args={[0.022, 0.022, 0.86, 8]} />
          </mesh>
          <mesh position={[-0.06, 0.85, 0]} material={softToon("#6b4630", CITIZEN_INK)}>
            <torusGeometry args={[0.065, 0.022, 6, 12, Math.PI]} />
          </mesh>
        </group>
      );
    case "nuria":
      return (
        <group position={[-0.55, 0, 0.2]} rotation-y={0.3}>
          <Dog />
        </group>
      );
    default:
      return null;
  }
}

/** A small brown dog sitting at the heel, facing the way its owner does, in a red collar. */
export function Dog() {
  const [coat, dark] = [softToon("#b07a4c", CITIZEN_INK), softToon("#5a3b26", CITIZEN_INK)];
  return (
    <group>
      <mesh castShadow position={[0, 0.15, -0.08]} scale={[1, 0.9, 1.25]} material={coat}>
        <sphereGeometry args={[0.16, 12, 8]} />
      </mesh>
      <mesh castShadow position={[0, 0.31, 0.03]} rotation-x={-0.35} scale={[0.85, 1.4, 0.9]} material={coat}>
        <sphereGeometry args={[0.13, 12, 8]} />
      </mesh>
      {[-0.06, 0.06].map((x) => (
        <mesh key={x} position={[x, 0.14, 0.1]} material={coat}>
          <cylinderGeometry args={[0.03, 0.03, 0.28, 6]} />
        </mesh>
      ))}
      <mesh castShadow position={[0, 0.52, 0.08]} material={coat}>
        <sphereGeometry args={[0.1, 12, 8]} />
      </mesh>
      <mesh position={[0, 0.49, 0.18]} material={coat}>
        <boxGeometry args={[0.09, 0.07, 0.1]} />
      </mesh>
      <mesh position={[0, 0.51, 0.235]} material={dark}>
        <sphereGeometry args={[0.025, 8, 6]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.085, 0.53, 0.05]} rotation-z={s * 0.5} material={dark}>
          <boxGeometry args={[0.04, 0.13, 0.08]} />
        </mesh>
      ))}
      <mesh position={[0, 0.43, 0.06]} rotation-x={Math.PI / 2 - 0.35} material={softToon("#e94447", CITIZEN_INK)}>
        <torusGeometry args={[0.075, 0.015, 6, 14]} />
      </mesh>
      <mesh position={[0, 0.1, -0.3]} rotation-x={1.1} material={coat}>
        <cylinderGeometry args={[0.02, 0.03, 0.22, 6]} />
      </mesh>
    </group>
  );
}

export function ShoppingBag() {
  return (
    <group position={[0.04, -0.62, 0]}>
      <mesh castShadow material={softToon("#e6c79a", CITIZEN_INK)}>
        <boxGeometry args={[0.26, 0.3, 0.13]} />
      </mesh>
      <mesh position-y={0.15} rotation-y={Math.PI / 2} material={softToon("#b98c55", CITIZEN_INK)}>
        <torusGeometry args={[0.07, 0.012, 4, 12, Math.PI]} />
      </mesh>
      <mesh position={[0.06, 0.24, 0]} rotation-z={-0.25} material={softToon("#7fae5a", CITIZEN_INK)}>
        <cylinderGeometry args={[0.03, 0.025, 0.32, 8]} />
      </mesh>
      <mesh position={[-0.05, 0.18, 0.02]} material={softToon("#e2563f", CITIZEN_INK)}>
        <sphereGeometry args={[0.06, 10, 8]} />
      </mesh>
    </group>
  );
}

export function Laptop() {
  return (
    // held flat side out: citizens face the camera, so a laptop held edge-on reads as a stick
    <group position={[0.02, -0.5, 0.1]} rotation-z={-0.12}>
      <mesh castShadow material={softToon("#5a5f66", CITIZEN_INK)}>
        <boxGeometry args={[0.34, 0.24, 0.03]} />
      </mesh>
      <mesh position-z={0.017} material={softToon("#c9ced4", CITIZEN_INK)}>
        <boxGeometry args={[0.05, 0.05, 0.004]} />
      </mesh>
    </group>
  );
}

export function Skateboard() {
  return (
    <group position-y={0.07}>
      <mesh castShadow material={softToon("#ff7430", CITIZEN_INK)}>
        <boxGeometry args={[0.78, 0.035, 0.27]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.45, 0.03, 0]} rotation-z={s * 0.35} material={softToon("#ff7430", CITIZEN_INK)}>
          <boxGeometry args={[0.16, 0.035, 0.27]} />
        </mesh>
      ))}
      {[-0.28, 0.28].flatMap((x) =>
        [-0.1, 0.1].map((z) => (
          <mesh key={`${x}${z}`} position={[x, -0.04, z]} rotation-x={Math.PI / 2} material={softToon("#f4e3b5", CITIZEN_INK)}>
            <cylinderGeometry args={[0.04, 0.04, 0.04, 10]} />
          </mesh>
        )),
      )}
    </group>
  );
}
