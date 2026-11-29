import type { Side } from "./facade";
import { tracery } from "./facade";
import { add, box, prism, type Parts } from "./shapes";

/** The cloister in the Seu Vella's frame: centre, half the outer side, half the garth's side, and the galleries' height. */
const C = { u: 3, v: 1, half: 27, garth: 13.5, h: 12 };

const square = (half: number, grow = 0): [number, number][] => {
  const h = half + grow;
  return [[C.u - h, C.v - h], [C.u + h, C.v - h], [C.u + h, C.v + h], [C.u - h, C.v + h]];
};

/**
 * The Gothic cloister west of the church: flat-roofed galleries round a garden, huge traceried arches
 * between buttresses on the two outer sides that face the city and open arcades round the garth, and the
 * lower chapter wing along its north-west side.
 */
export function cloister(parts: Parts) {
  add(parts, "stone", prism(square(C.half), -1, C.h, [square(C.garth)]));
  add(parts, "trim", prism(square(C.half, 0.35), C.h - 0.6, C.h + 0.1, [square(C.garth, -0.35)]));
  add(parts, "garden", prism(square(C.garth), -1, 0.12));
  // chapter wing
  add(parts, "stone", box(-19, 32, -1, 9, -44, C.v - C.half));
  add(parts, "roof", box(-19.3, 32, 9, 9.5, -44.3, C.v - C.half));

  // outer sides toward the city: four bays each, clear of the bell tower at the corner between them
  const outer: [Side, number, number[]][] = [
    ["+v", C.v + C.half, [-13, -2.5, 8, 18.5]],
    ["-u", C.u - C.half, [-20, -9.5, 1, 11.5]],
  ];
  for (const [side, plane, bays] of outer) {
    for (const at of bays) tracery(parts, side, plane, at, 6, 2, 5.2, 4);
    for (let k = 0; k < bays.length - 1; k++) {
      const m = (bays[k] + bays[k + 1]) / 2;
      add(parts, "shade", side[1] === "v" ? box(m - 0.7, m + 0.7, -1, C.h - 1, plane, plane + 1.2) : box(plane - 1.2, plane, -1, C.h - 1, m - 0.7, m + 0.7));
    }
  }
  // garth sides: three open arcades each, facing the garden
  const g = C.garth;
  const inner: [Side, number, number][] = [
    ["-v", C.v + g, C.u],
    ["+v", C.v - g, C.u],
    ["-u", C.u + g, C.v],
    ["+u", C.u - g, C.v],
  ];
  for (const [side, plane, mid] of inner) for (const d of [-8.8, 0, 8.8]) tracery(parts, side, plane, mid + d, 6.6, 0.4, 4.8, 4, "dark");
}
