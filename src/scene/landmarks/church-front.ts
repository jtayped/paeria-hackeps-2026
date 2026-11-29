import * as THREE from "three";
import { add, arch, box, circle, profile, type Parts } from "./shapes";

/** Half the front's width. */
export const FRONT_HALF = 10;
const FW = FRONT_HALF;
const SH = 15.5;
const GW = 4.6;
const PEAK = 19.4;

/**
 * The sandstone box front, facing -x with its outer face at x = -1: a low central gable, corbel-arch
 * cornice, rose window in a pointed relief arch, an arcade of four paired lancets, recessed side panels
 * with blind oculi, a rosette band and a pointed portal with stepped archivolts and a red door.
 */
export function churchFront(parts: Parts, sink: number) {
  const portal = arch(3.0, 0, 4.4);
  const lancetPairs = [-3.1, -1.05, 1.05, 3.1];
  const lancets = lancetPairs.flatMap((c) => [c - 0.33, c + 0.33]).map((z) => arch(0.5, 8.9, 10.6, z, 6));
  const sideUp = [-7.3, 7.3].map((z) => arch(0.6, 9.0, 11.9, z, 6));
  const sideLow = [-6.9, 6.9].map((z) => arch(0.65, 2.4, 5.7, z, 6));
  const roseY = 14.1;
  const roseR = 2.1;
  const front: [number, number][] = [[-FW, -sink], [FW, -sink], [FW, SH], [GW, SH], [GW, SH + 1.1], [0, PEAK], [-GW, SH + 1.1], [-GW, SH]];
  add(parts, "stone", profile(front, -1.0, 0, [portal, circle(roseR, 0, roseY, 40), ...lancets, ...sideUp, ...sideLow]));
  // glass, grilles and door set back in the openings
  add(parts, "glass", profile(circle(roseR, 0, roseY, 40), -0.45, -0.35));
  for (const o of [...lancets, ...sideUp, ...sideLow]) add(parts, "glass", profile(o, -0.5, -0.4));
  add(parts, "door", profile(portal, -0.7, -0.5));
  for (let k = 0; k < 4; k++) add(parts, "dark", box(-0.62, -0.55, -0.05, 0.05, -roseR, roseR).rotateX((k * Math.PI) / 4).translate(0, roseY, 0));
  add(parts, "dark", profile(circle(1.1, 0, roseY, 24), -0.6, -0.55, [circle(1.0, 0, roseY, 24)]));
  // recessed darker panels on the shoulders, each with a blind oculus
  for (const s of [1, -1]) {
    const [z0, z1] = [Math.min(s * 5.5, s * 9.1), Math.max(s * 5.5, s * 9.1)];
    add(parts, "accent", profile([[z0, 8.1], [z1, 8.1], [z1, 14.7], [z0, 14.7]], -1.03, -1.0, [s > 0 ? sideUp[1] : sideUp[0]]));
    add(parts, "trim", profile(circle(0.85, s * 7.3, 13.6, 24), -1.2, -1.0, [circle(0.62, s * 7.3, 13.6, 24)]));
    add(parts, "accent", profile(circle(0.62, s * 7.3, 13.6, 24), -1.08, -1.03));
    ring(parts, arch(0.95, 9.0, 11.9, s * 7.3, 6), arch(0.6, 9.0, 11.9, s * 7.3, 6), -1.15, -1.0);
    ring(parts, arch(1.0, 2.4, 5.7, s * 6.9, 6), arch(0.65, 2.4, 5.7, s * 6.9, 6), -1.15, -1.0);
  }
  // pilaster strips
  for (const z of [-GW, GW]) add(parts, "trim", box(-1.25, -1.0, 0, SH + 0.4, z - 0.35, z + 0.35));
  for (const z of [-FW + 0.3, FW - 0.3]) add(parts, "trim", box(-1.2, -1.0, 0, SH, z - 0.3, z + 0.3));
  // mid band with rosette corbels
  add(parts, "trim", box(-1.3, -1.0, 7.5, 7.95, -FW, FW));
  for (let z = -FW + 0.3; z <= FW - 0.2; z += 0.6) add(parts, "trim", new THREE.SphereGeometry(0.17, 8, 6).translate(-1.3, 7.3, z));
  cornice(parts);
  // relief arch framing the rose window
  ring(parts, arch(8.6, 8.4, 11.2), arch(7.9, 8.4, 11.2), -1.25, -1.0);
  add(parts, "trim", profile(circle(roseR + 0.35, 0, roseY, 40), -1.3, -1.0, [circle(roseR, 0, roseY, 40)]));
  // lancet arcade: sill, hood arches, trefoils and colonnettes
  add(parts, "trim", box(-1.35, -1.0, 8.5, 8.9, -4.3, 4.3));
  for (const c of lancetPairs) {
    ring(parts, arch(1.75, 8.9, 10.4, c, 8), arch(1.45, 8.9, 10.4, c, 8), -1.25, -1.0);
    add(parts, "trim", profile(circle(0.22, c, 11.6, 12), -1.15, -1.0, [circle(0.12, c, 11.6, 12)]));
    for (const dz of [-0.75, 0, 0.75]) add(parts, "trim", new THREE.CylinderGeometry(0.07, 0.07, 1.7, 6).translate(-1.12, 9.75, c + dz));
  }
  // portal: stepped archivolts and engaged columns
  for (let k = 1; k <= 3; k++) {
    const w0 = 3.0 + (k - 1) * 0.65;
    ring(parts, arch(w0 + 0.65, 0, 4.4), arch(w0, 0, 4.4), -1.0 - k * 0.2, -0.9);
  }
  for (const s of [1, -1]) for (const dz of [0, 0.42]) add(parts, "trim", new THREE.CylinderGeometry(0.15, 0.15, 4.4, 8).translate(-1.35 - dz * 0.4, 2.2, s * (2.75 + dz)));
}

/** Arch-shaped moulding (outer outline minus inner) on the front, between x0 and x1. */
function ring(parts: Parts, outer: THREE.Vector2[], inner: THREE.Vector2[], x0: number, x1: number) {
  add(parts, "trim", profile(outer, x0, x1, [inner]));
}

/** Corbel-arch cornice along both shoulders and up the gable. */
function cornice(parts: Parts) {
  const run = (za: number, ya: number, zb: number, yb: number) => {
    const len = Math.hypot(zb - za, yb - ya);
    const ang = Math.atan2(yb - ya, zb - za);
    add(parts, "trim", box(-1.45, -1.0, -0.3, 0.3, -len / 2, len / 2).rotateX(-ang).translate(0, (ya + yb) / 2, (za + zb) / 2));
    for (let t = 0.3; t < len - 0.2; t += 0.55) {
      const z = za + ((zb - za) * t) / len;
      const y = ya + ((yb - ya) * t) / len;
      add(parts, "trim", box(-1.35, -1.0, y - 0.75, y - 0.3, z - 0.1, z + 0.1));
    }
  };
  run(-FW, SH, -GW, SH);
  run(GW, SH, FW, SH);
  run(-GW, SH + 1.1, 0, PEAK);
  run(0, PEAK, GW, SH + 1.1);
}
