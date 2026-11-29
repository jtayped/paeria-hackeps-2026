import { INTERESTS } from "./interests";
import { WORKS_COST, type Catalogue } from "./measures";
import { PLACES } from "./places";
import { INDICATOR_KEYS } from "./types";
import type { CitizenId, Indicators, IndicatorKey, MeasureId, Mood, PlaceId } from "./types";

/** At night, effects on noise and perceived safety weigh this much more. */
export const NIGHT_WEIGHT = 1.5;
const NIGHT_KEYS: IndicatorKey[] = ["soroll", "seguretat"];

/** Adds `b` times `scale` into `a`, in place. */
export function addInto(a: Partial<Indicators>, b: Partial<Indicators> | undefined, scale = 1): Partial<Indicators> {
  for (const k of INDICATOR_KEYS) if (b?.[k]) a[k] = (a[k] ?? 0) + b[k]! * scale;
  return a;
}

/** Rounded, with the zero entries dropped; null when nothing is left. */
export function compact(d: Partial<Indicators>): Partial<Indicators> | null {
  const out: Partial<Indicators> = {};
  for (const k of INDICATOR_KEYS) if (Math.round(d[k] ?? 0)) out[k] = Math.round(d[k]!);
  return Object.keys(out).length ? out : null;
}

/** The closest other place, where whatever a measure pushes out ends up. */
export function nearestPlace(id: PlaceId): PlaceId | null {
  const from = PLACES[id];
  if (!from) return null;
  const k = Math.cos((from.lat * Math.PI) / 180);
  const dist = (p: { lat: number; lng: number }) => (p.lat - from.lat) ** 2 + ((p.lng - from.lng) * k) ** 2;
  const others = Object.values(PLACES).filter((p) => p.id !== id);
  return others.length ? others.reduce((a, b) => (dist(b) < dist(a) ? b : a)).id : null;
}

export interface Effects {
  /** Change to the place now. */
  now: Partial<Indicators>;
  /** Change to the place once the works are done. */
  later: Partial<Indicators>;
  /** Change at the nearest other place. */
  spill: Partial<Indicators>;
}

/** What building `added` and taking away `removed` does to the indicators. Removing acts at once. */
export function measureEffects(catalogue: Catalogue, added: MeasureId[], removed: MeasureId[], night: boolean): Effects {
  const fx: Effects = { now: {}, later: {}, spill: {} };
  for (const id of added) {
    const def = catalogue[id];
    if (!def) continue;
    addInto(def.cost >= WORKS_COST ? fx.later : fx.now, def.effects);
    addInto(fx.spill, def.spill);
  }
  for (const id of removed) addInto(fx.now, catalogue[id]?.effects, -1);
  if (night) for (const d of [fx.now, fx.later]) for (const k of NIGHT_KEYS) if (d[k]) d[k]! *= NIGHT_WEIGHT;
  return fx;
}

/** How a citizen takes a change at a place, before the model's personal adjustment. Unknown citizens don't move. */
export function interestDelta(citizen: CitizenId, placeId: PlaceId, deltas: Partial<Indicators>, added: MeasureId[] = [], removed: MeasureId[] = []): number {
  const it = INTERESTS[citizen];
  if (!it) return 0;
  const reach = it.home.includes(placeId) ? 1 : 0.5;
  const fromIndicators = INDICATOR_KEYS.reduce((s, k) => s + (it.weights[k] ?? 0) * (deltas[k] ?? 0), 0) * reach;
  const like = (ids: MeasureId[]) => ids.reduce((s, id) => s + (it.measures[id] ?? 0), 0);
  return fromIndicators + like(added) - like(removed);
}

/** Mood follows the number, so the animation always agrees with the change shown. */
export function moodFor(delta: number): Mood {
  if (delta >= 15) return "delighted";
  if (delta >= 5) return "happy";
  if (delta > -5) return "neutral";
  if (delta > -12) return "uneasy";
  if (delta > -20) return "annoyed";
  return "angry";
}
