import { describe, expect, it } from "vitest";
import { inkWidth, quality, TOP_QUALITY } from "./quality";

describe("quality", () => {
  it("drops ambient occlusion before the pixel ratio", () => {
    expect(quality(TOP_QUALITY, 2)).toEqual({ dpr: 1.75, ao: true, msaa: 0 });
    expect(quality(TOP_QUALITY - 1, 2)).toEqual({ dpr: 1.75, ao: false, msaa: 0 });
    expect(quality(0, 2)).toEqual({ dpr: 1, ao: false, msaa: 4 });
  });

  it("keeps MSAA only at low pixel ratios", () => {
    expect(quality(TOP_QUALITY, 1).msaa).toBe(4);
    expect(quality(TOP_QUALITY, 1.25).msaa).toBe(4);
    expect(quality(TOP_QUALITY, 1.5).msaa).toBe(0);
  });
});

describe("inkWidth", () => {
  it("scales with the pixel ratio so lines keep their on-screen width", () => {
    expect(inkWidth(1, 1)).toBe(1);
    expect(inkWidth(1, 2)).toBe(2);
    expect(inkWidth(1, 3)).toBe(3);
  });

  it("never goes below one device pixel or above three times the CSS width", () => {
    expect(inkWidth(1, 0.5)).toBe(1);
    expect(inkWidth(1, 4)).toBe(3);
  });
});
