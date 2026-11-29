import * as THREE from "three";
import { CLOTH_COLORS, HAIR_COLORS, SKIN_TONES, type ClothColor, type HairColor, type SkinTone } from "@/game/look";
import { CITIZEN_INK, makeSoftToon, softToon } from "../materials";

/** Materials for a citizen's parts, shared per colour across every citizen. */
export const cloth = (id: ClothColor) => softToon(CLOTH_COLORS[id], CITIZEN_INK);
export const skinPaint = (id: SkinTone) => softToon(SKIN_TONES[id], CITIZEN_INK);
export const hairPaint = (id: HairColor) => softToon(HAIR_COLORS[id], CITIZEN_INK);
/** The colour darkened (k < 1) or blended toward white (k > 1), for seams, cuffs and soles. */
export function shade(id: ClothColor, k: number) {
  const c = new THREE.Color(CLOTH_COLORS[id]);
  return softToon(k < 1 ? c.multiplyScalar(k) : c.lerp(new THREE.Color("#ffffff"), k - 1), CITIZEN_INK);
}
export const fixed = (hex: string) => softToon(hex, CITIZEN_INK);
export const blend = (a: string, b: string, t: number) => softToon(new THREE.Color(a).lerp(new THREE.Color(b), t), CITIZEN_INK);

/** Cream for bands on a dark colour, charcoal on a light one. */
export function contrast(id: ClothColor) {
  const c = new THREE.Color(CLOTH_COLORS[id]);
  return c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.6 ? cloth("charcoal") : cloth("white");
}

const striped = new Map<ClothColor, THREE.Material>();

/** Horizontal stripes of the colour and its contrast, along the v axis of the torso geometry. */
export function stripes(id: ClothColor) {
  let m = striped.get(id);
  if (m) return m;
  const a = new THREE.Color(CLOTH_COLORS[id]);
  const b = new THREE.Color((contrast(id) as THREE.MeshToonMaterial).color);
  const px = [a, b].flatMap((c) => c.clone().convertLinearToSRGB().toArray().map((v) => Math.round(v * 255))).flatMap((v, i) => (i % 3 === 2 ? [v, 255] : [v]));
  const tex = new THREE.DataTexture(new Uint8Array(px), 1, 2, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  tex.needsUpdate = true;
  striped.set(id, (m = makeSoftToon("#ffffff", { ...CITIZEN_INK, map: tex })));
  return m;
}
