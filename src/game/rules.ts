import { CITIZEN_IDS, INDICATOR_KEYS } from "./types";
import type { CityState, CitizenId, Decision, Indicators, MeasureId, Pending, PlaceId, ReactionResult, Situation } from "./types";
import type { RawNewMeasure, RawReactionResult } from "./schema";
import { addInto, compact, interestDelta, measureEffects, moodFor, nearestPlace } from "./consequences";
import { costOf, COST_TIERS, decisionFor, EFFECT_TIERS, freshMeasureId, MEASURES, replacedBy, resolveReplaces, START_BUDGET, WORKS_COST, type Catalogue, type MeasureDef } from "./measures";
import { START_SATISFACTION } from "./citizens";
import { PLACES } from "./places";

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** A model-written measure as a catalogue entry: unique id, tier price and effects, only known measures in `replaces`. */
export function toMeasure(raw: RawNewMeasure, catalogue: Catalogue): MeasureDef & { id: MeasureId } {
  const step = EFFECT_TIERS[raw.tier];
  const effects: Partial<Indicators> = {};
  for (const k of raw.raises) effects[k] = step;
  for (const k of raw.lowers) effects[k] = -step;
  const cost = COST_TIERS[raw.tier];
  return {
    id: freshMeasureId(catalogue, raw.id),
    label: raw.label,
    cost,
    effects,
    ...(raw.service ? { upkeep: Math.round(cost / 3) } : {}),
    replaces: raw.replaces.filter((r) => catalogue[r]),
    prop: raw.prop,
  };
}

/** Free and open in every situation, so a city with no budget left can always move on. */
export const DO_NOTHING: Decision = decisionFor("no-fer-res", "no fer res", [], {});

/** The options the player can pick in a situation: its own, then doing nothing. */
export const optionsOf = (situation: Situation): Decision[] => [...situation.options, DO_NOTHING];

/** Only the involved citizens react; anyone else in a stored or model result is dropped. */
export function onlyInvolved(result: ReactionResult, involved: CitizenId[]): ReactionResult {
  return { ...result, reactions: result.reactions.filter((r) => involved.includes(r.citizen)) };
}

/**
 * What building `named` and removing `asked` really does at a place: replaced measures go, and the effects follow.
 * `felt` is what citizens react to: works count in full even though the place changes later.
 */
export function planChange(catalogue: Catalogue, existing: MeasureId[], named: MeasureId[], asked: MeasureId[], night: boolean) {
  const added = resolveReplaces(catalogue, existing, named);
  const removed = [...new Set([...asked.filter((m) => existing.includes(m)), ...replacedBy(catalogue, existing, added)])];
  const fx = measureEffects(catalogue, added, removed, night);
  return { added, removed, fx, felt: addInto(addInto({}, fx.now), fx.later) };
}

export interface SanitizeContext {
  placeId: PlaceId;
  night: boolean;
  /** Measures already built at the place. */
  existing: MeasureId[];
  catalogue: Catalogue;
  involved: CitizenId[];
  /** The measures of a preset option, or of a typed decision as its preview mapped it. They are what gets built, whatever the model says. */
  preset?: MeasureId[];
  /** Built measures a previewed typed decision takes away; only read together with `preset`. */
  removed?: MeasureId[];
}

/**
 * Turns validated model output into something safe to apply. The numbers come from the measure effects and the
 * citizens' interests; the model's own numbers only adjust them a little. Losers last.
 */
export function sanitize(raw: RawReactionResult, ctx: SanitizeContext): ReactionResult {
  const feasible = ctx.preset ? true : raw.feasible;
  const fresh = !ctx.preset && feasible && raw.new_measures[0] ? toMeasure(raw.new_measures[0], ctx.catalogue) : null;
  // The model refers to its new measure by the id it wrote; map that onto the id the catalogue will use.
  const rawFreshId = raw.new_measures[0]?.id;
  const catalogue = fresh ? { ...ctx.catalogue, [fresh.id]: fresh } : ctx.catalogue;
  const named = ctx.preset ? [...ctx.preset] : raw.measures_added.map((m) => (fresh && m === rawFreshId ? fresh.id : m));
  if (fresh && !named.includes(fresh.id)) named.push(fresh.id);
  const asked = ctx.preset ? (ctx.removed ?? []) : raw.measures_removed;
  const { added, removed, fx, felt } = feasible ? planChange(catalogue, ctx.existing, named, asked, ctx.night) : { added: [], removed: [], fx: measureEffects(catalogue, [], [], ctx.night), felt: {} };
  const newMeasure = fresh && added.includes(fresh.id) ? fresh : null;

  const deltas: Partial<Indicators> = {};
  if (feasible) for (const k of INDICATOR_KEYS) deltas[k] = clamp(Math.round((fx.now[k] ?? 0) + clamp(raw.indicator_deltas[k] ?? 0, -3, 3)), -20, 20);

  const seen = new Set<string>();
  const reactions = raw.reactions
    .filter((r) => (ctx.involved as string[]).includes(r.citizen) && !seen.has(r.citizen) && seen.add(r.citizen))
    .map((r) => {
      const citizen = r.citizen as CitizenId;
      if (!feasible) return { ...r, citizen, satisfaction_delta: 0 };
      const delta = clamp(Math.round(interestDelta(citizen, ctx.placeId, felt, added, removed) + clamp(r.satisfaction_delta, -5, 5)), -25, 25);
      return { ...r, citizen, satisfaction_delta: delta, mood: moodFor(delta) };
    })
    .sort((a, b) => b.satisfaction_delta - a.satisfaction_delta);
  if (reactions.length !== ctx.involved.length) throw new Error("every involved citizen must react");

  const spillTo = nearestPlace(ctx.placeId);
  const spillDeltas = compact(fx.spill);
  const pending: Pending[] = [];
  const later = compact(fx.later);
  if (feasible && later) {
    const works = added.filter((m) => catalogue[m].cost >= WORKS_COST);
    pending.push({ placeId: ctx.placeId, deltas: later, text: `acaben les obres: ${works.map((m) => catalogue[m].label).join(", ")}`, works });
  }
  const followUpDeltas = compact(Object.fromEntries(INDICATOR_KEYS.map((k) => [k, clamp(raw.follow_up_deltas?.[k] ?? 0, -5, 5)])));
  if (feasible && raw.follow_up && followUpDeltas) pending.push({ placeId: ctx.placeId, deltas: followUpDeltas, text: raw.follow_up });

  return {
    interpretation: raw.interpretation,
    feasible,
    cost: costOf(catalogue, added),
    new_measure: newMeasure,
    measures_added: added,
    measures_removed: removed,
    reactions,
    indicator_deltas: deltas,
    spill: feasible && spillTo && spillDeltas ? { placeId: spillTo, deltas: spillDeltas } : null,
    pending,
    follow_up: feasible ? raw.follow_up : null,
  };
}

