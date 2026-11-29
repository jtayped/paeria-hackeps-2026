import { INDICATOR_KEYS } from "./types";
import type { Decision, IndicatorKey, Indicators, MeasureId } from "./types";

/** Props the scene knows how to place for a built measure. */
export const MEASURE_PROPS = ["bench", "planter", "sign", "fence", "stall", "lamp", "bin", "none"] as const;
export type MeasureProp = (typeof MEASURE_PROPS)[number];

/** Generated measures pick a tier and the code sets the price, so the model never prices its own option. */
export const COST_TIERS = { small: 3, medium: 10, large: 20 } as const;
export type CostTier = keyof typeof COST_TIERS;

/** How far a model-written measure moves each indicator it names, by tier. */
export const EFFECT_TIERS = { small: 3, medium: 6, large: 10 } as const;

/** Measures that cost this much or more are works: their effects on the place land a situation later. */
export const WORKS_COST = 20;

export interface MeasureDef {
  label: string;
  cost: number;
  /** Change to the place's indicators when it's built; removing it applies the reverse. */
  effects: Partial<Indicators>;
  /** Running cost per wave, for services. */
  upkeep?: number;
  /** Change that lands at the nearest other place, because the use it pushes out goes somewhere. */
  spill?: Partial<Indicators>;
  /** What the council's own lawyers or technicians would object, shown on the option. */
  caveat?: string;
  /** Measures this one contradicts: building it removes them from the place. */
  replaces: MeasureId[];
  prop: MeasureProp;
}

export type Catalogue = Record<MeasureId, MeasureDef>;

type Extra = Pick<MeasureDef, "upkeep" | "spill" | "caveat"> & { replaces?: MeasureId[] };
const m = (label: string, cost: number, prop: MeasureProp, effects: Partial<Indicators>, extra: Extra = {}): MeasureDef => ({
  label,
  cost,
  prop,
  effects,
  ...extra,
  replaces: extra.replaces ?? [],
});

