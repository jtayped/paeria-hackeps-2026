import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { cityRequestSchema } from "./context";
import { estimate, estimateRequestSchema } from "./estimate";
import { pinnedCost, react, reactRequestSchema, report } from "./game-ai";
import { FixedWindow, rateLimit } from "./rate-limit";
import { generateSituation, situationRequestSchema } from "./situation-ai";

const app = new Hono();

app.get("/api/health", (c) => c.json({ ok: true }));

// A full run's city state stays well under this; anything bigger isn't from the game.
app.use("/api/*", bodyLimit({ maxSize: 512 * 1024, onError: (c) => c.json({ error: "too_large" }, 413) }));
app.use(
  "/api/*",
  rateLimit({ perIp: [new FixedWindow(30, 60_000), new FixedWindow(300, 3_600_000)], global: new FixedWindow(600, 60_000) }),
);

app.post("/api/react", async (c) => {
  const body = reactRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return c.json({ error: "bad_request" }, 400);
  if (pinnedCost(body.data) > body.data.city.budget) return c.json({ error: "over_budget" }, 409);
  try {
    return c.json(await react(body.data));
  } catch (e) {
    console.error("react failed", e instanceof Error ? e.message : e);
    return c.json({ error: "upstream" }, 502);
  }
});

app.post("/api/estimate", async (c) => {
  const body = estimateRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return c.json({ error: "bad_request" }, 400);
  try {
    return c.json(await estimate(body.data));
  } catch (e) {
    console.error("estimate failed", e instanceof Error ? e.message : e);
    return c.json({ error: "upstream" }, 502);
  }
});

app.post("/api/situation", async (c) => {
  const body = situationRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return c.json({ error: "bad_request" }, 400);
  try {
    return c.json(await generateSituation(body.data));
  } catch (e) {
    console.error("situation failed", e instanceof Error ? e.message : e);
    return c.json({ error: "upstream" }, 502);
  }
});

const reportRequestSchema = z.object({ city: cityRequestSchema });

app.post("/api/report", async (c) => {
  const body = reportRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return c.json({ error: "bad_request" }, 400);
  try {
    return c.json(await report(body.data.city));
  } catch (e) {
    console.error("report failed", e instanceof Error ? e.message : e);
    return c.json({ error: "upstream" }, 502);
  }
});

if (process.env.NODE_ENV === "production") {
  app.use("/*", serveStatic({ root: "./dist" }));
  app.get("*", serveStatic({ path: "./dist/index.html" }));
}

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port }, () => console.log(`server on :${port}`));
