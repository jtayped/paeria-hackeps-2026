import * as THREE from "three";
import { hash } from "../geometry";
import type { Role } from "./materials";
import { add, box, merge, type Built, type Parts } from "./shapes";
import type { BarKind } from "./table";

/**
 * Bar fronts and balconies along a residential block, in the frontage's frame: x along the wall, z out from
 * it, y up from the building's base. Read off the Zona Alta blocks round Plaça de Ricard Vinyes: eight to
 * eleven storeys of flats with continuous balconies and yellow awnings over a ground floor of bars.
 */

/** How far the fronts reach out from the wall: awnings, the disco's canopy and its rope line. */
export const FRONT_DEPTH = 1.8;

const SIGNS: Role[] = ["neon-red", "neon-teal", "neon-yellow", "neon-blue"];
const AWNINGS: Role[] = ["door", "green", "blue", "orange", "yellow"];

/** Ground floor, glazing and sign heights for a ground floor `g` metres tall. */
const levels = (g: number) => ({ glass: g - 0.8, signTop: g - 0.15 });

export function buildFrontage(name: string, length: number, units: BarKind[], storeys: { count: number; height: number } | undefined, sink: number): Built {
  const parts: Parts = {};
  const g = storeys?.height ?? 3.2;
  const w = length / units.length;
  units.forEach((kind, i) => {
    const seed = hash(`${name}:${i}`);
    const [u0, u1] = [i * w + 0.25, (i + 1) * w - 0.25];
    if (kind === "disco") disco(parts, u0, u1, g, sink, SIGNS[Math.floor(seed * SIGNS.length)]);
    else bar(parts, kind, u0, u1, g, sink, seed);
  });
  // pilasters between the units and at both ends
  for (let i = 0; i <= units.length; i++) add(parts, "trim", box(i * w - 0.25, i * w + 0.25, -sink, g, 0, 0.12));
  if (storeys) balconies(parts, name, length, storeys);
  return merge(parts);
}

/** A glazed bar or restaurant front: lit glass in thin frames, a door, a dark fascia with a neon edge and icon, and a striped awning. */
function bar(parts: Parts, kind: BarKind, u0: number, u1: number, g: number, sink: number, seed: number) {
  const { glass, signTop } = levels(g);
  const sign = SIGNS[Math.floor(seed * SIGNS.length)];
  add(parts, "lit", box(u0, u1, -sink, glass, 0, 0.05));
  for (let u = u0; u <= u1 + 0.01; u += (u1 - u0) / Math.max(1, Math.round((u1 - u0) / 1.3))) add(parts, "dark", box(u - 0.04, u + 0.04, 0, glass, 0, 0.09));
  add(parts, "dark", box(u0, u1, glass - 0.06, glass, 0, 0.09));
  add(parts, "dark", box(u1 - 1.3, u1 - 0.3, 0, glass - 0.4, 0.05, 0.1));
  add(parts, "dark", box(u0, u1, glass + 0.1, signTop, 0, 0.22));
  for (const y of [glass + 0.12, signTop - 0.06]) add(parts, sign, box(u0 + 0.05, u1 - 0.05, y, y + 0.05, 0.22, 0.26));
  icon(parts, kind, sign, (u0 + u1) / 2, (glass + 0.1 + signTop) / 2);
  if (kind !== "gin" || seed > 0.5) awning(parts, u0 + 0.1, u1 - 0.1, glass + 0.05, AWNINGS[Math.floor(hash(`${seed}a`) * AWNINGS.length)]);
}

/** The sign's neon icon on the fascia: a cocktail glass for a gin bar, a pint for a pub, a plate and fork for a restaurant. */
function icon(parts: Parts, kind: BarKind, role: Role, u: number, y: number) {
  const z = 0.3;
  if (kind === "gin") {
    add(parts, role, new THREE.ConeGeometry(0.16, 0.2, 12).rotateX(Math.PI).translate(u, y + 0.06, z));
    add(parts, role, box(u - 0.015, u + 0.015, y - 0.12, y - 0.04, z - 0.02, z + 0.02));
    add(parts, role, box(u - 0.08, u + 0.08, y - 0.14, y - 0.12, z - 0.02, z + 0.02));
  } else if (kind === "pub") {
    add(parts, role, new THREE.CylinderGeometry(0.1, 0.09, 0.28, 12).translate(u, y, z));
    add(parts, role, new THREE.TorusGeometry(0.06, 0.018, 6, 12, Math.PI).rotateZ(-Math.PI / 2).translate(u + 0.1, y, z));
  } else {
    add(parts, role, new THREE.TorusGeometry(0.12, 0.022, 6, 20).translate(u, y, z));
    add(parts, role, box(u + 0.2, u + 0.23, y - 0.14, y + 0.14, z - 0.02, z + 0.02));
  }
}