/** The starting catalogue. Generated measures join a copy of it in the run's state. */
export const MEASURES: Catalogue = {
  terrace_late: m("terrasses fins a la 1", 4, "none", { activitat: 12, soroll: 12, neteja: -5, inclusio: -4 }, { replaces: ["terrace_setback", "terrace_keep"] }),
  terrace_setback: m("terrasses reduïdes, amb pas lliure d'1,8 m", 6, "none", { inclusio: 10, activitat: -6, soroll: -3 }, { replaces: ["terrace_late", "terrace_keep", "terrace_reorder"] }),
  terrace_reorder: m("terrasses i mobiliari reordenats", 10, "bench", { inclusio: 5, activitat: 2 }, { replaces: ["terrace_setback"] }),
  accessible_route: m("itinerari accessible alternatiu", 14, "sign", { inclusio: 3, activitat: 4 }, {
    caveat: "el codi d'accessibilitat demana que l'itinerari principal sigui accessible, no només un de recanvi",
  }),
  terrace_keep: m("terrasses amb l'horari i l'espai actuals", 0, "none", {}, { replaces: ["terrace_late", "terrace_setback"] }),
  low_emission_zone: m("zona de baixes emissions al centre", 16, "sign", { soroll: -8, activitat: -6, inclusio: 4, seguretat: 3 }, {
    replaces: ["congestion_charge"],
    spill: { soroll: 4 },
  }),
  clean_fleet: m("flota municipal i busos nets", 20, "none", { soroll: -3, inclusio: 3 }, { upkeep: 2 }),
  congestion_charge: m("peatge per entrar al centre en hores punta", 8, "sign", { soroll: -6, activitat: -4, inclusio: -4 }, {
    replaces: ["low_emission_zone"],
    spill: { soroll: 3 },
    caveat: "cal una ordenança fiscal nova, i els veïns de dins la zona en demanaran l'exempció",
  }),
  scooter_parking: m("aparcament de patinets marcat", 14, "sign", { inclusio: 6, activitat: 2, neteja: 2 }, { replaces: ["scooter_ban"] }),
  scooter_ban: m("patinets compartits prohibits", 6, "sign", { inclusio: 8, activitat: -5, seguretat: 4 }, { replaces: ["scooter_parking"], spill: { inclusio: -4, seguretat: -2 } }),
  scooter_fines: m("multes per circular o aparcar a la vorera", 10, "sign", { seguretat: 4, inclusio: 4, activitat: -2 }),
  lighting: m("enllumenat millorat", 14, "lamp", { seguretat: 8, activitat: 3 }, { replaces: ["lighting_strong"] }),
  lighting_strong: m("enllumenat intens", 18, "lamp", { seguretat: 12, activitat: 2 }, { replaces: ["lighting"] }),
  cctv: m("càmeres de vigilància", 22, "sign", { seguretat: 8, inclusio: -4 }, {
    upkeep: 4,
    caveat: "cal l'autorització de la comissió de control de videovigilància de catalunya",
  }),
  hedges_cut: m("bardisses retallades", 4, "planter", { seguretat: 5 }),
  evening_activities: m("activitats al vespre", 12, "stall", { activitat: 10, seguretat: 6, inclusio: 5, soroll: 5 }, { upkeep: 4 }),
  dogs_leashed: m("gossos lligats a tots els parcs", 4, "sign", { seguretat: 5, activitat: -4, inclusio: -3 }, {
    replaces: ["dog_hours"],
    spill: { neteja: -3 },
    caveat: "sense vigilància, una prohibició a tots els parcs costa de fer complir",
  }),
  dog_area: m("gran zona tancada per a gossos", 20, "fence", { seguretat: 4, activitat: 5, inclusio: -4 }),
  dog_hours: m("gossos deslligats només en franges horàries", 6, "sign", { activitat: 3, seguretat: 1 }, { upkeep: 2, replaces: ["dogs_leashed"] }),
  park_fence: m("parc tancat de nit", 20, "fence", { seguretat: 6, inclusio: -10, activitat: -8 }, { spill: { activitat: 5, soroll: 4 } }),
  skate_zone: m("zona d'skate i trobada", 24, "fence", { inclusio: 10, activitat: 10, soroll: 6 }),
  mediator: m("educador de carrer", 12, "none", { inclusio: 6, seguretat: 3, soroll: -3 }, { upkeep: 4 }),
  curfew_patrols: m("patrulles i prohibició de reunir-se a partir de les 10", 16, "sign", { soroll: -10, inclusio: -10, seguretat: 5, activitat: -8 }, {
    upkeep: 5,
    spill: { activitat: 6, soroll: 6 },
    caveat: "prohibir reunir-se al carrer topa amb el dret de reunió i es pot recórrer",
  }),
  kids_zone: m("zona infantil tancada", 14, "fence", { inclusio: 4, seguretat: 3, activitat: 3 }),
  square_redesign: m("plaça redissenyada amb espais per a cada edat", 26, "bench", { inclusio: 10, activitat: 6, soroll: 2 }),
  cats_removed: m("retirada i trasllat de la colònia de gats", 12, "none", { neteja: 6, soroll: -2 }, {
    replaces: ["cats_cer", "cats_volunteers"],
    caveat: "la llei de benestar animal demana gestionar les colònies amb captura, esterilització i retorn; traslladar-les és l'excepció",
  }),
  cats_cer: m("colònia controlada amb captura, esterilització i retorn", 14, "none", { neteja: 3, soroll: -2, inclusio: 2 }, {
    upkeep: 3,
    replaces: ["cats_removed", "cats_volunteers"],
  }),
  cats_volunteers: m("colònia a càrrec de voluntaris", 3, "none", { neteja: -2, inclusio: 2 }, { replaces: ["cats_removed", "cats_cer"] }),
  lot_garden: m("horts urbans al solar", 20, "planter", { neteja: 8, inclusio: 5, activitat: 4 }, { replaces: ["lot_dog_park", "lot_youth_space"] }),
  lot_dog_park: m("parc per a gossos al solar", 20, "fence", { activitat: 6, inclusio: 2, soroll: 3, neteja: -2 }, { replaces: ["lot_garden", "lot_youth_space"] }),
  lot_youth_space: m("espai per a joves al solar", 22, "bench", { activitat: 10, inclusio: 8, soroll: 6 }, { replaces: ["lot_garden", "lot_dog_park"] }),
  cleanup_day: m("jornada de neteja amb joves i veïns", 3, "bin", { neteja: 8, inclusio: 3 }),
  benches: m("bancs nous", 6, "bench", { inclusio: 5, activitat: 3 }),
  shade: m("ombra", 10, "planter", { inclusio: 5, activitat: 2 }),
  bins: m("papereres", 3, "bin", { neteja: 6 }),
  public_toilet: m("lavabo públic", 12, "stall", { inclusio: 5, neteja: 5 }, { upkeep: 3 }),
  study_late: m("biblioteca oberta fins a les 2 en època d'exàmens", 12, "none", { activitat: 8, seguretat: 5, soroll: 3 }, { upkeep: 4, replaces: ["campus_closed_night"] }),
  bars_close_early: m("bars que tanquen abans", 4, "sign", { soroll: -12, activitat: -10, seguretat: -3 }, {
    spill: { activitat: 5, soroll: 5 },
    caveat: "per avançar l'horari dels bars cal declarar la zona acústicament saturada",
  }),
  noise_wardens: m("agents cívics i limitadors de so als bars", 12, "none", { soroll: -6, seguretat: 3, inclusio: 2 }, { upkeep: 4 }),
  strict_controls: m("controls de soroll i sancions més dures", 10, "sign", { soroll: -8, activitat: -5 }, { upkeep: 3 }),
  mediation: m("mediació entre veïns, local i ajuntament", 6, "none", { soroll: -3, inclusio: 3 }),
  trial_period: m("període de prova amb compromisos i seguiment", 4, "none", { soroll: -4, activitat: 1 }),
  night_cleaning: m("neteja de matinada", 6, "bin", { neteja: 8 }, { upkeep: 2 }),
  campus_closed_night: m("plaça del campus tancada de nit", 8, "fence", { seguretat: 4, inclusio: -8, activitat: -8 }, {
    replaces: ["study_late"],
    spill: { activitat: 4, soroll: 3 },
  }),
};

