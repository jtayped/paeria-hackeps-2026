import { z } from "zod";
import { PLACES } from "../src/game/places";
import { generatedSituationSchema } from "../src/game/schema";
import { CITIZEN_IDS } from "../src/game/types";
import type { CityState, CitizenId } from "../src/game/types";
import { buildSituation } from "../src/game/waves";
import { catalogueList, cityRequestSchema, describeCity, NEW_MEASURE_JSON, placeFacts, placeName } from "./context";
import { MODELS, structured } from "./llm";
import { PERSONAS } from "./prompts/personas";
import { SITUATION_SYSTEM } from "./prompts/situation";

export const situationRequestSchema = z.object({
  wave: z.number().int().min(2).max(999),
  placeId: z.string().refine((p) => p in PLACES, "unknown place"),
  cast: z.array(z.enum(CITIZEN_IDS)).min(3).max(20),
  night: z.boolean(),
  pastTitles: z.array(z.string().max(200)).max(300),
  /** Entries before this index get one line each in the prompt; later ones (the last wave) are in full. */
  fullFrom: z.number().int().min(0),
  city: cityRequestSchema,
});
export type SituationRequest = z.infer<typeof situationRequestSchema>;

const situationJsonSchema = (cast: string[]) => ({
  type: "object",
  additionalProperties: false,
  required: ["title", "context", "raised_by", "involved", "time_of_day", "new_measures", "options"],
  properties: {
    title: { type: "string" },
    context: { type: "string" },
    raised_by: { type: "array", items: { type: "string", enum: cast } },
    involved: { type: "array", items: { type: "string", enum: cast } },
    time_of_day: { type: "string", enum: ["day", "night"] },
    new_measures: { type: "array", items: NEW_MEASURE_JSON, maxItems: 1 },
    options: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["text", "measures"],
        properties: { text: { type: "string" }, measures: { type: "array", items: { type: "string" } } },
      },
    },
  },
});

export async function generateSituation(req: SituationRequest) {
  const cast = [...new Set(req.cast)] as CitizenId[];
  const lastFollowUp = [...req.city.history].reverse().find((h) => h.result.follow_up)?.result.follow_up;
  const user = `Ronda ${req.wave}. Lloc: ${placeName(req.placeId)}, Lleida (${PLACES[req.placeId].kind}).
Dades del lloc: ${placeFacts(req.placeId)}.
Indicadors del lloc (0-100; soroll alt vol dir més soroll): ${JSON.stringify(req.city.indicators[req.placeId] ?? {})}.
Repartiment (identificador: qui és):
${cast.map((c) => `- ${c}: ${PERSONAS[c]}`).join("\n")}
Catàleg de mesures:
${catalogueList(req.city)}
${describeCity(req.city, req.fullFrom)}
Situacions passades (no les repeteixis): ${req.pastTitles.join("; ") || "cap"}.
${lastFollowUp ? `L'última conseqüència que es va veure: ${lastFollowUp}` : ""}
${req.night ? "Aquesta situació ha de ser de nit." : ""}
Respon només amb el JSON.`;

  const raw = await structured({
    model: MODELS.generate,
    system: SITUATION_SYSTEM,
    user,
    name: "situation",
    jsonSchema: situationJsonSchema(cast),
    schema: generatedSituationSchema,
    timeoutMs: 25000,
  });
  if (req.night && raw.time_of_day !== "night") throw new Error("the wave still needs a night situation");
  return buildSituation(raw, { wave: req.wave, placeId: req.placeId, cast, catalogue: req.city.catalogue as CityState["catalogue"] });
}
