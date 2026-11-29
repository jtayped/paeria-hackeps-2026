import { describe, expect, it } from "vitest";
import { deleteSlot, putSlot, readSlots, saveVersion } from "./saves-lib";

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("saveVersion", () => {
  it("reads the version of a persisted run", () => {
    expect(saveVersion('{"state":{"wave":1},"version":5}')).toBe(5);
  });
  it.each(["nope", "null", "[]", '{"state":{}}', '{"state":null,"version":1}', '{"state":{},"version":"5"}', '{"version":5}'])("refuses %s", (t) => {
    expect(saveVersion(t)).toBeNull();
  });
});

describe("slots", () => {
  it("stores, lists and deletes", () => {
    const s = memory();
    expect(putSlot(s, " abans ", '{"state":{},"version":5}', 7)).toBeNull();
    expect(readSlots(s)).toEqual({ abans: { json: '{"state":{},"version":5}', savedAt: 7 } });
    deleteSlot(s, "abans");
    expect(readSlots(s)).toEqual({});
  });
  it("refuses an empty name and bad json", () => {
    const s = memory();
    expect(putSlot(s, " ", '{"state":{},"version":5}')).not.toBeNull();
    expect(putSlot(s, "x", "{}")).not.toBeNull();
    expect(readSlots(s)).toEqual({});
  });
});
