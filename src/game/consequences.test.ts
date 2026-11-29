import { describe, expect, it } from "vitest";
import { measureEffects, nearestPlace } from "./consequences";
import fallbacks from "./fallbacks.json";
import { MEASURES } from "./measures";
import { applyPending, applyResult, initialCity, sanitize, type SanitizeContext } from "./rules";
import type { RawReactionResult } from "./schema";
import { ROUND_OPENERS, SEASON } from "./situations";
import type { CitizenId } from "./types";
import { startWave, upkeepOf } from "./waves";

const zero = { seguretat: 0, inclusio: 0, activitat: 0, soroll: 0, neteja: 0 };
const raw = (involved: CitizenId[], over: Partial<RawReactionResult> = {}): RawReactionResult => ({
  interpretation: "x",
  feasible: true,
  measures_added: [],
  measures_removed: [],
  new_measures: [],
  reactions: involved.map((c) => ({ citizen: c, mood: "neutral", satisfaction_delta: 0, quote: "q", reason: "r" })),
  indicator_deltas: zero,
  follow_up: null,
  follow_up_deltas: zero,
  ...over,
});
const HANDCRAFTED = [...SEASON, ...Object.values(ROUND_OPENERS)];
const situation = (id: string) => HANDCRAFTED.find((s) => s.id === id)!;
const ctxFor = (id: string, over: Partial<SanitizeContext> = {}): SanitizeContext => {
  const s = situation(id);
  return { placeId: s.placeId, night: s.timeOfDay === "night", existing: [], catalogue: MEASURES, involved: s.involved, ...over };
};

describe("preset options", () => {
  it("build their own measures and cost what they show, whatever the model picks", () => {
    const s = situation("gossos");
    const option = s.options[0];
    const r = sanitize(raw(s.involved, { feasible: false, measures_added: ["dog_area"] }), ctxFor("gossos", { preset: option.measures }));
    expect(r.feasible).toBe(true);
    expect(r.measures_added).toEqual(option.measures);
    expect(r.cost).toBe(option.cost);
  });

  it("don't charge again for a measure already built", () => {
    const option = situation("exams").options[1];
    const r = sanitize(raw(situation("exams").involved), ctxFor("exams", { existing: ["benches"], preset: option.measures }));
    expect(r.measures_added).toEqual(["lighting"]);
    expect(r.cost).toBe(MEASURES.lighting.cost);
  });

  it("every stored fallback applies cleanly to its situation", () => {
    for (const s of HANDCRAFTED)
      for (const o of s.options) {
        const stored = (fallbacks as unknown as Record<string, RawReactionResult>)[o.id];
        expect(stored, o.id).toBeDefined();
        const r = sanitize(stored, ctxFor(s.id, { preset: o.measures }));
        expect(r.reactions.map((x) => x.citizen).sort(), o.id).toEqual([...s.involved].sort());
      }
  });
});

describe("measure effects", () => {
  it("weigh noise and safety more at night", () => {
    expect(measureEffects(MEASURES, ["lighting"], [], true).now.seguretat).toBe(12);
    expect(measureEffects(MEASURES, ["lighting"], [], false).now.seguretat).toBe(8);
  });

  it("reverse when a measure is removed", () => {
    expect(measureEffects(MEASURES, [], ["bins"], false).now).toEqual({ neteja: -6 });
  });

  it("make the same decision land differently on different citizens", () => {
    const s = situation("aire");
    const r = sanitize(raw(s.involved), ctxFor("aire", { preset: ["low_emission_zone"] }));
    const by = Object.fromEntries(r.reactions.map((x) => [x.citizen, x.satisfaction_delta]));
    expect(by.toni).toBeLessThan(-10);
    expect(by.carme).toBeGreaterThan(10);
  });
});

describe("spill and pending changes", () => {
  it("push part of the problem to the nearest place", () => {
    const r = sanitize(raw(situation("aire").involved), ctxFor("aire", { preset: ["low_emission_zone"] }));
    expect(r.spill).toEqual({ placeId: nearestPlace("carrer-major"), deltas: MEASURES.low_emission_zone.spill });
    const city = applyResult(initialCity(), situation("aire"), "d", r);
    const before = initialCity().indicators[r.spill!.placeId];
    expect(city.indicators[r.spill!.placeId].soroll).toBe(before.soroll + 4);
  });

  it("leave works and follow-ups for the next situation", () => {
    const s = situation("exams");
    const r = sanitize(raw(s.involved, { follow_up: "la gent torna a la plaça", follow_up_deltas: { ...zero, activitat: 9 } }), ctxFor("exams", { preset: ["cctv"] }));
    expect(r.indicator_deltas.seguretat).toBe(0);
    expect(r.pending).toEqual([
      { placeId: "eps-cappont", deltas: { seguretat: 12, inclusio: -4 }, text: "acaben les obres: càmeres de vigilància", works: ["cctv"] },
      { placeId: "eps-cappont", deltas: { activitat: 5 }, text: "la gent torna a la plaça" },
    ]);
    const city = applyResult(initialCity(), s, "d", r);
    expect(city.pending).toHaveLength(2);
    const later = applyPending(city);
    expect(later.pending).toEqual([]);
    expect(later.indicators["eps-cappont"].seguretat).toBe(city.indicators["eps-cappont"].seguretat + 12);
  });
});

describe("startWave", () => {
  it("charges the services' upkeep, lets built measures keep acting, and lets feelings fade", () => {
    const city = initialCity();
    city.measures["sant-joan"] = ["terrace_late"];
    city.measures["maria-rubies"] = ["mediator"];
    city.satisfaction.pol = 15;
    const next = startWave(city);
    expect(upkeepOf(city)).toBe(MEASURES.mediator.upkeep);
    expect(next.budget).toBe(100 - MEASURES.mediator.upkeep!);
    expect(next.indicators["sant-joan"].soroll).toBe(city.indicators["sant-joan"].soroll + 3);
    expect(next.satisfaction.montse).toBeLessThan(city.satisfaction.montse);
    // pol lives at maria rúbies: the mediator's echo (inclusio +1.5 × 0.8) takes him to 16.2, then a fifth of the way to 55
    expect(next.satisfaction.pol).toBe(24);
  });
});
