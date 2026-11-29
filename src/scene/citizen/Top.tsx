import * as THREE from "three";
import type { CitizenLook } from "@/game/look";
import { TORSO_DEPTH, TORSO_R, type FigureDims } from "./dims";
import { cloth, contrast, shade, skinPaint, stripes } from "./paint";

type Shape = CitizenLook["body"]["shape"];

/** Torso radius along its height (0 hem, 1 neck), as a share of the torso radius. */
const PROFILE: Record<Shape, [number, number][]> = {
  masc: [[0, 0.88], [0.25, 0.9], [0.6, 1.04], [0.8, 1.08], [0.9, 0.98], [0.97, 0.7], [1, 0.4]],
  fem: [[0, 1.0], [0.25, 0.86], [0.55, 0.96], [0.8, 0.92], [0.9, 0.86], [0.97, 0.66], [1, 0.4]],
  neutral: [[0, 0.93], [0.25, 0.95], [0.6, 1], [0.8, 1], [0.9, 0.93], [0.97, 0.7], [1, 0.4]],
};

/** Torso radius at the hem, before the build's width. */
export const hemRadius = (shape: Shape) => PROFILE[shape][0][1] * TORSO_R;

const TORSO = Object.fromEntries(
  Object.entries(PROFILE).map(([shape, p]) => [
    shape,
    new THREE.LatheGeometry([new THREE.Vector2(0, 0), ...p.map(([y, r]) => new THREE.Vector2(r * TORSO_R, y)), new THREE.Vector2(0, 1)], 20),
  ]),
) as Record<Shape, THREE.LatheGeometry>;

const BOX = new THREE.BoxGeometry(1, 1, 1);
const SKIRT = new THREE.CylinderGeometry(0.8, 1, 1, 18, 1, true);
const HOOD = new THREE.TorusGeometry(0.15, 0.065, 8, 16, Math.PI);
// as many sides as the torso, so its corners line up with the torso's and never poke through
const BAND = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true);

/** Hem height of each top: long tops cover the waistband, short ones leave it showing. */
const HEM: Record<CitizenLook["top"]["kind"], number> = { tshirt: 0.5, shirt: 0.48, blouse: 0.5, hoodie: 0.42, jacket: 0.42, jumper: 0.44, dress: 0.5 };
export const hemY = (kind: CitizenLook["top"]["kind"], d: FigureDims) => d.hip - 0.5 + HEM[kind];

/** The upper body's clothing: torso, its details per kind and, for a dress, the skirt down to the knees. */
export function Top({ look, d }: { look: CitizenLook; d: FigureDims }) {
  const { kind, color, pattern } = look.top;
  const hem = hemY(kind, d);
  const h = d.neck - hem;
  const w = d.width * (kind === "jacket" ? 1.05 : 1);
  const main = pattern === "stripes" ? stripes(color) : cloth(color);
  const dark = shade(color, 0.72);
  const z = d.front;
  const y = (t: number) => hem + h * t;
  // just outside the torso at its hem, so the band never z-fights with it
  const band = w * (hemRadius(look.body.shape) + 0.012);

  return (
    <group>
      <mesh geometry={TORSO[look.body.shape]} position-y={hem} scale={[w, h, w * TORSO_DEPTH]} material={main} castShadow />
      {kind === "shirt" && (
        <>
          <mesh geometry={BOX} position={[0, y(0.5), z * 0.98]} scale={[0.035, h * 0.8, 0.02]} material={dark} />
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={BOX} position={[s * 0.06, y(0.95), z * 0.62]} rotation={[-0.5, 0, s * 0.5]} scale={[0.11, 0.06, 0.03]} material={shade(color, 1.35)} />
          ))}
        </>
      )}
      {kind === "hoodie" && (
        <>
          <mesh geometry={HOOD} position={[0, y(0.98), -0.12 * w]} rotation-x={Math.PI / 2 + 0.5} material={main} castShadow />
          <mesh geometry={BOX} position={[0, y(0.22), z * 0.97]} scale={[0.26 * w, 0.14, 0.03]} material={dark} />
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={BOX} position={[s * 0.05, y(0.75), z]} scale={[0.015, 0.14, 0.015]} material={cloth("white")} />
          ))}
        </>
      )}
      {kind === "jacket" && (
        <>
          <mesh geometry={BOX} position={[0, y(0.55), z * w * 0.99]} scale={[0.1, h * 0.9, 0.03]} material={contrast(color)} />
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={BOX} position={[s * 0.08, y(0.8), z * 1.02]} rotation={[0, 0, s * 0.35]} scale={[0.05, 0.22, 0.025]} material={dark} />
          ))}
        </>
      )}
      {kind === "jumper" && (
        <>
          <mesh geometry={BAND} position-y={hem + 0.035} scale={[band, 0.07, band * TORSO_DEPTH]} material={dark} />
          <mesh geometry={BAND} position-y={d.neck - 0.03} scale={[0.12, 0.05, 0.11]} material={dark} />
        </>
      )}
      {kind === "blouse" && <mesh geometry={BOX} position={[0, y(0.9), z * 0.82]} rotation-x={-0.4} scale={[0.12, 0.1, 0.02]} material={skinPaint(look.skin)} />}
      {kind === "dress" && (
        <mesh geometry={SKIRT} position-y={d.hip - 0.12} scale={[0.33 * w, 0.42, 0.3 * w]} material={main} castShadow />
      )}
    </group>
  );
}

/** How far down the arm the sleeve reaches, as a share of the arm, for each top. */
export const SLEEVE: Record<CitizenLook["top"]["kind"], number> = { tshirt: 0.38, dress: 0.3, blouse: 0.7, shirt: 1, hoodie: 1, jacket: 1, jumper: 1 };
