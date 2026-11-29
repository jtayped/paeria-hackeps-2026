import { z } from "zod";
import { priceMeasures, resolveReplaces, type Catalogue } from "../src/game/measures";
import type { Estimate, MeasureId } from "../src/game/types";
import { cityRequestSchema } from "./context";
import { jevConfigured, nouls } from "./jev";
import { MODELS, structured } from "./llm";

export const estimateRequestSchema = z.object({
  placeId: z.string().max(60),
  text: z.string().trim().min(3).max(400),
  city: cityRequestSchema.pick({ catalogue: true, measures: true }),
});
export type EstimateRequest = z.infer<typeof estimateRequestSchema>;

/** Catalogue measures a typed decision builds, and built ones at its place it takes away. */
export interface Match {
  add: MeasureId[];
  remove: MeasureId[];
}

const YES = 0.5;

/** The questions answered yes, likeliest first, so of two contradicting measures the better match is the one kept. */
export const yesAnswers = (probs: Record<string, number>) =>
  Object.entries(probs)
    .filter(([, p]) => p >= YES)
    .sort((a, b) => b[1] - a[1])
    .map(([q]) => q);

async function matchWithJev(text: string, catalogue: Catalogue, built: MeasureId[]): Promise<Match> {
  const questions: Record<string, string> = {};
  // Built measures are asked too: asking for one that's already there is a match that costs nothing, not "no match".
  for (const id of Object.keys(catalogue)) questions[`add:${id}`] = `L'ajuntament ha decidit fer això: «${catalogue[id].label}».`;
  for (const id of built) questions[`remove:${id}`] = `L'ajuntament ha decidit treure o aturar això, que ja hi és: «${catalogue[id].label}».`;
  const yes = yesAnswers(await nouls(`Decisió de l'ajuntament de Lleida sobre un espai públic: "${text}"`, questions));
  const pick = (prefix: string) => yes.filter((q) => q.startsWith(prefix)).map((q) => q.slice(prefix.length));
  return { add: pick("add:"), remove: pick("remove:") };
}

const matchSchema = z.object({ add: z.array(z.string()).max(10), remove: z.array(z.string()).max(10) });
const MATCH_JSON = {
  type: "object",
  additionalProperties: false,
  required: ["add", "remove"],
  properties: { add: { type: "array", items: { type: "string" } }, remove: { type: "array", items: { type: "string" } } },
};

async function matchWithModel(text: string, catalogue: Catalogue, built: MeasureId[]): Promise<Match> {
  const list = Object.entries(catalogue)
    .map(([id, m]) => `- ${id}: ${m.label}`)
    .join("\n");
  const raw = await structured({
    model: MODELS.react,
    system: "Relaciones la decisió d'un ajuntament amb un catàleg tancat de mesures. Només fas servir identificadors del catàleg.",
    user: `Catàleg:
${list}
Ja construïdes en aquest lloc: ${built.join(", ") || "cap"}.
Decisió: "${text.replace(/"/g, "'")}"
add: mesures del catàleg que la decisió posa en marxa. remove: mesures ja construïdes que la decisió treu. Llistes buides si no n'hi ha cap.`,
    name: "measures",
    jsonSchema: MATCH_JSON,
    schema: matchSchema,
    timeoutMs: 6000,
  });
  return { add: raw.add.filter((id) => catalogue[id]), remove: raw.remove.filter((id) => built.includes(id)) };
}

/** Prices a match with the same table the reaction is charged with. A text that matched nothing has no price yet. */
export function priceMatch(catalogue: Catalogue, built: MeasureId[], match: Match): Estimate {
  if (!match.add.length && !match.remove.length) return { cost: null, measures: [], removed: [] };
  // Of contradicting matches the likeliest wins before built ones are dropped, so "more light" where the lighting
  // is already built doesn't buy the stronger lighting too.
  const { measures, cost } = priceMeasures(catalogue, built, resolveReplaces(catalogue, [], match.add));
  return { cost, measures, removed: match.remove };
}

/** Maps typed text onto the catalogue with Jev, or with the react model when Jev isn't configured or fails. */
export async function estimate(req: EstimateRequest): Promise<Estimate> {
  const catalogue = req.city.catalogue as Catalogue;
  const built = (req.city.measures[req.placeId] ?? []).filter((id) => catalogue[id]);
  let match: Match | null = null;
  if (jevConfigured()) {
    try {
      match = await matchWithJev(req.text, catalogue, built);
    } catch (e) {
      console.error("jev failed", e instanceof Error ? e.message : e);
    }
  }
  return priceMatch(catalogue, built, match ?? (await matchWithModel(req.text, catalogue, built)));
}
