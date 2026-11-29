import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { FixedWindow, rateLimit } from "./rate-limit";

describe("FixedWindow", () => {
  it("allows max hits per window, then asks to wait until the window ends", () => {
    const w = new FixedWindow(2, 60_000);
    expect(w.hit("a", 0)).toBe(0);
    expect(w.hit("a", 1000)).toBe(0);
    expect(w.hit("a", 2000)).toBe(58);
    expect(w.hit("b", 2000)).toBe(0);
    expect(w.hit("a", 60_000)).toBe(0);
  });
});

describe("rateLimit", () => {
  const app = (perIp: number, global: number) => {
    const a = new Hono();
    a.use("/api/*", rateLimit({ perIp: [new FixedWindow(perIp, 60_000)], global: new FixedWindow(global, 60_000) }, (c) => c.req.header("x-ip") ?? "?"));
    a.post("/api/react", (c) => c.json({ ok: true }));
    return a;
  };
  const post = (a: Hono, ip: string) => a.request("/api/react", { method: "POST", headers: { "x-ip": ip } });

  it("answers 429 with Retry-After once an address is over its limit, without blocking others", async () => {
    const a = app(1, 10);
    expect((await post(a, "1")).status).toBe(200);
    const blocked = await post(a, "1");
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect((await post(a, "2")).status).toBe(200);
  });

  it("caps the whole server even when every request claims a new address", async () => {
    const a = app(5, 2);
    expect((await post(a, "1")).status).toBe(200);
    expect((await post(a, "2")).status).toBe(200);
    expect((await post(a, "3")).status).toBe(429);
  });
});
