import { z } from "zod";
import { CITIZENS } from "../src/game/citizens";
import { reactionResultSchema, reportSchema, type RawReactionResult, type Report } from "../src/game/schema";
import { compact, interestDelta } from "../src/game/consequences";
import { priceMeasures, type Catalogue } from "../src/game/measures";
import { convivencia, planChange, sanitize, type SanitizeContext } from "../src/game/rules";
import { CITIZEN_IDS, INDICATOR_KEYS, MOODS } from "../src/game/types";
import type { CityState, CitizenId, ReactionResult } from "../src/game/types";
import { catalogueList, cityRequestSchema, describeCity, NEW_MEASURE_JSON, placeFacts, placeName, type CityRequest } from "./context";
import { MODELS, structured } from "./llm";
import { REACT_SYSTEM, REPORT_SYSTEM } from "./prompts/rules";

const INDICATOR_DELTAS_JSON = {
  type: "object",
  additionalProperties: false,
  required: INDICATOR_KEYS,
  properties: Object.fromEntries(INDICATOR_KEYS.map((k) => [k, { type: "integer" }])),
};

const reactionJsonSchema = (involved: string[]) => ({
  type: "object",
  additionalProperties: false,
  required: ["interpretation", "feasible", "measures_added", "measures_removed", "new_measures", "reactions", "indicator_deltas", "follow_up", "follow_up_deltas"],
  properties: {
    interpretation: { type: "string" },
    feasible: { type: "boolean" },
    measures_added: { type: "array", items: { type: "string" } },
    measures_removed: { type: "array", items: { type: "string" } },
    new_measures: { type: "array", items: NEW_MEASURE_JSON, maxItems: 1 },
    reactions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["citizen", "mood", "satisfaction_delta", "quote", "reason"],
        properties: {
          citizen: { type: "string", enum: involved },
          mood: { type: "string", enum: MOODS },
          satisfaction_delta: { type: "integer" },
          quote: { type: "string" },
          reason: { type: "string" },
        },
      },
    },
    indicator_deltas: INDICATOR_DELTAS_JSON,
    follow_up: { type: "string" },
    follow_up_deltas: INDICATOR_DELTAS_JSON,
  },
});

const REPORT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["archetype", "headline", "reflection", "closing_quotes"],
  properties: {
    archetype: { type: "string", enum: reportSchema.shape.archetype.options },
    headline: { type: "string" },
    reflection: { type: "string" },
    closing_quotes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["citizen", "quote"],
        properties: { citizen: { type: "string", enum: CITIZEN_IDS }, quote: { type: "string" } },
      },
    },
  },
};

export const reactRequestSchema = z.object({
  situation: z.object({
    id: z.string(),
    placeId: z.string(),
    title: z.string().max(200),
    context: z.string().max(1000),
    timeOfDay: z.enum(["day", "night"]),
    involved: z.array(z.enum(CITIZEN_IDS)).min(1).max(6),
  }),
  decision: z.string().min(3).max(400),
  /** A preset option's measures, or a typed decision's as its preview mapped them: built as they are, whatever the model says. */
  measures: z.array(z.string().max(60)).max(10).optional(),
  /** Built measures a previewed typed decision takes away. */
  removed: z.array(z.string().max(60)).max(10).optional(),
  city: cityRequestSchema,
});
export type ReactRequest = z.infer<typeof reactRequestSchema>;

/** What the pinned measures cost, re-derived from their ids with the cost table rather than taken from the browser. */
export const pinnedCost = (req: ReactRequest) =>
  priceMeasures(req.city.catalogue as Catalogue, req.city.measures[req.situation.placeId] ?? [], req.measures ?? []).cost;

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** The numbers the game will compute for a preset option, told to the model so the quotes agree with them. */
function presetFacts(ctx: SanitizeContext, preset: string[]): string {
  const { added, removed, felt, fx } = planChange(ctx.catalogue, ctx.existing, preset, ctx.removed ?? [], ctx.night);
  const place = compact(fx.now);
  const people = ctx.involved
    .map((c) => `${CITIZENS[c].name} ${signed(Math.round(interestDelta(c, ctx.placeId, felt, added, removed)))}`)
    .join(", ");
  return `Mesures fixes (usa exactament aquestes a measures_added, new_measures buit): ${added.join(", ") || "cap"}.${removed.length ? ` Treu: ${removed.join(", ")}.` : ""}
Canvi calculat als indicadors del lloc: ${place ? Object.entries(place).map(([k, v]) => `${k} ${signed(v!)}`).join(", ") : "cap"}.
Canvi calculat de satisfacció (-25 a 25), a què ha d'encaixar cada cita: ${people}.
`;
}

/** The model's validated output together with the context `sanitize` needs to turn it into a result. */
export async function reactRaw(req: ReactRequest): Promise<{ raw: RawReactionResult; ctx: SanitizeContext }> {
  const { situation, city } = req;
  const involved = [...new Set(situation.involved)] as CitizenId[];
  const names = involved.map((c) => CITIZENS[c].name).join(", ");
  const ctx: SanitizeContext = {
    placeId: situation.placeId,
    night: situation.timeOfDay === "night",
    existing: city.measures[situation.placeId] ?? [],
    catalogue: city.catalogue as CityState["catalogue"],
    involved,
    preset: req.measures,
    removed: req.measures ? req.removed : undefined,
  };
  const user = `Lloc: ${placeName(situation.placeId)}, Lleida. ${situation.timeOfDay === "night" ? "És de nit." : ""}
Dades del lloc (només context, no les citis si no surt natural): ${placeFacts(situation.placeId)}.
Situació: ${situation.title}. ${situation.context}
Ciutadans implicats, els únics que reaccionen: ${names} (identificadors: ${involved.join(", ")}).
Catàleg de mesures (identificador: descripció):
${catalogueList(city)}
${describeCity(city, Math.max(0, city.history.length - 6))}
${req.measures ? presetFacts(ctx, req.measures) : ""}Decisió del jugador: "${req.decision.replace(/"/g, "'")}"
Respon només amb el JSON.`;

  const raw = await structured({
    model: MODELS.react,
    system: REACT_SYSTEM,
    user,
    name: "reaction",
    jsonSchema: reactionJsonSchema(involved),
    schema: reactionResultSchema,
    timeoutMs: 15000,
  });
  return { raw, ctx };
}

export async function react(req: ReactRequest): Promise<ReactionResult> {
  const { raw, ctx } = await reactRaw(req);
  return sanitize(raw, ctx);
}

export async function report(city: CityRequest): Promise<Report> {
  const sat = Object.entries(city.satisfaction)
    .map(([c, v]) => `${CITIZENS[c as CitizenId]?.name ?? c} ${Math.round(v)}`)
    .join(", ");
  const user = `Decisions de la partida:
${city.history.map((h) => `- ${placeName(h.placeId)}, "${h.title}": ${h.result.interpretation}`).join("\n")}
Satisfacció final (va començar a 55): ${sat}.
Convivència final: ${convivencia(city as unknown as CityState)} de 100.
Respon només amb el JSON.`;
  return structured({
    model: MODELS.report,
    system: REPORT_SYSTEM,
    user,
    name: "report",
    jsonSchema: REPORT_JSON_SCHEMA,
    schema: reportSchema,
    timeoutMs: 25000,
  });
}