/** Indicators a measure moves, for the option buttons. */
export const touchesOf = (def: MeasureDef | undefined): IndicatorKey[] => (def ? INDICATOR_KEYS.filter((k) => def.effects[k]) : []);

export const START_BUDGET = 100;

/** Drops measures that are already built or that contradict one built or earlier in the list. */
export function resolveReplaces(catalogue: Catalogue, existing: MeasureId[], added: MeasureId[]): MeasureId[] {
  const kept: MeasureId[] = [];
  const clash = (a: MeasureId, b: MeasureId) => catalogue[a]?.replaces.includes(b) || catalogue[b]?.replaces.includes(a);
  for (const id of added) {
    if (!catalogue[id] || existing.includes(id) || kept.includes(id)) continue;
    if (kept.some((k) => clash(k, id))) continue;
    kept.push(id);
  }
  return kept;
}

/** Built measures at a place that the newly added ones contradict. */
export function replacedBy(catalogue: Catalogue, existing: MeasureId[], added: MeasureId[]): MeasureId[] {
  return existing.filter((e) => added.some((a) => catalogue[a]?.replaces.includes(e) || catalogue[e]?.replaces.includes(a)));
}

/** A model-written id made safe and unique within the catalogue. */
export function freshMeasureId(catalogue: Catalogue, raw: string): MeasureId {
  const base = raw.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "measure";
  let id = base;
  for (let i = 2; catalogue[id]; i++) id = `${base}_${i}`;
  return id;
}

/** What building `ids` costs, from the catalogue. */
export const costOf = (catalogue: Catalogue, ids: MeasureId[]) => ids.reduce((sum, m) => sum + (catalogue[m]?.cost ?? 0), 0);

/**
 * What the player pays for asking to build `named` at a place: measures already built there or contradicting an
 * earlier one are dropped first. The reaction result is charged with this too, so a preview can't disagree with it.
 */
export function priceMeasures(catalogue: Catalogue, existing: MeasureId[], named: MeasureId[]) {
  const measures = resolveReplaces(catalogue, existing, named);
  return { measures, cost: costOf(catalogue, measures) };
}

/** A decision option priced and tagged from the catalogue. */
export function decisionFor(id: string, text: string, measures: MeasureId[], catalogue: Catalogue): Decision {
  const touches = [...new Set(measures.flatMap((m) => touchesOf(catalogue[m])))];
  return { id, text, measures, cost: costOf(catalogue, measures), touches };
}
