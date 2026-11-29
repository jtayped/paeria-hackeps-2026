import * as THREE from "three";
import { churchFront, FRONT_HALF } from "./church-front";
import { add, box, merge, profile, roundArch, type Built, type Parts } from "./shapes";

/** Raised terrace in front of the church: its depth out from the front, and the rise and run of the steps down to the square. */
export const TERRACE = { depth: 8.5, rise: 0.17, run: 0.35 };
/** Height of the gable peak over the floor. */
export const CHURCH_TOP = 19.4;

/** Half the nave's width; the front is a fixed 20 m, so very wide footprints don't stretch it. */
export const naveHalf = (width: number) => Math.min(width / 2, 10.5);
/** Across-axis extent of the terrace and its steps: past the front on the east, and on the west only up to the house that stands forward of it. */
export const terraceSpan = (): [number, number] => [-FRONT_HALF + 1, FRONT_HALF + 2];

const APSE = 8.5;
const WALL = 15;
const RIDGE = 19;

/**
 * A single-nave church with a sandstone box front, built in its own frame: x runs from the front
 * (x = 0) down the nave to the apse, z across, y up from the floor, which is the terrace level.
 * Walls reach `sink` metres below the floor so they meet sloping ground, and `steps` steps lead
 * from the terrace down to the square.
 */
export function buildChurch({ length, width, sink, steps }: { length: number; width: number; sink: number; steps: number }): Built {
  const parts: Parts = {};
  const HW = naveHalf(width);
  const LN = length - APSE;
  const S = sink;
  // nave on a darker plinth, low-pitched tiled roof, gable end behind the front
  add(parts, "stone", profile([[-HW, 0], [HW, 0], [HW, WALL], [-HW, WALL]], 0, LN));
  add(parts, "shade", box(0.5, LN, -S, 0.6, -HW - 0.25, HW + 0.25));
  add(parts, "roof", profile([[-HW - 0.6, WALL - 0.3], [-HW - 0.2, WALL - 0.3], [0, RIDGE - 0.1], [HW + 0.2, WALL - 0.3], [HW + 0.6, WALL - 0.3], [0, RIDGE + 0.4]], 0.5, LN + 0.3));
  add(parts, "stone", profile([[-HW, WALL], [HW, WALL], [0, RIDGE]], 0.3, 0.5));
  apse(parts, HW, LN, S);
  // flanks: two rows of round-arched windows, a small bell gable over the west side door
  for (const s of [1, -1] as const) {
    for (let x = 6; x < LN - 2; x += 6.5) {
      onFlank(parts, x, HW * s, s, roundArch(1.3, 3.2, 5.6), "glass");
      onFlank(parts, x, HW * s, s, roundArch(1.5, 9.6, 12.2), "glass");
      onFlank(parts, x, HW * s, s, roundArch(1.9, 9.4, 12.2), "trim", 0.03);
    }
    add(parts, "trim", box(0.5, LN, WALL - 0.45, WALL, s > 0 ? HW : -HW - 0.3, s > 0 ? HW + 0.3 : -HW));
  }
  add(parts, "stone", box(LN * 0.45 - 1, LN * 0.45 + 1, WALL, WALL + 3.2, -HW - 0.1, -HW + 0.5));
  add(parts, "dark", box(LN * 0.45 - 0.35, LN * 0.45 + 0.35, WALL + 1, WALL + 2.4, -HW - 0.15, -HW + 0.55));
  churchFront(parts, S);
  // terrace with low parapets at both ends, steps down to the square; buried steps just disappear into the slope
  const [z0, z1] = terraceSpan();
  add(parts, "trim", box(-TERRACE.depth, -1, -S, 0, z0, z1));
  for (const z of [z0, z1]) add(parts, "trim", box(-TERRACE.depth, -1, 0, 0.85, z - 0.2, z + 0.2));
  for (let k = 1; k <= steps; k++) add(parts, "trim", box(-TERRACE.depth - k * TERRACE.run, -TERRACE.depth - (k - 1) * TERRACE.run, -S, -k * TERRACE.rise, z0, z1));
  return merge(parts);
}

/** Polygonal apse at the end of the nave, with round-arched windows and a tiled half-cone roof. */
function apse(parts: Parts, HW: number, LN: number, S: number) {
  const walls: number[] = [];
  const roof: number[] = [];
  const n = 7;
  const H = WALL - 2;
  const R0 = HW - 1;
  const pt = (k: number): [number, number] => {
    const a = -Math.PI / 2 + (k / n) * Math.PI;
    return [LN + Math.cos(a) * APSE, Math.sin(a) * R0];
  };
  for (let k = 0; k < n; k++) {
    const [x0, z0] = pt(k);
    const [x1, z1] = pt(k + 1);
    walls.push(x0, -S, z0, x1, H, z1, x1, -S, z1, x0, -S, z0, x0, H, z0, x1, H, z1);
    const e = 1.06;
    roof.push(LN + (x0 - LN) * e, H - 0.3, z0 * e, LN, H + 3.8, 0, LN + (x1 - LN) * e, H - 0.3, z1 * e);
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2];
    if (k > 0 && k < n - 1) {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(roundArch(1.1, 5.5, 9.2)), { depth: 0.06, bevelEnabled: false, curveSegments: 8 });
      add(parts, "glass", g.rotateY(Math.atan2(mx - LN, mz)).translate(LN + (mx - LN) * 1.003, 0, mz * 1.003));
    }
  }
  for (const [list, role, up] of [[walls, "stone", false], [roof, "roof", true]] as const) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(list, 3));
    faceOut(g, LN, up);
    add(parts, role, g);
  }
}

/** A window or moulding on a flank wall facing ±z (side = ±1), as a thin slab on the wall face. */
function onFlank(parts: Parts, x: number, z: number, side: 1 | -1, outline: THREE.Vector2[], role: "glass" | "trim", proud = 0.06) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: proud, bevelEnabled: false, curveSegments: 8 });
  if (side < 0) g.rotateY(Math.PI);
  add(parts, role, g.translate(x, 0, z));
}

/** Points every triangle away from the apse centre (x = cx, z = 0), or up for the roof, flipping the winding where needed. */
function faceOut(g: THREE.BufferGeometry, cx: number, up: boolean) {
  const p = g.attributes.position.array as Float32Array;
  const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < p.length; i += 9) {
    a.fromArray(p, i);
    b.fromArray(p, i + 3);
    c.fromArray(p, i + 6);
    n.subVectors(b, a).cross(c.clone().sub(a));
    const out = up ? n.y : n.x * ((a.x + b.x + c.x) / 3 - cx) + n.z * ((a.z + b.z + c.z) / 3);
    if (out < 0) for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]];
  }
  g.computeVertexNormals();
}
