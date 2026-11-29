// Generates the stored reactions used when the live call fails, one per preset decision of the season
// and of the handcrafted round openers,
// each from the starting city state, stored as the model's raw output (the browser sanitizes it).
// Only options without a stored reaction are generated, so quotes already reviewed and edited by
// hand are kept; --all regenerates every entry. Review the new ones before committing.
import { readFileSync, writeFileSync } from "node:fs";
import { ROUND_OPENERS, SEASON } from "../src/game/situations";
import { initialCity } from "../src/game/rules";
import type { RawReactionResult } from "../src/game/schema";
import { reactRaw } from "../server/game-ai";

const file = new URL("../src/game/fallbacks.json", import.meta.url);
const out: Record<string, RawReactionResult> = JSON.parse(readFileSync(file, "utf8"));
const city = initialCity();
const all = process.argv.includes("--all");

await Promise.all(
  [...SEASON, ...Object.values(ROUND_OPENERS)].flatMap((s) =>
    s.options.filter((o) => all || !out[o.id]).map(async (o) => {
      out[o.id] = (await reactRaw({
        situation: { id: s.id, placeId: s.placeId, title: s.title, context: s.context, timeOfDay: s.timeOfDay, involved: s.involved },
        decision: o.text,
        measures: o.measures,
        city,
      })).raw;
      console.log("ok", o.id);
    }),
  ),
);

const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(file, JSON.stringify(sorted, null, 2) + "\n");
