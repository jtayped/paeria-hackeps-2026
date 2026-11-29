import { describe, expect, it } from "vitest";
import { easeVelocity, groundSpeed, keysToDirection } from "./keyboard-move";

describe("keysToDirection", () => {
  it("maps wasd, arrows, q and e", () => {
    expect(keysToDirection(["KeyW"])).toEqual([1, 0, 0]);
    expect(keysToDirection(["ArrowLeft", "ArrowDown"])).toEqual([-1, -1, 0]);
    expect(keysToDirection(["KeyE"])).toEqual([0, 0, 1]);
  });
  it("cancels opposite keys and caps doubled ones", () => {
    expect(keysToDirection(["KeyW", "KeyS"])).toEqual([0, 0, 0]);
    expect(keysToDirection(["KeyW", "ArrowUp"])).toEqual([1, 0, 0]);
  });
});

describe("groundSpeed", () => {
  it("scales with distance and shift", () => {
    expect(groundSpeed(200, false)).toBe(2 * groundSpeed(100, false));
    expect(groundSpeed(100, true)).toBeGreaterThan(groundSpeed(100, false));
  });
});

describe("easeVelocity", () => {
  it("gives the same result for one long step as for many short ones", () => {
    let v = 0;
    for (let i = 0; i < 10; i++) v = easeVelocity(v, 10, 0.01);
    expect(v).toBeCloseTo(easeVelocity(0, 10, 0.1), 6);
  });
  it("approaches the target without overshooting", () => {
    expect(easeVelocity(0, 10, 0.016)).toBeGreaterThan(0);
    expect(easeVelocity(0, 10, 5)).toBeLessThanOrEqual(10);
  });
});
