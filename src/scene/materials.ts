import * as THREE from "three";
import { PALETTE } from "./palette";

/** Samples of the island's outline round its centre, one per equal step of angle counter-clockwise from +x. */
export const OUTLINE_STEPS = 256;

/** Day/night blend (0 day, 1 night), island radius and outline, shared by every scene material. */
export const sceneUniforms = {
  uNight: { value: 0 },
  uRadius: { value: 160 },
  /** The outline's distance from the centre at each step, packed four to a vec4 so the array fits phones' uniform limits. */
  uReach: { value: new Float32Array(OUTLINE_STEPS).fill(160) },
  uEdge: { value: new THREE.Color(PALETTE.ground) },
  /** Point the camera looks at; buildings standing between it and the camera are cut down to their lower floors. */
  uFocus: { value: new THREE.Vector3() },
  uFocusOn: { value: 0 },
};

/** Sets the outline the materials cut to: the island's radius, or farther where a lobe grows it. */
export function setOutline(reach: (a: number) => number) {
  const r = sceneUniforms.uReach.value;
  for (let k = 0; k < OUTLINE_STEPS; k++) r[k] = reach((k / OUTLINE_STEPS) * Math.PI * 2);
}

export const FADE = /* glsl */ `
  float edgeF = mod(atan(vWorldXZ.y, vWorldXZ.x), 6.2831853) / 6.2831853 * ${OUTLINE_STEPS}.0;
  int edgeI = int(edgeF) % ${OUTLINE_STEPS};
  int edgeJ = (edgeI + 1) % ${OUTLINE_STEPS};
  float edgeR = mix(uReach[edgeI / 4][edgeI % 4], uReach[edgeJ / 4][edgeJ % 4], fract(edgeF));
  float edgeDist = length(vWorldXZ);
  if (edgeDist > edgeR) discard;
  diffuseColor.rgb = mix(diffuseColor.rgb, uEdge, smoothstep(edgeR - uRadius * 0.28, edgeR, edgeDist) * 0.55);
`;

export function withWorld(shader: THREE.WebGLProgramParametersWithUniforms) {
  Object.assign(shader.uniforms, sceneUniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec2 vWorldXZ;")
    .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWorldXZ = (modelMatrix * vec4(transformed, 1.0)).xz;");
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <common>",
    `#include <common>\nvarying vec2 vWorldXZ;\nuniform float uNight;\nuniform float uRadius;\nuniform vec4 uReach[${OUTLINE_STEPS / 4}];\nuniform vec3 uEdge;`,
  );
}

/**
 * Moves the near plane out with the camera's distance, never closer than `min`. The ground layers sit a few
 * centimetres apart, and a near plane left close up loses the depth precision to keep them apart from far away.
 */
export function followNear(camera: THREE.PerspectiveCamera, distance: number, min: number) {
  const near = Math.max(min, distance * 0.1);
  if (Math.abs(camera.near - near) < near * 0.01) return;
  camera.near = near;
  camera.updateProjectionMatrix();
}

let patchId = 0;

/** Chains an `onBeforeCompile` hook, so several shader patches can stack on one material. */
export function patch<M extends THREE.Material>(m: M, fn: (s: THREE.WebGLProgramParametersWithUniforms) => void): M {
  const prev = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (s, r) => {
    prev(s, r);
    fn(s);
  };
  const key = m.customProgramCacheKey.bind(m);
  const tag = ++patchId;
  m.customProgramCacheKey = () => key() + "|" + tag;
  return m;
}

/**
 * Light ramp for the toon shading, sampled at dot(N, L) * 0.5 + 0.5: three tones with their steps
 * blended over ±0.12. The steps sit a little low so flat ground under a 45° sun still gets the top tone.
 */
function softRamp(tones: [number, number, number], width: number) {
  const n = 128;
  const ss = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);
  const data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / n;
    const v = tones[0] + (tones[1] - tones[0]) * ss(0.3 - width, 0.3 + width, x) + (tones[2] - tones[1]) * ss(0.6 - width, 0.6 + width, x);
    data.set([v * 255, v * 255, v * 255, 255], i * 4);
  }
  const t = new THREE.DataTexture(data, n, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const RAMP = softRamp([0.56, 0.8, 1], 0.12);

export type SoftToonOptions = THREE.MeshToonMaterialParameters & {
  /** Firmer, darker ink outline (citizens and their rings). The material writes scene alpha 0.5, which the ink pass reads as the marker. */
  ink?: boolean;
};

/** A new soft-toon material: the scene's one shading model. Use it when the material is changed per frame; otherwise use `softToon`. */
export function makeSoftToon(color: THREE.ColorRepresentation, { ink, ...params }: SoftToonOptions = {}) {
  const m = new THREE.MeshToonMaterial({ color, gradientMap: RAMP, ...params });
  if (!ink) return m;
  return patch(m, (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.a = 0.5;");
  });
}

const shared = new Map<string, THREE.MeshToonMaterial>();

/** A shared soft-toon material, one per colour and option set. Don't change it after creation: other meshes use the same instance. */
export function softToon(color: THREE.ColorRepresentation, options: SoftToonOptions = {}) {
  const key = new THREE.Color(color).getHexString() + JSON.stringify(options);
  let m = shared.get(key);
  if (!m) shared.set(key, (m = makeSoftToon(color, options)));
  return m;
}

/** Options for meshes that belong to a citizen. */
export const CITIZEN_INK: SoftToonOptions = { ink: true };
