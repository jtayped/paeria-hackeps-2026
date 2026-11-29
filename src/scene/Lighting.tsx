import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { env, reducedMotion } from "./env";
import { useGame } from "@/game/store";
import { sceneUniforms } from "./materials";
import { PALETTE } from "./palette";

/** Sky at the horizon, which the fog fades into. */
export const DAY_SKY = new THREE.Color("#d2e9fa");
/** The day sky dome below the horizon band, which fills most of the view from the camera's height. */
export const DAY_SKY_LOW = "#a6d0f3";
const NIGHT_SKY = new THREE.Color("#1d2b55");

/**
 * Sun direction, about 46° up from the south-west. The night light comes from the same side, so the
 * shadows don't swing during the day/night blend.
 */
const SUN_DIR = new THREE.Vector3(-0.55, 1, 0.8).normalize();

const SKY_VERT = "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const SKY_FRAG = `uniform vec3 uTop, uMid, uBot; varying vec3 vP;
  void main(){
    float h = vP.y;
    vec3 c = h > 0.08 ? mix(uMid, uTop, smoothstep(0.08, 0.6, h)) : mix(uBot, uMid, smoothstep(-0.2, 0.08, h));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

export function Lighting() {
  const night = useGame((s) => (s.phase !== "menu" && s.phase !== "report" && s.timeOfDay === "night" ? 1 : 0));
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const c = useMemo(
    () => ({
      sunDay: new THREE.Color("#ffeed2"),
      sunNight: new THREE.Color("#9fb4ff"),
      skyDay: new THREE.Color("#cad9f7"),
      skyNight: new THREE.Color("#6f86c8"),
      groundDay: new THREE.Color("#f1e4cf"),
      groundNight: new THREE.Color("#2a2f4a"),
      top: [new THREE.Color("#86c2f2"), new THREE.Color("#111d45")],
      bottom: [new THREE.Color(DAY_SKY_LOW), new THREE.Color("#16244d")],
    }),
    [],
  );
  const sky = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uTop: { value: c.top[0].clone() }, uMid: { value: DAY_SKY.clone() }, uBot: { value: c.bottom[0].clone() } },
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
      }),
    [c],
  );

  useFrame((state, dt) => {
    env.night = reducedMotion ? night : THREE.MathUtils.damp(env.night, night, 2.2, dt);
    if (Math.abs(env.night - night) < 0.001) env.night = night;
    const n = env.night;
    sceneUniforms.uNight.value = n;
    const { scene, camera } = state;
    if (scene.background instanceof THREE.Color) scene.background.lerpColors(DAY_SKY, NIGHT_SKY, n);
    sky.uniforms.uTop.value.lerpColors(c.top[0], c.top[1], n);
    sky.uniforms.uMid.value.lerpColors(DAY_SKY, NIGHT_SKY, n);
    sky.uniforms.uBot.value.lerpColors(c.bottom[0], c.bottom[1], n);
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.lerpColors(DAY_SKY, NIGHT_SKY, n);
      const d = env.camDistance || camera.position.length();
      scene.fog.near = d * 1.6;
      scene.fog.far = d * 4.2;
    }
    sceneUniforms.uEdge.value.set(PALETTE.ground).lerp(NIGHT_SKY, n * 0.6);
    if (sun.current) {
      sun.current.color.lerpColors(c.sunDay, c.sunNight, n);
      sun.current.intensity = THREE.MathUtils.lerp(2.6, 0.55, n);
      // the shadow camera covers the whole outline, lobes and all
      const R = Math.max(...sceneUniforms.uReach.value);
      sun.current.position.copy(SUN_DIR).multiplyScalar(R * 2.2);
      const cam = sun.current.shadow.camera;
      if (cam.right !== R) {
        cam.left = -R;
        cam.right = R;
        cam.top = R;
        cam.bottom = -R;
        cam.far = R * 6;
        cam.updateProjectionMatrix();
      }
    }
    if (hemi.current) {
      hemi.current.color.lerpColors(c.skyDay, c.skyNight, n);
      hemi.current.groundColor.lerpColors(c.groundDay, c.groundNight, n);
      hemi.current.intensity = THREE.MathUtils.lerp(0.95, 0.6, n);
    }
  });

  return (
    <>
      <mesh material={sky} renderOrder={-1} frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={[2500, 32, 16]} />
      </mesh>
      <hemisphereLight ref={hemi} args={[c.skyDay, c.groundDay, 0.95]} />
      {/* soft, light shadows: the shade stays readable and takes the hemisphere's cool tint */}
      <directionalLight ref={sun} castShadow shadow-mapSize={[4096, 4096]} shadow-bias={-0.0004} shadow-normalBias={0.6} shadow-radius={5} shadow-intensity={0.75} />
    </>
  );
}
