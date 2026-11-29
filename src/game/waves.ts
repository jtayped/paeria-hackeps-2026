import { START_SATISFACTION } from "./citizens";
import { addInto, interestDelta } from "./consequences";
import { INTERESTS } from "./interests";
import { decisionFor, resolveReplaces, START_BUDGET, type Catalogue, type MeasureDef } from "./measures";
import { PLACES } from "./places";
import { clamp, shiftPlace, toMeasure } from "./rules";
import type { RawGeneratedSituation } from "./schema";
import { ROUND_OPENERS, SEASON } from "./situations";
import { INDICATOR_KEYS } from "./types";
import type { CityState, CitizenId, HistoryEntry, IndicatorKey, Indicators, MeasureId, PlaceId, Situation } from "./types";

/**
 * Wave 1 is the handcrafted season; later waves visit every baked place once, in an order that changes per wave,
 * starting at the place of the wave's handcrafted opener when it has one.
 */
export function wavePlaces(wave: number): PlaceId[] {
  if (wave <= 1) return SEASON.map((s) => s.placeId);
  const ids = Object.keys(PLACES);
  let seed = wave * 2654435761;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const opener = ROUND_OPENERS[wave]?.placeId;
  return opener ? [opener, ...ids.filter((id) => id !== opener)] : ids;
}

export const waveLength = (wave: number) => wavePlaces(wave).length;

/** At least one night situation per wave: the last generated slot of a wave without one must be at night. */
export function needsNight(wave: number, index: number, situations: Situation[]): boolean {
  return index === waveLength(wave) - 1 && !situations.some((s) => s.timeOfDay === "night");
}

/**
 * Checks a model-written situation against the run's cast and catalogue and turns it into a playable one.
 * Throws when it can't be repaired, so the player gets "torna-ho a provar" instead of a broken situation.
 */
export function buildSituation(
  raw: RawGeneratedSituation,
  ctx: { wave: number; placeId: PlaceId; cast: CitizenId[]; catalogue: Catalogue },
): { situation: Situation; newMeasure: (MeasureDef & { id: MeasureId }) | null } {
  const involved = [...new Set(raw.involved)].filter((c): c is CitizenId => (ctx.cast as string[]).includes(c));
  if (involved.length < 3) throw new Error("situation needs at least three citizens from the cast");
  const raisedBy = raw.raised_by.filter((c): c is CitizenId => (involved as string[]).includes(c));

  const fresh = raw.new_measures[0] ? toMeasure(raw.new_measures[0], ctx.catalogue) : null;
  const catalogue = fresh ? { ...ctx.catalogue, [fresh.id]: fresh } : ctx.catalogue;
  const id = `w${ctx.wave}-${ctx.placeId}`;
  const options = raw.options.map((o, i) => {
    const named = o.measures.map((m) => (fresh && m === raw.new_measures[0].id ? fresh.id : m));
    return decisionFor(`${id}-${i + 1}`, o.text, resolveReplaces(catalogue, [], named), catalogue);
  });
  const used = fresh && options.some((o) => o.measures.includes(fresh.id));

  return {
    situation: {
      id,
      placeId: ctx.placeId,
      title: raw.title,
      context: raw.context,
      raisedBy: raisedBy.length ? raisedBy : [involved[0]],
      involved: involved.slice(0, 4),
      timeOfDay: raw.time_of_day,
      options,
    },
    newMeasure: used ? fresh : null,
  };
}

export interface WaveReport {
  /** Change of each indicator over the wave, averaged over the places. */
  indicators: Record<IndicatorKey, number>;
  /** Satisfaction change per citizen over the wave, biggest gain first. */
  satisfaction: { citizen: CitizenId; delta: number }[];
  quotes: { citizen: CitizenId; quote: string }[];
}

/** Computed from state alone, so it shows instantly with no AI call. */
export function waveReport(start: CityState, end: CityState, entries: HistoryEntry[]): WaveReport {
  const places = Object.keys(end.indicators);
  const indicators = Object.fromEntries(
    INDICATOR_KEYS.map((k) => [k, Math.round(places.reduce((s, p) => s + end.indicators[p][k] - (start.indicators[p]?.[k] ?? end.indicators[p][k]), 0) / Math.max(1, places.length))]),
  ) as Record<IndicatorKey, number>;
  const satisfaction = (Object.keys(end.satisfaction) as CitizenId[])
    .map((citizen) => ({ citizen, delta: Math.round(end.satisfaction[citizen] - (start.satisfaction[citizen] ?? end.satisfaction[citizen])) }))
    .sort((a, b) => b.delta - a.delta);
  const reactions = entries.flatMap((e) => e.result.reactions).sort((a, b) => b.satisfaction_delta - a.satisfaction_delta);
  const quotes = reactions.length ? [reactions[0], reactions[reactions.length - 1]].filter((r, i, a) => a.indexOf(r) === i) : [];
  return { indicators, satisfaction, quotes: quotes.map((r) => ({ citizen: r.citizen, quote: r.quote })) };
}

/** Share of a built measure's effects that acts again every time a wave starts. */
export const ECHO = 0.25;
/** Share of the way back to the starting satisfaction a citizen drifts between waves. */
export const DRIFT = 0.2;

/** What the services built anywhere in the city cost per wave. */
export const upkeepOf = (city: CityState) =>
  Object.values(city.measures)
    .flat()
    .reduce((s, m) => s + (city.catalogue[m]?.upkeep ?? 0), 0);

/**
 * Time passes between waves: built measures keep acting on their place and on the citizens who live there,
 * old feelings fade toward the start, and the new budget is what's left after paying for the services.
 */
export function startWave(city: CityState): CityState {
  let indicators = city.indicators;
  const satisfaction = { ...city.satisfaction };
  for (const [placeId, built] of Object.entries(city.measures)) {
    if (!built.length) continue;
    const echo: Partial<Indicators> = {};
    for (const m of built) addInto(echo, city.catalogue[m]?.effects, ECHO);
    indicators = shiftPlace(indicators, placeId, echo);
    for (const c of Object.keys(satisfaction) as CitizenId[]) {
      if (INTERESTS[c]?.home.includes(placeId)) satisfaction[c] += interestDelta(c, placeId, echo);
    }
  }
  for (const c of Object.keys(satisfaction) as CitizenId[]) {
    satisfaction[c] = clamp(Math.round(satisfaction[c] + (START_SATISFACTION - satisfaction[c]) * DRIFT), 0, 100);
  }
  return { ...city, indicators, satisfaction, budget: Math.max(0, START_BUDGET - upkeepOf(city)) };
}
