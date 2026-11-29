import type { Catalogue, MeasureDef } from "./measures";

export const CITIZEN_IDS = ["montse", "pol", "karim", "roser", "jordi", "laia", "joel", "maria", "nuria", "carme", "toni", "dolors"] as const;
export type CitizenId = (typeof CITIZEN_IDS)[number];

export const MOODS = ["delighted", "happy", "neutral", "uneasy", "annoyed", "angry"] as const;
export type Mood = (typeof MOODS)[number];

export const INDICATOR_KEYS = ["seguretat", "inclusio", "activitat", "soroll", "neteja"] as const;
export type IndicatorKey = (typeof INDICATOR_KEYS)[number];
export type Indicators = Record<IndicatorKey, number>;

/** Starting measures live in `MEASURES`; generated ones join the run's catalogue. */
export type MeasureId = string;

export type PlaceId = string;
export type TimeOfDay = "day" | "night";

export interface Decision {
  id: string;
  text: string;
  measures: MeasureId[];
  cost: number;
  touches: IndicatorKey[];
}

/**
 * A typed decision mapped onto the catalogue before it's sent: what it builds, which built measures it takes away,
 * and what that costs. `cost` is null when the text matched no measure, so only the full reaction can price it.
 */
export interface Estimate {
  cost: number | null;
  measures: MeasureId[];
  removed: MeasureId[];
}

export interface Situation {
  id: string;
  placeId: PlaceId;
  title: string;
  context: string;
  raisedBy: CitizenId[];
  involved: CitizenId[];
  timeOfDay: TimeOfDay;
  options: Decision[];
}

export interface PlaceFact {
  value: number | string;
  unit?: string;
  source: string;
}

export interface PlaceDef {
  id: PlaceId;
  name: string;
  lat: number;
  lng: number;
  kind: "square" | "street" | "park";
  /** Island radius the scene is baked with; 160 m when unset. */
  radiusM?: number;
  facts: Record<string, PlaceFact>;
  startIndicators: Indicators;
}

export interface Reaction {
  citizen: CitizenId;
  mood: Mood;
  satisfaction_delta: number;
  quote: string;
  reason: string;
}

/** Indicator changes that land somewhere other than the decision's place. */
export interface Spill {
  placeId: PlaceId;
  deltas: Partial<Indicators>;
}

/** A change that lands when the player moves on: a follow-up, or works being finished. */
export interface Pending extends Spill {
  text: string;
  /** Measures still being built, for works. */
  works?: MeasureId[];
}

export interface ReactionResult {
  interpretation: string;
  /** A measure the decision created because nothing in the catalogue matched; already listed in measures_added. */
  new_measure?: (MeasureDef & { id: MeasureId }) | null;
  feasible: boolean;
  cost: number;
  measures_added: MeasureId[];
  measures_removed: MeasureId[];
  reactions: Reaction[];
  indicator_deltas: Partial<Indicators>;
  /** What the decision pushed out to the nearest place. */
  spill: Spill | null;
  /** Changes waiting for the next situation. */
  pending: Pending[];
  follow_up: string | null;
}

export interface HistoryEntry {
  placeId: PlaceId;
  situationId: string;
  title: string;
  decision: string;
  result: ReactionResult;
}

export interface CityState {
  satisfaction: Record<CitizenId, number>;
  indicators: Record<PlaceId, Indicators>;
  budget: number;
  measures: Record<PlaceId, MeasureId[]>;
  catalogue: Catalogue;
  /** Changes that apply when the player moves on to the next situation. */
  pending: Pending[];
  history: HistoryEntry[];
}
