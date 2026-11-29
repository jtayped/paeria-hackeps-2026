import { describe, expect, it } from "vitest";
import fallbacks from "./fallbacks.json";
import { MEASURES, priceMeasures } from "./measures";
import { DO_NOTHING, optionsOf, sanitize } from "./rules";
import type { RawReactionResult } from "./schema";
import { SEASON } from "./situations";
import { CITIZEN_IDS } from "./types";

const raw = (over: Partial<RawReactionResult> = {}): RawReactionResult => ({
  interpretation: "x",
  feasible: true,
  measures_added: ["cctv"],
  measures_removed: ["benches"],
  new_measures: [],
  reactions: CITIZEN_IDS.map((c) => ({ citizen: c, mood: "neutral", satisfaction_delta: 0, quote: "q", reason: "r" })),
  indicator_deltas: { seguretat: 0, inclusio: 0, activitat: 0, soroll: 0, neteja: 0 },
  follow_up: null,
  follow_up_deltas: { seguretat: 0, inclusio: 0, activitat: 0, soroll: 0, neteja: 0 },
  ...over,
});

describe("priceMeasures", () => {
  it("sums the table costs of what gets built", () => {
    expect(priceMeasures(MEASURES, [], ["lighting", "benches"])).toEqual({ measures: ["lighting", "benches"], cost: 20 });
  });

  it("doesn't charge for measures already built or contradicting an earlier one", () => {
    expect(priceMeasures(MEASURES, ["benches"], ["lighting", "lighting_strong", "benches"])).toEqual({ measures: ["lighting"], cost: 14 });
  });

  it("ignores ids that aren't in the catalogue", () => {
    expect(priceMeasures(MEASURES, [], ["made_up", "bins"])).toEqual({ measures: ["bins"], cost: 3 });
  });
});

describe("a typed decision pinned by its preview", () => {
  const ctx = { placeId: "camps-elisis", night: false, catalogue: MEASURES, involved: [...CITIZEN_IDS] };

  it("is charged what the preview priced, whatever the model names", () => {
    const pinned = priceMeasures(MEASURES, ["benches"], ["lighting", "benches"]);
    const result = sanitize(raw(), { ...ctx, existing: ["benches"], preset: pinned.measures, removed: [] });
    expect(result.measures_added).toEqual(["lighting"]);
    expect(result.measures_removed).toEqual([]);
    expect(result.cost).toBe(pinned.cost);
  });

  it("takes away the built measures the preview found, for free", () => {
    const result = sanitize(raw(), { ...ctx, existing: ["cctv"], preset: [], removed: ["cctv"] });
    expect(result.measures_removed).toEqual(["cctv"]);
    expect(result.cost).toBe(0);
  });
});

describe("no fer res", () => {
  it("is offered in every situation, free", () => {
    for (const s of SEASON) expect(optionsOf(s).at(-1)).toEqual(DO_NOTHING);
    expect(DO_NOTHING.cost).toBe(0);
  });

  it("has a stored reaction for every citizen, so it works offline and with no budget", () => {
    const stored = (fallbacks as unknown as Record<string, RawReactionResult>)[DO_NOTHING.id];
    for (const s of SEASON) {
      const result = sanitize(stored, { placeId: s.placeId, night: false, existing: [], catalogue: MEASURES, involved: s.involved, preset: DO_NOTHING.measures });
      expect(result.cost).toBe(0);
      expect(result.measures_added).toEqual([]);
      expect(result.reactions).toHaveLength(s.involved.length);
    }
  });
});