export function initialCity(): CityState {
  return {
    satisfaction: Object.fromEntries(CITIZEN_IDS.map((c) => [c, START_SATISFACTION])) as Record<CitizenId, number>,
    indicators: Object.fromEntries(Object.values(PLACES).map((p) => [p.id, { ...p.startIndicators }])),
    budget: START_BUDGET,
    measures: Object.fromEntries(Object.keys(PLACES).map((id) => [id, []])),
    catalogue: { ...MEASURES },
    pending: [],
    history: [],
  };
}

const NEUTRAL: Indicators = { seguretat: 50, inclusio: 50, activitat: 50, soroll: 50, neteja: 50 };

/** Adds `deltas` to a place's indicators, clamped to 0..100. */
export function shiftPlace(indicators: Record<PlaceId, Indicators>, placeId: PlaceId, deltas: Partial<Indicators>): Record<PlaceId, Indicators> {
  const before = indicators[placeId] ?? NEUTRAL;
  const after = { ...before };
  for (const k of INDICATOR_KEYS) after[k] = clamp(Math.round(before[k] + (deltas[k] ?? 0)), 0, 100);
  return { ...indicators, [placeId]: after };
}

export function applyResult(city: CityState, situation: Situation, decision: string, result: ReactionResult): CityState {
  const placeId: PlaceId = situation.placeId;
  const satisfaction = { ...city.satisfaction };
  for (const r of result.reactions) satisfaction[r.citizen] = clamp((satisfaction[r.citizen] ?? START_SATISFACTION) + r.satisfaction_delta, 0, 100);

  let indicators = shiftPlace(city.indicators, placeId, result.indicator_deltas);
  if (result.spill) indicators = shiftPlace(indicators, result.spill.placeId, result.spill.deltas);

  const current = city.measures[placeId] ?? [];
  const measures = [...current.filter((m) => !result.measures_removed.includes(m)), ...result.measures_added];
  let catalogue = city.catalogue;
  if (result.new_measure) {
    const { id, ...def } = result.new_measure;
    catalogue = { ...catalogue, [id]: def };
  }

  return {
    satisfaction,
    indicators,
    budget: Math.max(0, city.budget - result.cost),
    measures: { ...city.measures, [placeId]: measures },
    catalogue,
    pending: [...(city.pending ?? []), ...(result.pending ?? [])],
    history: [...city.history, { placeId, situationId: situation.id, title: situation.title, decision, result }],
  };
}

/** Lands every waiting change: follow-ups happen and works are finished. */
export function applyPending(city: CityState): CityState {
  if (!city.pending?.length) return city;
  const indicators = city.pending.reduce((ind, p) => shiftPlace(ind, p.placeId, p.deltas), city.indicators);
  return { ...city, indicators, pending: [] };
}

/**
 * 0 to 100. Mostly how happy citizens are, minus how far apart they are, so four delighted
 * citizens and two furious ones score below six lukewarm ones. Place indicators add the rest.
 */
export function convivencia(city: CityState): number {
  const s = Object.values(city.satisfaction);
  const mean = s.reduce((a, b) => a + b, 0) / Math.max(1, s.length);
  const sd = Math.sqrt(s.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, s.length));
  const places = Object.values(city.indicators);
  const placeScore = places.length
    ? places.reduce((sum, i) => sum + (i.seguretat + i.inclusio + i.activitat + (100 - i.soroll) + i.neteja) / 5, 0) / places.length
    : 50;
  return Math.round(clamp(0.7 * (mean - sd) + 0.3 * placeScore, 0, 100));
}
