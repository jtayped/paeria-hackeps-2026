import * as THREE from "three";
import { add, arch, circle, faceted, type Parts } from "./shapes";

/** Centre of the bell tower in the Seu Vella's frame, its circumradius at the foot, and the top of its pinnacles over the esplanade. */
export const BELL_TOWER = { u: -26.3, v: 26.6, r: 5.6, top: 54 };

const SHAFT = 38;
const BELFRY = 48;
const APOTHEM = Math.cos(Math.PI / 8);

/** An octagonal prism around the tower's axis with one face toward +v, faceted. */
const octagon = (r0: number, r1: number, y0: number, y1: number) =>
  faceted(new THREE.CylinderGeometry(r1, r0, y1 - y0, 8).rotateY(Math.PI / 8).translate(BELL_TOWER.u, (y0 + y1) / 2, BELL_TOWER.v));

/** An (across, y) outline set on the tower face k (0 faces +v, counting toward +u), `d` out from the axis, `depth` thick. */
function onFace(parts: Parts, role: "glass" | "dark" | "trim" | "stone", k: number, d: number, outline: THREE.Vector2[], depth: number, holes: THREE.Vector2[][] = []) {
  const s = new THREE.Shape(outline);
  for (const h of holes) s.holes.push(new THREE.Path(h));
  const a = (k * Math.PI) / 4;
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 }).rotateY(a);
  add(parts, role, g.translate(BELL_TOWER.u + Math.sin(a) * d, 0, BELL_TOWER.v + Math.cos(a) * d));
}

/**
 * The octagonal bell tower on the esplanade: a slightly tapering shaft on a plinth, two rows of
 * pointed windows and a clock toward the city, a cornice with corner pinnacles, the slimmer open belfry,
 * and a crown of gables and pinnacles.
 */
export function bellTower(parts: Parts) {
  const { r } = BELL_TOWER;
  const rTop = r - 0.35;
  add(parts, "stone", octagon(r + 0.6, r + 0.6, -1, 1.2));
  add(parts, "stone", octagon(r, rTop, 1.2, SHAFT));
  add(parts, "trim", octagon(r + 0.15, r + 0.15, 14, 14.5));
  add(parts, "trim", octagon(rTop + 0.7, rTop + 0.7, SHAFT, SHAFT + 1.2));
  const rb = 4.3;
  add(parts, "stone", octagon(rb, rb, SHAFT + 1.2, BELFRY));
  add(parts, "trim", octagon(rb + 0.55, rb + 0.55, BELFRY, BELFRY + 0.8));
  add(parts, "roof", faceted(new THREE.ConeGeometry(rb, 2.5, 8).rotateY(Math.PI / 8).translate(BELL_TOWER.u, BELFRY + 2, BELL_TOWER.v)));
  for (let k = 0; k < 8; k++) {
    const shaftAt = (y: number) => (r + (rTop - r) * (y / SHAFT)) * APOTHEM;
    onFace(parts, "glass", k, shaftAt(32), arch(1.9, 28.5, 33.5, 0, 6), 0.08);
    onFace(parts, "trim", k, shaftAt(32), arch(2.5, 28.5, 33.5, 0, 6), 0.2, [arch(1.9, 28.6, 33.5, 0, 6)]);
    if (k % 2 === 0) onFace(parts, "glass", k, shaftAt(20), arch(0.9, 17.5, 21.5, 0, 4), 0.08);
    onFace(parts, "dark", k, rb * APOTHEM, arch(2.2, SHAFT + 2.6, BELFRY - 3.2, 0, 6), 0.06);
    onFace(parts, "trim", k, rb * APOTHEM, arch(2.8, SHAFT + 2.6, BELFRY - 3.2, 0, 6), 0.18, [arch(2.2, SHAFT + 2.7, BELFRY - 3.2, 0, 6)]);
    // gable over each belfry face, pinnacles on the corners of the belfry and of the cornice below it
    const gable = [new THREE.Vector2(-1.7, BELFRY + 0.8), new THREE.Vector2(1.7, BELFRY + 0.8), new THREE.Vector2(0, BELFRY + 4.2)];
    onFace(parts, "trim", k, rb * APOTHEM + 0.25, gable, 0.3);
    const a = ((k + 0.5) * Math.PI) / 4;
    for (const [d, y0, h, w] of [[rb + 0.35, BELFRY + 0.8, 5, 0.42], [rTop + 0.5, SHAFT + 1.2, 4.2, 0.5]]) {
      const [x, z] = [BELL_TOWER.u + Math.sin(a) * d, BELL_TOWER.v + Math.cos(a) * d];
      add(parts, "trim", new THREE.BoxGeometry(w, h * 0.45, w).translate(x, y0 + h * 0.22, z));
      add(parts, "trim", faceted(new THREE.ConeGeometry(w * 0.75, h * 0.6, 4).translate(x, y0 + h * 0.7, z)));
    }
  }
  // clock on the face toward the city
  const d = (r + (rTop - r) * (25.5 / SHAFT)) * APOTHEM;
  onFace(parts, "trim", 0, d, circle(1.25, 0, 25.5, 24), 0.16, [circle(1.0, 0, 25.5, 24)]);
  onFace(parts, "dark", 0, d, circle(1.0, 0, 25.5, 24), 0.08);
}
