import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Estimate } from "@/game/types";
import { createEstimator, type EstimateState } from "./estimator";

const priced = (cost: number): Estimate => ({ cost, measures: ["lighting"], removed: [] });

function setup() {
  const calls: { text: string; signal: AbortSignal; resolve: (e: Estimate) => void }[] = [];
  const states: EstimateState[] = [];
  const estimator = createEstimator(
    (text, signal) => new Promise<Estimate>((resolve) => calls.push({ text, signal, resolve })),
    (s) => states.push(s),
  );
  return { calls, states, estimator, last: () => states.at(-1) };
}

describe("createEstimator", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("asks once, 600 ms after the last keystroke", () => {
    const { calls, estimator } = setup();
    for (const t of ["més", "més l", "més llum"]) {
      estimator.update(t);
      vi.advanceTimersByTime(300);
    }
    expect(calls).toHaveLength(0);
    vi.advanceTimersByTime(300);
    expect(calls.map((c) => c.text)).toEqual(["més llum"]);
  });

  it("aborts the request on its way when the text changes, and its late answer never lands", async () => {
    const { calls, estimator, last } = setup();
    estimator.update("més llum");
    vi.advanceTimersByTime(600);
    estimator.update("més llum i bancs");
    expect(calls[0].signal.aborted).toBe(true);
    calls[0].resolve(priced(14));
    await vi.runAllTimersAsync();
    calls[1].resolve(priced(20));
    await vi.runAllTimersAsync();
    expect(last()).toEqual({ estimate: priced(20), pending: false });
  });

  it("settles with the preview it has when the text hasn't changed", async () => {
    const { calls, estimator } = setup();
    estimator.update("més llum");
    vi.advanceTimersByTime(600);
    calls[0].resolve(priced(14));
    await vi.runAllTimersAsync();
    expect(await estimator.settle("més llum ")).toEqual(priced(14));
    expect(calls).toHaveLength(1);
  });

  it("settles changed text right away instead of waiting for the pause", async () => {
    const { calls, estimator } = setup();
    estimator.update("més llum");
    const settled = estimator.settle("més llum");
    expect(calls).toHaveLength(1);
    calls[0].resolve(priced(14));
    expect(await settled).toEqual(priced(14));
    vi.advanceTimersByTime(600);
    expect(calls).toHaveLength(1);
  });

  it("settles to null when the preview fails, so the decision goes unpinned", async () => {
    const estimator = createEstimator(() => Promise.reject(new Error("down")), () => {});
    expect(await estimator.settle("més llum")).toBeNull();
  });

  it("shows nothing for text too short to read", () => {
    const { calls, estimator, last } = setup();
    estimator.update("mé");
    vi.advanceTimersByTime(600);
    expect(calls).toHaveLength(0);
    expect(last()).toEqual({ estimate: null, pending: false });
  });
});
