import { describe, expect, it } from "vitest";
import { MEASURES } from "./measures";
import { PLACES } from "./places";
import { applyResult, initialCity } from "./rules";
import type { RawGeneratedSituation } from "./schema";
import { ROUND_OPENERS, SEASON } from "./situations";
import { CITIZEN_IDS } from "./types";
import type { CitizenId, ReactionResult } from "./types";
import { buildSituation, needsNight, wavePlaces, waveReport } from "./waves";

const cast = [...CITIZEN_IDS] as CitizenId[];
const raw = (over: Partial<RawGeneratedSituation> = {}): RawGeneratedSituation => ({
  title: "la font que no raja",
  context: "la font de la plaça fa mesos que no funciona i a l'estiu no hi ha on beure.",
  raised_by: ["roser"],
  involved: ["roser", "pol", "karim", "nobody"],
  time_of_day: "day",
  new_measures: [{ id: "fix fountain", label: "arreglar la font", tier: "small", raises: ["inclusio"], lowers: [], service: false, replaces: [], prop: "none" }],
  options: [
    { text: "arreglar la font", measures: ["fix fountain"] },
    { text: "bancs i ombra", measures: ["benches", "shade"] },
    { text: "es queda com està", measures: [] },
  ],
  ...over,
});

describe("wavePlaces", () => {
  it("plays the handcrafted season in wave 1 and every place once in later waves", () => {
    expect(wavePlaces(1)).toEqual(SEASON.map((s) => s.placeId));
    expect([...wavePlaces(2)].sort()).toEqual(Object.keys(PLACES).sort());
    expect(wavePlaces(3)).toEqual(wavePlaces(3));
  });

  it("starts a round at its handcrafted opener's place", () => {
    for (const [wave, opener] of Object.entries(ROUND_OPENERS)) expect(wavePlaces(Number(wave))[0]).toBe(opener.placeId);
  });

  it("asks for a night situation in the last slot of a wave that has none", () => {
    const last = wavePlaces(2).length - 1;
    expect(needsNight(2, last, [{ ...SEASON[0], timeOfDay: "day" }])).toBe(true);
    expect(needsNight(2, last, [{ ...SEASON[0], timeOfDay: "night" }])).toBe(false);
    expect(needsNight(2, 0, [])).toBe(false);
  });
});

describe("buildSituation", () => {
  it("keeps only cast members, prices options from the catalogue and the tier", () => {
    const { situation, newMeasure } = buildSituation(raw(), { wave: 2, placeId: "sant-joan", cast, catalogue: MEASURES });
    expect(situation.involved).toEqual(["roser", "pol", "karim"]);
    expect(newMeasure).toMatchObject({ id: "fix_fountain", cost: 3 });
    expect(situation.options.map((o) => o.cost)).toEqual([3, MEASURES.benches.cost + MEASURES.shade.cost, 0]);
    expect(situation.options[0].measures).toEqual(["fix_fountain"]);
  });

  it("drops a new measure no option uses, and unknown measures in options", () => {
    const r = raw({ options: [{ text: "a", measures: ["laser"] }, { text: "b", measures: ["bins"] }, { text: "c", measures: [] }] });
    const { situation, newMeasure } = buildSituation(r, { wave: 2, placeId: "sant-joan", cast, catalogue: MEASURES });
    expect(newMeasure).toBeNull();
    expect(situation.options[0].measures).toEqual([]);
  });

  it("refuses a situation with fewer than three cast members", () => {
    expect(() => buildSituation(raw({ involved: ["roser", "ghost", "nobody"] }), { wave: 2, placeId: "sant-joan", cast, catalogue: MEASURES })).toThrow();
  });
});

describe("waveReport", () => {
  it("reports satisfaction changes, biggest gain first, and the extreme quotes", () => {
    const start = initialCity();
    const result: ReactionResult = {
      interpretation: "x",
      feasible: true,
      cost: 0,
      measures_added: [],
      measures_removed: [],
      reactions: [
        { citizen: "pol", mood: "happy", satisfaction_delta: 10, quote: "bé", reason: "" },
        { citizen: "montse", mood: "angry", satisfaction_delta: -12, quote: "malament", reason: "" },
      ],
      indicator_deltas: { soroll: 10 },
      spill: null,
      pending: [],
      follow_up: null,
    };
    const end = applyResult(start, SEASON[0], "d", result);
    const report = waveReport(start, end, end.history);
    expect(report.satisfaction[0]).toEqual({ citizen: "pol", delta: 10 });
    expect(report.satisfaction.at(-1)).toEqual({ citizen: "montse", delta: -12 });
    expect(report.quotes.map((q) => q.quote)).toEqual(["bé", "malament"]);
    expect(report.indicators.soroll).toBe(Math.round(10 / Object.keys(PLACES).length));
  });
});
