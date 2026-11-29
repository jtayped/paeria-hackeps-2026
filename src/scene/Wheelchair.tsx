import type * as THREE from "three";
import { CITIZEN_INK, softToon } from "./materials";

export function Wheelchair({ legs, feet, accent }: { legs: THREE.Material; feet: THREE.Material; accent: THREE.Material }) {
  const frame = softToon("#3d434c", CITIZEN_INK);
  const tyre = softToon("#22252a", CITIZEN_INK);
  const rim = softToon("#c9ced6", CITIZEN_INK);
  return (
    <group>
      {/* seat, backrest and footplate */}
      <mesh position={[0, 0.52, 0]} material={frame} castShadow>
        <boxGeometry args={[0.48, 0.06, 0.46]} />
      </mesh>
      <mesh position={[0, 0.82, -0.24]} rotation-x={-0.1} material={accent} castShadow>
        <boxGeometry args={[0.46, 0.5, 0.05]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.23, 0.82, -0.27]} rotation-x={-0.1} material={frame}>
            <cylinderGeometry args={[0.018, 0.018, 0.62, 6]} />
          </mesh>
          <mesh position={[s * 0.23, 1.1, -0.36]} rotation-x={Math.PI / 2} material={frame}>
            <cylinderGeometry args={[0.02, 0.02, 0.16, 6]} />
          </mesh>
          <mesh position={[s * 0.2, 0.3, 0.28]} rotation-x={0.35} material={frame}>
            <cylinderGeometry args={[0.016, 0.016, 0.46, 6]} />
          </mesh>
          {/* rear wheel: tyre, push rim, hub and spokes */}
          <group position={[s * 0.33, 0.31, -0.06]} rotation-y={Math.PI / 2} rotation-z={0}>
            <mesh material={tyre} castShadow>
              <torusGeometry args={[0.29, 0.03, 8, 28]} />
            </mesh>
            <mesh position-z={s * -0.05} material={rim}>
              <torusGeometry args={[0.25, 0.012, 6, 28]} />
            </mesh>
            <mesh rotation-x={Math.PI / 2} material={rim}>
              <cylinderGeometry args={[0.04, 0.04, 0.06, 10]} />
            </mesh>
            {[0, 1, 2].map((k) => (
              <mesh key={k} rotation-z={(k * Math.PI) / 3} material={rim}>
                <boxGeometry args={[0.54, 0.008, 0.008]} />
              </mesh>
            ))}
          </group>
          <mesh position={[s * 0.19, 0.06, 0.32]} rotation-z={Math.PI / 2} material={tyre}>
            <cylinderGeometry args={[0.06, 0.06, 0.03, 12]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.1, 0.4]} material={frame}>
        <boxGeometry args={[0.34, 0.02, 0.12]} />
      </mesh>
      {/* the sitter's legs: thighs on the seat, shins down to the footplate */}
      {[-1, 1].map((s) => (
        <group key={`leg${s}`}>
          <mesh position={[s * 0.1, 0.62, 0.12]} rotation-x={Math.PI / 2} material={legs} castShadow>
            <capsuleGeometry args={[0.09, 0.3, 4, 10]} />
          </mesh>
          <mesh position={[s * 0.1, 0.38, 0.34]} material={legs}>
            <capsuleGeometry args={[0.08, 0.26, 4, 10]} />
          </mesh>
          <mesh position={[s * 0.1, 0.15, 0.4]} material={feet}>
            <boxGeometry args={[0.11, 0.07, 0.18]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
