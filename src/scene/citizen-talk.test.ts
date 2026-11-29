import { expect, test } from "vitest";
import type { CitizenId } from "@/game/types";
import { chatTalker, speakerAt, speakingOrder, SPEAK_TURN } from "./citizen-talk";

test("everyone gets the floor while chatting, and nobody twice in a row", () => {
  for (const n of [2, 3, 4, 6]) {
    const talkers = Array.from({ length: 60 }, (_, s) => chatTalker(s * 4.5 + 0.1, n));
    expect(new Set(talkers).size).toBe(n);
    for (let s = 1; s < talkers.length; s++) expect(talkers[s]).not.toBe(talkers[s - 1]);
  }
});

test("after a decision the most helped speaks first, the most hurt last, then nobody", () => {
  const r = (citizen: CitizenId, satisfaction_delta: number) => ({ citizen, satisfaction_delta, mood: "neutral" as const, quote: "", reason: "" });
  const order = speakingOrder([r("pol", -8), r("roser", 12), r("maria", 30), r("karim", 0)], ["pol", "roser", "karim"]);
  expect(order).toEqual(["roser", "karim", "pol"]);
  expect(speakerAt(order, 0)).toBe("roser");
  expect(speakerAt(order, SPEAK_TURN * 2.5)).toBe("pol");
  expect(speakerAt(order, SPEAK_TURN * 3)).toBeNull();
});