/** A striped awning sloping out and down from the wall at `y`, with a hanging valance. */
function awning(parts: Parts, u0: number, u1: number, y: number, role: Role) {
  const [depth, drop] = [1.5, 0.5];
  const tilt = Math.atan2(drop, depth);
  const n = Math.max(2, Math.round((u1 - u0) / 0.45));
  for (let k = 0; k < n; k++) {
    const [a, b] = [u0 + ((u1 - u0) * k) / n, u0 + ((u1 - u0) * (k + 1)) / n];
    const r: Role = k % 2 ? "white" : role;
    add(parts, r, box(a, b, -0.02, 0.02, 0, Math.hypot(depth, drop)).rotateX(tilt).translate(0, y, 0.02));
    add(parts, r, box(a, b, y - drop - 0.25, y - drop, depth, depth + 0.03));
  }
}

/** A disco's door: a black front with a neon band, a canopy edged in neon and a rope line on the pavement. */
function disco(parts: Parts, u0: number, u1: number, g: number, sink: number, sign: Role) {
  const { glass } = levels(g);
  const mid = (u0 + u1) / 2;
  add(parts, "dark", box(u0, u1, -sink, g, 0, 0.06));
  add(parts, "lit", box(mid - 0.9, mid + 0.9, 0, 2.3, 0.06, 0.08));
  for (const [a, b] of [[mid - 1, mid - 0.9], [mid + 0.9, mid + 1]]) add(parts, "neon-blue", box(a, b, 0, 2.4, 0.06, 0.12));
  add(parts, "neon-blue", box(mid - 1, mid + 1, 2.3, 2.4, 0.06, 0.12));
  add(parts, sign, box(u0 + 0.2, u1 - 0.2, g - 0.45, g - 0.2, 0.06, 0.14));
  add(parts, "dark", box(mid - 1.8, mid + 1.8, glass + 0.1, glass + 0.3, 0, FRONT_DEPTH));
  add(parts, "neon-teal", box(mid - 1.82, mid + 1.82, glass + 0.12, glass + 0.2, FRONT_DEPTH, FRONT_DEPTH + 0.04));
  for (const s of [-1, 1]) add(parts, "neon-teal", box(mid + s * 1.8 - 0.02, mid + s * 1.8 + 0.02, glass + 0.12, glass + 0.2, 0, FRONT_DEPTH));
  // stanchions and red rope either side of the door
  for (const s of [-1, 1]) {
    const posts = [1.3, 2.3, 3.3].map((d) => mid + s * d);
    for (const p of posts) add(parts, "bronze", new THREE.CylinderGeometry(0.03, 0.05, 0.95, 8).translate(p, 0.475, FRONT_DEPTH - 0.3));
    add(parts, "door", box(Math.min(...posts), Math.max(...posts), 0.78, 0.82, FRONT_DEPTH - 0.32, FRONT_DEPTH - 0.28));
  }
}

/**
 * Balconies on every floor above the ground floor, in flats about 4 m wide, some left out: a slab, a solid
 * parapet with a dark rail, and on some a yellow awning pulled half down over the window.
 */
function balconies(parts: Parts, name: string, length: number, storeys: { count: number; height: number }) {
  const n = Math.max(1, Math.round(length / 4.2));
  const w = length / n;
  for (let k = 1; k < storeys.count; k++) {
    const y = k * storeys.height;
    for (let j = 0; j < n; j++) {
      const r = hash(`${name}:${k}:${j}`);
      if (r < 0.2) continue;
      const [a, b] = [j * w + 0.2, (j + 1) * w - 0.2];
      add(parts, "trim", box(a, b, y - 0.12, y + 0.06, 0, 1.05));
      add(parts, "white", box(a, b, y + 0.06, y + 0.95, 0.98, 1.05));
      for (const e of [a, b - 0.05]) add(parts, "white", box(e, e + 0.05, y + 0.06, y + 0.95, 0, 1.05));
      add(parts, "iron", box(a, b, y + 0.95, y + 1, 0.96, 1.07));
      if (r > 0.62) add(parts, "yellow", box(a + 0.1, b - 0.1, -0.02, 0.02, 0, 1.0).rotateX(0.75).translate(0, y + storeys.height - 0.3, 0.05));
    }
  }
}
