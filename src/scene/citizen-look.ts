import * as THREE from "three";
import { CITIZEN_INK, makeSoftToon, patch } from "./materials";

export const FIGURE_SCALE = 2.8;

const TRACK = new THREE.Color("#fefcfb");

/**
 * Ground ring around a citizen in their own colour, filled clockwise up to their satisfaction (0..1),
 * like their portrait in the HUD strip. Lit like the rest of the scene and outlined with the citizens.
 */
export function makeRingMaterial(value: number, color: string) {
  const uniforms = { uValue: { value }, uColor: { value: new THREE.Color(color) }, uTrack: { value: TRACK }, uHover: { value: 0 } };
  const m = patch(makeSoftToon("#ffffff", CITIZEN_INK), (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vRing;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRing = position.xy;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uValue; uniform vec3 uColor; uniform vec3 uTrack; uniform float uHover; varying vec2 vRing;").replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      float t = fract(atan(vRing.x, vRing.y) / 6.2831853 + 1.0);
      diffuseColor.rgb = mix(mix(uTrack, uColor, 0.15 + uHover * 0.2), uColor, step(t, uValue));`,
    );
  });
  return Object.assign(m, { uniforms });
}
