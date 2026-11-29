import { useFrame, useThree } from "@react-three/fiber";
import { BlendFunction, Effect, EffectAttribute } from "postprocessing";
import { useMemo } from "react";
import { Color, Uniform, Vector3 } from "three";
import { env } from "./env";
import { inkWidth } from "./quality";

/*
 * Ink lines from the depth buffer alone. Raw depth is affine in 1/z for a perspective camera, so it is
 * linear across any flat surface on screen: its second difference is zero on planes and spikes at
 * silhouettes and creases.
 *
 * Lines are the surface colour darkened, not a flat ink colour, and fade beyond the camera target.
 * Pixels whose scene alpha is about 0.5, or that border one, get the firmer `uMark` settings: materials
 * opt in by writing alpha 0.5 (`ink` in `makeSoftToon`), so the citizens keep stronger outlines than the
 * buildings. That needs every other surface to write alpha 1 and the canvas to be opaque.
 */
const frag = /* glsl */ `
uniform vec3 uColor;
uniform float uThick;
uniform float uCrease;
uniform float uOpacity;
uniform float uTint;
uniform float uFocus;
uniform float uFar;
uniform vec3 uMark;

float marked(vec2 uv) { return step(abs(texture2D(inputBuffer, uv).a - 0.5), 0.1); }

float lap(vec2 uv, vec2 o, out float grad) {
  float c = readDepth(uv);
  float l = readDepth(uv - vec2(o.x, 0.0));
  float r = readDepth(uv + vec2(o.x, 0.0));
  float d = readDepth(uv - vec2(0.0, o.y));
  float u = readDepth(uv + vec2(0.0, o.y));
  grad = abs(r - l) + abs(u - d);
  return abs(l + r - 2.0 * c) + abs(u + d - 2.0 * c);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  if (depth >= 0.99999) { outputColor = vec4(inputColor.rgb, 1.0); return; }
  vec2 o = texelSize * uThick;
  float g;
  float L = lap(uv, o, g);
  float e = smoothstep(uCrease, uCrease * 2.5, L / (g + 1e-6));
  // a little absolute term catches silhouettes against far geometry
  e = max(e, smoothstep(0.0004, 0.002, L));
  vec2 m = texelSize * (uThick + 1.0);
  float k = max(marked(uv), max(max(marked(uv + vec2(m.x, 0.0)), marked(uv - vec2(m.x, 0.0))), max(marked(uv + vec2(0.0, m.y)), marked(uv - vec2(0.0, m.y)))));
  float fade = mix(1.0, uFar, smoothstep(uFocus * 0.85, uFocus * 1.7, -getViewZ(depth)));
  float tint = mix(uTint, uMark.y, k);
  float op = mix(uOpacity * fade, uMark.x, k);
  outputColor = vec4(mix(inputColor.rgb, inputColor.rgb * tint + uColor * (1.0 - tint) * uMark.z * k, e * op), 1.0);
}
`;

const DAY_INK = new Color("#2f2f2f");
const NIGHT_INK = new Color("#0e1430");

class InkEffect extends Effect {
  constructor() {
    super("InkEffect", frag, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, Uniform>([
        ["uColor", new Uniform(DAY_INK.clone())],
        ["uThick", new Uniform(1)],
        ["uCrease", new Uniform(0.35)],
        // buildings: 65% opacity, line colour 0.58 x the surface, 30% left far away
        ["uOpacity", new Uniform(0.65)],
        ["uTint", new Uniform(0.58)],
        ["uFar", new Uniform(0.3)],
        ["uFocus", new Uniform(150)],
        // citizens: full opacity, 0.35 x the surface, with some ink colour mixed in
        ["uMark", new Uniform(new Vector3(1, 0.35, 0.6))],
      ]),
    });
  }
}

/** Ink outline pass for the effect composer. Line width follows the canvas pixel ratio. */
export function Ink() {
  const effect = useMemo(() => new InkEffect(), []);
  const dpr = useThree((s) => s.viewport.dpr);
  useFrame(({ camera }) => {
    const u = effect.uniforms;
    u.get("uThick")!.value = inkWidth(1, dpr);
    u.get("uFocus")!.value = env.camDistance || camera.position.length();
    u.get("uColor")!.value.lerpColors(DAY_INK, NIGHT_INK, env.night);
  });
  return <primitive object={effect} dispose={null} />;
}
