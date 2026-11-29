import { describe, expect, it } from "vitest";
import { CITIZENS } from "./citizens";
import { ACCESSORIES, citizenLookSchema, HAIR_STYLES, TOPS } from "./look";
import { lookFromSeed } from "./look-seed";

const looks = Array.from({ length: 2000 }, (_, i) => lookFromSeed(i));

describe("citizen looks", () => {
  it("accepts every look the seed mixer makes", () => {
    for (const look of looks) expect(citizenLookSchema.safeParse(look).success).toBe(true);
  });

  it("gives the same look for the same seed and reaches every part", () => {
    expect(lookFromSeed(42)).toEqual(lookFromSeed(42));
    const seen = (f: (l: (typeof looks)[number]) => string[]) => new Set(looks.flatMap(f));
    expect(seen((l) => [l.hair.style])).toEqual(new Set(HAIR_STYLES));
    expect(seen((l) => [l.top.kind])).toEqual(new Set(TOPS));
    expect(seen((l) => l.accessories.items)).toEqual(new Set(ACCESSORIES));
  });

  it("rejects unknown parts, made-up colours and repeated accessories", () => {
    const base = lookFromSeed(1);
    expect(citizenLookSchema.safeParse({ ...base, hair: { ...base.hair, style: "dreadlocks" } }).success).toBe(false);
    expect(citizenLookSchema.safeParse({ ...base, top: { ...base.top, color: "#ff0000" } }).success).toBe(false);
    expect(citizenLookSchema.safeParse({ ...base, accessories: { items: ["glasses", "glasses"], color: "red" } }).success).toBe(false);
  });

  it("validates the hand-written citizens", () => {
    for (const c of Object.values(CITIZENS)) expect(citizenLookSchema.safeParse(c.look).success, c.id).toBe(true);
  });
});
