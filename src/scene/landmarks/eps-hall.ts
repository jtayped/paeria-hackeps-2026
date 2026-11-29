import { add, box, profile, type Parts } from "./shapes";

/** Hall span in the building's frame: along x, and across from the wing (the skylight slot) out to the square. */
const X0 = 7.5;
const X1 = 45.5;
const Z_WING = 18.3;
const Z0 = 21.1;
const Z1 = 43.3;
/** Roof height over the hall floor at the wing side and at the square side. */
const HI = 9.5;
const LO = 6.5;

/**
 * The one-storey hall on the square side of the EPS: dark metal cladding with vertical seams, a monopitch
 * roof falling towards the square under solar panels and a white edge that overhangs both ends, glazed
 * ends, a strip window and glass doors onto the square, and a skylight slot along the wing. Its floor is
 * `low` (the square's level, below the entrance floor); walls reach `sink` below the entrance floor.
 */
export function epsHall(parts: Parts, low: number, sink: number) {
  const [hi, lo] = [low + HI, low + LO];
  const roofAt = (z: number) => hi + ((lo - hi) * (z - Z0)) / (Z1 - Z0);
  add(parts, "slate", profile([[Z0, -sink], [Z1, -sink], [Z1, lo], [Z0, hi]], X0, X1));
  for (const [a, b] of [[10.3, 15.4], [39.4, X1]]) add(parts, "slate", box(a, b, -sink, hi, Z_WING, Z0));
  add(parts, "glass", box(15.4, 39.4, hi - 0.45, hi - 0.35, Z_WING, Z0));
  add(parts, "white", profile([[Z0 - 0.3, roofAt(Z0 - 0.3)], [Z1 + 0.6, roofAt(Z1 + 0.6)], [Z1 + 0.6, roofAt(Z1 + 0.6) + 0.35], [Z0 - 0.3, roofAt(Z0 - 0.3) + 0.35]], X0 - 1.2, X1 + 1.2));
  const top = (z: number) => roofAt(z) + 0.36;
  add(parts, "solar", profile([[Z0 + 0.6, top(Z0 + 0.6)], [Z1 - 0.6, top(Z1 - 0.6)], [Z1 - 0.6, top(Z1 - 0.6) + 0.1], [Z0 + 0.6, top(Z0 + 0.6) + 0.1]], X0 + 0.8, X1 - 0.8));
  for (let x = X0 + 2.6; x < X1 - 1; x += 2.6)
    add(parts, "white", profile([[Z0 + 0.6, top(Z0 + 0.6) + 0.1], [Z1 - 0.6, top(Z1 - 0.6) + 0.1], [Z1 - 0.6, top(Z1 - 0.6) + 0.13], [Z0 + 0.6, top(Z0 + 0.6) + 0.13]], x - 0.05, x + 0.05));
  glazedEnd(parts, X1, 1, low, roofAt);
  glazedEnd(parts, X0, -1, low, roofAt);
  // the square side: seams, a strip window, glass doors under a white canopy
  for (let x = X0 + 1.5; x < X1; x += 1.5) add(parts, "iron", box(x - 0.03, x + 0.03, low, lo, Z1, Z1 + 0.04));
  add(parts, "glass", box(11, 21.5, low + 2.2, low + 2.8, Z1, Z1 + 0.06));
  add(parts, "glass", box(30.5, 42, low + 2.2, low + 2.8, Z1, Z1 + 0.06));
  add(parts, "glass", box(23, 29, low, low + 3, Z1, Z1 + 0.07));
  for (const x of [23, 24.5, 26, 27.5, 29]) add(parts, "iron", box(x - 0.04, x + 0.04, low, low + 3, Z1, Z1 + 0.1));
  add(parts, "white", box(22.4, 29.6, low + 3.15, low + 3.4, Z1, Z1 + 1.8));
}

/** A curtain wall across one end of the hall (x = `x`, facing `side`), following the roof slope, with mullions and two transoms. */
function glazedEnd(parts: Parts, x: number, side: 1 | -1, low: number, roofAt: (z: number) => number) {
  const [za, zb] = [Z0 + 1, Z1 - 0.8];
  const xx = (a: number, b: number): [number, number] => (side > 0 ? [x + a, x + b] : [x - b, x - a]);
  add(parts, "glass", profile([[za, low + 0.2], [zb, low + 0.2], [zb, roofAt(zb) - 0.5], [za, roofAt(za) - 0.5]], ...xx(0, 0.06)));
  for (let z = za; z <= zb + 0.01; z += (zb - za) / 10) add(parts, "iron", box(...xx(0, 0.12), low, roofAt(z) - 0.4, z - 0.05, z + 0.05));
  for (const y of [2.6, 5.2]) add(parts, "iron", box(...xx(0, 0.12), low + y - 0.05, low + y + 0.05, za, zb));
}
