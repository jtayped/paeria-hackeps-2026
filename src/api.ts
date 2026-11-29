import type { Report } from "./game/schema";
import type { CityState, CitizenId, Estimate, MeasureId, ReactionResult, Situation } from "./game/types";
import type { MeasureDef } from "./game/measures";

async function post<T>(path: string, body: unknown, timeoutMs: number, signal?: AbortSignal): Promise<T> {
  const timeout = AbortSignal.timeout(timeoutMs);
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.json();
}

/** The city with history cut down to what the prompts read. */
const compress = (city: CityState) => ({
  ...city,
  history: city.history.map((h) => ({
    placeId: h.placeId,
    situationId: h.situationId,
    title: h.title,
    decision: h.decision,
    result: { interpretation: h.result.interpretation, follow_up: h.result.follow_up, spill: h.result.spill ?? null },
  })),
});

/** Measures the server builds and removes as they are, whatever the model says. */
export interface Pinned {
  measures: MeasureId[];
  removed?: MeasureId[];
}

/** `pinned` comes from a preset option or a typed decision's preview; null lets the model pick the measures. */
export const fetchReaction = (situation: Situation, decision: string, pinned: Pinned | null, city: CityState, timeoutMs: number) =>
  post<ReactionResult>(
    "/api/react",
    {
      situation: { id: situation.id, placeId: situation.placeId, title: situation.title, context: situation.context, timeOfDay: situation.timeOfDay, involved: situation.involved },
      decision,
      ...pinned,
      city: compress(city),
    },
    timeoutMs,
  );

export interface GeneratedSituation {
  situation: Situation;
  newMeasure: (MeasureDef & { id: MeasureId }) | null;
}

export const fetchSituation = (req: { wave: number; placeId: string; cast: CitizenId[]; night: boolean; pastTitles: string[]; fullFrom: number; city: CityState }) =>
  post<GeneratedSituation>("/api/situation", { ...req, city: compress(req.city) }, 40000);

export const fetchReport = (city: CityState) => post<Report>("/api/report", { city: compress(city) }, 30000);

/** What a typed decision would build, remove and cost at a place, before it's sent. */
export const fetchEstimate = (placeId: string, text: string, city: CityState, signal: AbortSignal) =>
  post<Estimate>("/api/estimate", { placeId, text, city: { catalogue: city.catalogue, measures: city.measures } }, 10000, signal);
