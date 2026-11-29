import { describe, expect, it } from "vitest";
import { MEASURES } from "../src/game/measures";
import { initialCity } from "../src/game/rules";
import { priceMatch, yesAnswers } from "./estimate";
import { pinnedCost, type ReactRequest } from "./game-ai";

describe("yesAnswers", () => {
  it("keeps answers at or above one half, likeliest first", () => {
    expect(yesAnswers({ "add:lighting": 0.93, "add:lighting_strong": 0.95, "add:cctv": 0.04, "remove:benches": 0.5 })).toEqual([
      "add:lighting_strong",
      "add:lighting",
      "remove:benches",
    ]);
  });
});

describe("priceMatch", () => {
  it("has no price for text that matched nothing", () => {
    expect(priceMatch(MEASURES, [], { add: [], remove: [] })).toEqual({ cost: null, measures: [], removed: [] });
  });

  it("prices the likelier of two contradicting measures", () => {
    expect(priceMatch(MEASURES, [], { add: ["lighting_strong", "lighting", "benches"], remove: [] })).toEqual({ cost: 24, measures: ["lighting_strong", "benches"], removed: [] });
  });

  it("charges nothing for taking a measure away", () => {
    expect(priceMatch(MEASURES, ["cctv"], { add: [], remove: ["cctv"] })).toEqual({ cost: 0, measures: [], removed: ["cctv"] });
  });
});

describe("pinnedCost", () => {
  const city = { ...initialCity(), budget: 10, measures: { "camps-elisis": ["lighting"] } };
  const req = (measures?: string[]): ReactRequest => ({
    situation: { id: "racofosc", placeId: "camps-elisis", title: "t", context: "c", timeOfDay: "night", involved: ["laia"] },
    decision: "més llum",
    measures,
    city: { ...city, history: [] },
  });

  it("re-derives the cost from the measure ids, so the route can refuse what the budget can't pay", () => {
    expect(pinnedCost(req(["cctv"]))).toBe(22);
    expect(pinnedCost(req(["cctv"]))).toBeGreaterThan(city.budget);
  });

  it("doesn't charge for what's already built at the place", () => {
    expect(pinnedCost(req(["lighting", "bins"]))).toBe(3);
  });

  it("is zero when the model picks the measures", () => {
    expect(pinnedCost(req())).toBe(0);
  });
});
