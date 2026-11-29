import { useFrame } from "@react-three/fiber";
import { Bloom, EffectComposer, N8AO } from "@react-three/postprocessing";
import type { BloomEffect } from "postprocessing";
import { useRef } from "react";
import * as THREE from "three";
import { env } from "./env";
import { Ink } from "./ink";

/** Post-processing: light ambient occlusion (dropped first on slow devices), the ink lines, and bloom that grows at night for the lamps and windows. */
export function Effects({ ao, msaa }: { ao: boolean; msaa: number }) {
  const bloom = useRef<BloomEffect>(null);
  useFrame(() => {
    if (bloom.current) bloom.current.intensity = THREE.MathUtils.lerp(0.15, 1, env.night);
  });
  return (
    <EffectComposer multisampling={msaa} enableNormalPass={false}>
      <>{ao && <N8AO halfRes quality="performance" aoRadius={3} intensity={1} distanceFalloff={1} color="#3a4468" />}</>
      <Ink />
      <Bloom ref={bloom} mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.15} />
    </EffectComposer>
  );
}
