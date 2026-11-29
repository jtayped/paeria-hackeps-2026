import { describe, expect, it } from "vitest";
import { PLACES, startIndicators } from "./places";

describe("startIndicators", () => {
  it("starts an unbuilt lot dirtier and less safe than the same square without it", () => {
    const { lot_area_m2: _, ...facts } = PLACES.boters.facts;
    const square = startIndicators({ ...PLACES.boters, facts });
    expect(PLACES.boters.startIndicators.neteja).toBeLessThan(square.neteja);
    expect(PLACES.boters.startIndicators.seguretat).toBeLessThan(square.seguretat);
  });
});
