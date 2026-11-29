import { describe, expect, it } from "vitest";
import { MEASURES } from "./measures";
import { applyResult, convivencia, initialCity, sanitize, type SanitizeContext } from "./rules";
import type { RawReactionResult } from "./schema";
import { SEASON } from "./situations";
import { CITIZEN_IDS } from "./types";
import type { CitizenId } from "./types";

const all = [...CITIZEN_IDS] as CitizenId[];
const ctx = (over: Partial<SanitizeContext> = {}): SanitizeContext => ({ placeId: "sant-joan", night: false, existing: [], catalogue: MEASURES, involved: all, ...over });

const raw = (over: Partial<RawReactionResult> = {}): RawReactionResult => ({
  interpretation: "x",
  feasible: true,
  measures_added: ["terrace_late"],
  measures_removed: [],
  new_measures: [],
  reactions: CITIZEN_IDS.map((c, i) => ({ citizen: c, mood: "neutral", satisfaction_delta: i * 20 - 50, quote: "q", reason: "r" })),
  indicator_deltas: { seguretat: 50, inclusio: -50, activitat: 3, soroll: 4, neteja: 0 },
  follow_up: "f",
  follow_up_deltas: { seguretat: 0, inclusio: 0, activitat: 0, soroll: 0, neteja: 0 },
  ...over,
});

const fountain = {
  id: "water fountain!",
  label: "font nova",
  tier: "medium" as const,
  raises: ["inclusio" as const],
  lowers: [],
  service: false,
  replaces: ["benches", "nope"],
  prop: "planter" as const,
};

describe("sanitize", () => {
  it("takes indicator changes from the measure, with the model's adjustment capped at 3", () => {
    const r = sanitize(raw(), ctx());
    expect(r.cost).toBe(4);
    expect(r.indicator_deltas).toEqual({ seguretat: 3, inclusio: -7, activitat: 15, soroll: 15, neteja: -5 });
  });

  it("takes satisfaction from the citizens' interests, with the model's adjustment capped at 5, winners first", () => {
    const r = sanitize(raw(), ctx());
    const by = Object.fromEntries(r.reactions.map((x) => [x.citizen, x]));
    // karim: activitat 0.9 × 12 + neteja 0.3 × −5 + likes late terraces 10, then −5 from the model
    expect(by.karim.satisfaction_delta).toBe(14);
    expect(by.montse).toMatchObject({ satisfaction_delta: -25, mood: "angry" });
    expect(r.reactions[0].satisfaction_delta).toBeGreaterThanOrEqual(r.reactions.at(-1)!.satisfaction_delta);
  });

  it("drops unknown measures and ones that contradict an earlier one", () => {
    const r = sanitize(raw({ measures_added: ["terrace_late", "terrace_setback", "rocket_launch"] }), ctx());
    expect(r.measures_added).toEqual(["terrace_late"]);
  });

  it("removes a built measure that the new one replaces", () => {
    const r = sanitize(raw({ measures_added: ["terrace_setback"] }), ctx({ existing: ["terrace_late"] }));
    expect(r.measures_removed).toContain("terrace_late");
  });

  it("changes nothing when the decision is not feasible", () => {
    const r = sanitize(raw({ feasible: false, new_measures: [fountain] }), ctx());
    expect(r.cost).toBe(0);
    expect(r.measures_added).toEqual([]);
    expect(r.new_measure).toBeNull();
    expect(r.reactions.every((x) => x.satisfaction_delta === 0)).toBe(true);
  });

  it("prices a new measure and sizes its effects by its tier, never by the model, and keeps only known replacements", () => {
    const r = sanitize(raw({ measures_added: ["water fountain!"], new_measures: [fountain] }), ctx({ existing: ["benches"] }));
    expect(r.new_measure).toMatchObject({ id: "water_fountain", cost: 10, effects: { inclusio: 6 }, replaces: ["benches"] });
    expect(r.measures_added).toEqual(["water_fountain"]);
    expect(r.measures_removed).toEqual(["benches"]);
    expect(r.cost).toBe(10);
  });

  it("costs nothing for a decision with no measure", () => {
    expect(sanitize(raw({ measures_added: [] }), ctx()).cost).toBe(0);
  });

  it("keeps only the involved citizens and rejects a result missing one", () => {
    const involved: CitizenId[] = ["karim", "montse", "jordi", "pol"];
    expect(sanitize(raw(), ctx({ involved })).reactions.map((r) => r.citizen).sort()).toEqual([...involved].sort());
    expect(() => sanitize(raw({ reactions: raw().reactions.filter((r) => r.citizen !== "pol") }), ctx({ involved }))).toThrow();
  });
});

describe("city", () => {
  it("applies a result, spends budget and records the situation title", () => {
    const city = applyResult(initialCity(), SEASON[0], "d", sanitize(raw(), ctx()));
    expect(city.budget).toBe(96);
    expect(city.measures["sant-joan"]).toEqual(["terrace_late"]);
    // laia lives far from sant joan: half of activitat 0.4 × 12, plus 5 from the model
    expect(city.satisfaction.laia).toBe(62);
    expect(city.history[0].title).toBe(SEASON[0].title);
  });

  it("adds a new measure to the run's catalogue", () => {
    const city = applyResult(initialCity(), SEASON[0], "d", sanitize(raw({ measures_added: [], new_measures: [fountain] }), ctx()));
    expect(city.catalogue.water_fountain.cost).toBe(10);
    expect(city.measures["sant-joan"]).toEqual(["water_fountain"]);
    expect(MEASURES.water_fountain).toBeUndefined();
  });

  it("scores a split city below a lukewarm one", () => {
    const split = initialCity();
    const lukewarm = initialCity();
    CITIZEN_IDS.forEach((c, i) => {
      split.satisfaction[c] = i < 4 ? 80 : 20;
      lukewarm.satisfaction[c] = 50;
    });
    expect(convivencia(split)).toBeLessThan(convivencia(lukewarm));
  });
});
