import { z } from "zod";
import { COST_TIERS, MEASURE_PROPS } from "./measures";
import { CITIZEN_IDS, INDICATOR_KEYS, MOODS } from "./types";

const indicatorDeltas = z.object(Object.fromEntries(INDICATOR_KEYS.map((k) => [k, z.number()])) as Record<(typeof INDICATOR_KEYS)[number], z.ZodNumber>);

/** A measure the model invents. Its price and how far it moves each indicator come from the tier, never from the model. */
export const newMeasureSchema = z.object({
  id: z.string().min(1).max(60),
  label: z.string().min(1).max(120),
  tier: z.enum(Object.keys(COST_TIERS) as [keyof typeof COST_TIERS, ...(keyof typeof COST_TIERS)[]]),
  raises: z.array(z.enum(INDICATOR_KEYS)).max(5),
  lowers: z.array(z.enum(INDICATOR_KEYS)).max(5),
  /** A service the city keeps paying for, wave after wave. */
  service: z.boolean(),
  replaces: z.array(z.string()).max(6),
  prop: z.enum(MEASURE_PROPS),
});
export type RawNewMeasure = z.infer<typeof newMeasureSchema>;

// Measures and citizens stay plain strings here: sanitize() checks them against the run's catalogue and cast.
// The numbers are the model's personal adjustment on top of what the tables compute.
export const reactionResultSchema = z.object({
  interpretation: z.string(),
  feasible: z.boolean(),
  measures_added: z.array(z.string()),
  measures_removed: z.array(z.string()),
  new_measures: z.array(newMeasureSchema).max(1),
  reactions: z
    .array(
      z.object({
        citizen: z.string(),
        mood: z.enum(MOODS),
        satisfaction_delta: z.number(),
        quote: z.string().min(1),
        reason: z.string(),
      }),
    )
    .min(1),
  indicator_deltas: indicatorDeltas,
  follow_up: z.string().nullable(),
  /** What the follow-up does to the place when it happens. */
  follow_up_deltas: indicatorDeltas,
});

export type RawReactionResult = z.infer<typeof reactionResultSchema>;

export const generatedSituationSchema = z.object({
  title: z.string().min(3).max(80),
  context: z.string().min(10).max(400),
  raised_by: z.array(z.string()).min(1).max(2),
  involved: z.array(z.string()).min(3).max(4),
  time_of_day: z.enum(["day", "night"]),
  new_measures: z.array(newMeasureSchema).max(1),
  options: z.array(z.object({ text: z.string().min(3).max(90), measures: z.array(z.string()).max(3) })).length(3),
});

export type RawGeneratedSituation = z.infer<typeof generatedSituationSchema>;

export const reportSchema = z.object({
  archetype: z.enum(["silenci", "comerç", "mediació", "ordre", "joves", "accessibilitat", "equilibri"]),
  headline: z.string(),
  reflection: z.string(),
  closing_quotes: z.array(z.object({ citizen: z.enum(CITIZEN_IDS), quote: z.string() })).max(2),
});

export type Report = z.infer<typeof reportSchema>;
