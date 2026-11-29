import type { Indicators, PlaceDef } from "./types";

const LOCATAN = "locatan";

const BASE: Record<PlaceDef["kind"], Indicators> = {
  square: { seguretat: 55, inclusio: 55, activitat: 50, soroll: 40, neteja: 60 },
  street: { seguretat: 60, inclusio: 55, activitat: 55, soroll: 40, neteja: 60 },
  park: { seguretat: 40, inclusio: 55, activitat: 30, soroll: 20, neteja: 60 },
};

const num = (place: Omit<PlaceDef, "startIndicators">, key: string) => {
  const v = place.facts[key]?.value;
  return typeof v === "number" ? v : null;
};

/**
 * Starting indicators from the place's kind and data: bars nearby raise activity and noise and wear down
 * cleanliness, a school next door adds a little of both, and an unbuilt lot collects rubbish and feels unwatched.
 * Origin and income never feed an indicator.
 */
export function startIndicators(place: Omit<PlaceDef, "startIndicators">): Indicators {
  const bars = num(place, "bars_within_200m");
  const barDistance = num(place, "nearest_bar_distance_m");
  const nightlife = bars !== null ? Math.min(2, bars / 10) : barDistance !== null ? Math.max(0, 1 - barDistance / 250) : 0;
  const school = (num(place, "nearest_school_distance_m") ?? Infinity) < 100 ? 5 : 0;
  const lot = num(place, "lot_area_m2") !== null;
  const base = BASE[place.kind];
  return {
    ...base,
    seguretat: base.seguretat - (lot ? 8 : 0),
    activitat: Math.round(base.activitat + 20 * nightlife + school),
    soroll: Math.round(base.soroll + 20 * nightlife + school),
    neteja: Math.round(base.neteja - 10 * nightlife - (lot ? 18 : 0)),
  };
}

const withIndicators = (places: Record<string, Omit<PlaceDef, "startIndicators">>): Record<string, PlaceDef> =>
  Object.fromEntries(Object.entries(places).map(([id, p]) => [id, { ...p, startIndicators: startIndicators(p) }]));

export const PLACES: Record<string, PlaceDef> = withIndicators({
  "sant-joan": {
    id: "sant-joan",
    name: "plaça de sant joan",
    lat: 41.6160,
    lng: 0.62737,
    kind: "square",
    facts: {
      nearest_bar_distance_m: { value: 43, unit: "m", source: `${LOCATAN} · openstreetmap` },
      nearest_pharmacy_distance_m: { value: 125, unit: "m", source: `${LOCATAN} · openstreetmap` },
      nearest_school_distance_m: { value: 307, unit: "m", source: `${LOCATAN} · openstreetmap` },
      net_income_per_capita_eur: { value: 13506, unit: "€", source: `${LOCATAN} · ine adrh 2023` },
      foreign_born_pct: { value: 51, unit: "%", source: `${LOCATAN} · ine censo anual 2025` },
    },
  },
  "carrer-major": {
    id: "carrer-major",
    name: "carrer major",
    lat: 41.61319,
    lng: 0.62426,
    kind: "street",
    facts: {
      nearest_bar_distance_m: { value: 59, unit: "m", source: `${LOCATAN} · openstreetmap` },
      nearest_pharmacy_distance_m: { value: 154, unit: "m", source: `${LOCATAN} · openstreetmap` },
      nearest_school_distance_m: { value: 109, unit: "m", source: `${LOCATAN} · openstreetmap` },
      net_income_per_capita_eur: { value: 13506, unit: "€", source: `${LOCATAN} · ine adrh 2023` },
    },
  },
  "camps-elisis": {
    id: "camps-elisis",
    name: "parc dels camps elisis",
    lat: 41.61414,
    lng: 0.63408,
    kind: "park",
    radiusM: 220,
    facts: {
      nearest_bar_distance_m: { value: 185, unit: "m", source: `${LOCATAN} · openstreetmap` },
      nearest_pharmacy_distance_m: { value: 328, unit: "m", source: `${LOCATAN} · openstreetmap` },
      nearest_school_distance_m: { value: 264, unit: "m", source: `${LOCATAN} · openstreetmap` },
      net_income_per_capita_eur: { value: 15310, unit: "€", source: `${LOCATAN} · ine adrh 2023` },
      foreign_born_pct: { value: 33, unit: "%", source: `${LOCATAN} · ine censo anual 2025` },
    },
  },
  "maria-rubies": {
    id: "maria-rubies",
    name: "plaça de maria rúbies",
    lat: 41.62296,
    lng: 0.63745,
    kind: "square",
    facts: {
      nearest_school_distance_m: { value: 58, unit: "m", source: `${LOCATAN} · openstreetmap` },
      nearest_school_name: { value: "institut josep lladonosa", source: `${LOCATAN} · openstreetmap` },
      nearest_bar_distance_m: { value: 77, unit: "m", source: `${LOCATAN} · openstreetmap` },
      net_income_per_capita_eur: { value: 14358, unit: "€", source: `${LOCATAN} · ine adrh 2023` },
      foreign_born_pct: { value: 21, unit: "%", source: `${LOCATAN} · ine censo anual 2025` },
    },
  },
  // the campus square between the Escola Politècnica Superior, the library and the Torre Abizanda lawn;
  // the wider island takes in Carrer de Jaume II and the riverside promenade along the Segre
  "eps-cappont": {
    id: "eps-cappont",
    name: "campus de cappont",
    lat: 41.60787,
    lng: 0.62389,
    kind: "square",
    radiusM: 200,
    facts: {
      nearest_bar_distance_m: { value: 195, unit: "m", source: `${LOCATAN} · openstreetmap` },
      nearest_pharmacy_distance_m: { value: 460, unit: "m", source: `${LOCATAN} · openstreetmap` },
      nearest_school_distance_m: { value: 391, unit: "m", source: `${LOCATAN} · openstreetmap` },
    },
  },
  // "els Vins": the nightlife square in the Zona Alta, with pubs, terraces and discos under residential blocks;
  // centred on the paved square, with Avinguda de Balmes running off its east side
  "ricard-vinyes": {
    id: "ricard-vinyes",
    name: "plaça de ricard vinyes",
    lat: 41.61892,
    lng: 0.61894,
    kind: "square",
    facts: {
      nearest_bar_distance_m: { value: 30, unit: "m", source: "openstreetmap" },
      bars_within_200m: { value: 22, source: "openstreetmap" },
      nearest_pharmacy_distance_m: { value: 48, unit: "m", source: "openstreetmap" },
      nearest_school_distance_m: { value: 35, unit: "m", source: "openstreetmap" },
      night_noise_priority: { value: "consell de barri 08, 2025", source: "paeria · acta 26-02-2025" },
    },
  },
  // the paved lot on the north side of Carrer de Boters (Catastro parcels Boters 10 to 24, unbuilt), in the
  // centre històric under the Seu Vella; the island takes in the streets round its block and Carrer de Cavallers
  boters: {
    id: "boters",
    name: "solar del carrer de boters",
    lat: 41.61584,
    lng: 0.62188,
    kind: "square",
    radiusM: 140,
    facts: {
      lot_area_m2: { value: 500, unit: "m²", source: "catastro" },
      nearest_bar_distance_m: { value: 64, unit: "m", source: "openstreetmap" },
      nearest_pharmacy_distance_m: { value: 34, unit: "m", source: "openstreetmap" },
      nearest_school_distance_m: { value: 147, unit: "m", source: "openstreetmap" },
      nearest_playground_distance_m: { value: 41, unit: "m", source: "openstreetmap" },
    },
  },
});
