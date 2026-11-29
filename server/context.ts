import { z } from "zod";
import { CITIZENS } from "../src/game/citizens";
import { MEASURE_PROPS } from "../src/game/measures";
import { PLACES } from "../src/game/places";
import { INDICATOR_KEYS } from "../src/game/types";

const deltasSchema = z.partialRecord(z.enum(INDICATOR_KEYS), z.number().min(-40).max(40));

const measureDefSchema = z.object({
  label: z.string().max(120),
  cost: z.number().min(0).max(40),
  effects: deltasSchema,
  upkeep: z.number().min(0).max(20).optional(),
  spill: deltasSchema.optional(),
  caveat: z.string().max(200).optional(),
  replaces: z.array(z.string().max(60)).max(10),
  prop: z.enum(MEASURE_PROPS),
});

/** The city as the browser sends it: history is compressed to what prompts use. */
export const cityRequestSchema = z.object({
  satisfaction: z.record(z.string(), z.number()),
  indicators: z.record(z.string(), z.record(z.string(), z.number())),
  budget: z.number(),
  measures: z.record(z.string(), z.array(z.string())),
  catalogue: z.record(z.string().max(60), measureDefSchema).refine((c) => Object.keys(c).length <= 200, "catalogue too large"),
  history: z
    .array(
      z.object({
        placeId: z.string(),
        situationId: z.string(),
        title: z.string().max(200),
        decision: z.string().max(400),
        result: z.object({
          interpretation: z.string().max(400),
          follow_up: z.string().max(400).nullable().optional(),
          spill: z.object({ placeId: z.string(), deltas: deltasSchema }).nullable().optional(),
        }),
      }),
    )
    .max(300),
});
export type CityRequest = z.infer<typeof cityRequestSchema>;

export const placeName = (id: string) => PLACES[id]?.name ?? id;

export function placeFacts(id: string): string {
  const place = PLACES[id];
  if (!place) return "cap";
  return Object.entries(place.facts)
    .map(([k, f]) => `${k}: ${f.value}${f.unit ? " " + f.unit : ""}`)
    .join("; ");
}

const effectsText = (d: Partial<Record<string, number>>) =>
  Object.entries(d)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k} ${v! > 0 ? "+" : ""}${v}`)
    .join(", ");

export const catalogueList = (city: CityRequest) =>
  Object.entries(city.catalogue)
    .map(([id, m]) => {
      const parts = [`cost ${m.cost}`, effectsText(m.effects)];
      if (m.upkeep) parts.push(`manteniment ${m.upkeep} caragols per ronda`);
      if (m.replaces.length) parts.push(`substitueix ${m.replaces.join(", ")}`);
      if (m.caveat) parts.push(`advertència: ${m.caveat}`);
      return `- ${id}: ${m.label} (${parts.filter(Boolean).join("; ")})`;
    })
    .join("\n");

/**
 * History for prompts: the last `fullFrom` entries with the decision in full, one line for each earlier one.
 */
export function describeHistory(city: CityRequest, fullFrom: number): string {
  const lines = city.history.map((h, i) =>
    i >= fullFrom
      ? `- ${placeName(h.placeId)}, "${h.title}": el jugador va decidir "${h.decision}". ${h.result.interpretation}.${h.result.follow_up ? ` Després: ${h.result.follow_up}` : ""}${h.result.spill ? ` Va desplaçar part del problema a ${placeName(h.result.spill.placeId)}.` : ""}`
      : `- ${placeName(h.placeId)}: ${h.result.interpretation}`,
  );
  return lines.join("\n") || "- cap";
}

export function describeCity(city: CityRequest, fullFrom = 0): string {
  const sat = Object.entries(city.satisfaction)
    .map(([c, v]) => `${CITIZENS[c as keyof typeof CITIZENS]?.name ?? c} ${Math.round(v)}`)
    .join(", ");
  const measures = Object.entries(city.measures)
    .filter(([, m]) => m.length)
    .map(([p, m]) => `${placeName(p)}: ${m.map((x) => city.catalogue[x]?.label ?? x).join(", ")}`)
    .join("; ");
  return `Satisfacció actual (0-100): ${sat}.
Mesures actives: ${measures || "cap"}.
Pressupost restant: ${city.budget} caragols.
Decisions anteriors:
${describeHistory(city, fullFrom)}`;
}

/** JSON schema for one model-written measure, matching newMeasureSchema. */
export const NEW_MEASURE_JSON = {
  type: "object",
  additionalProperties: false,
  required: ["id", "label", "tier", "raises", "lowers", "service", "replaces", "prop"],
  properties: {
    id: { type: "string" },
    label: { type: "string" },
    tier: { type: "string", enum: ["small", "medium", "large"] },
    raises: { type: "array", items: { type: "string", enum: INDICATOR_KEYS } },
    lowers: { type: "array", items: { type: "string", enum: INDICATOR_KEYS } },
    service: { type: "boolean" },
    replaces: { type: "array", items: { type: "string" } },
    prop: { type: "string", enum: MEASURE_PROPS },
  },
};
