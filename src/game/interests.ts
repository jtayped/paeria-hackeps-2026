import type { CitizenId, Indicators, MeasureId, PlaceId } from "./types";

export interface Interests {
  /** Places they live in or pass through every day: changes there count in full, elsewhere at half. */
  home: PlaceId[];
  /** How much a change of one point in each indicator moves their satisfaction. Soroll is usually negative. */
  weights: Partial<Indicators>;
  /** Measures they like or dislike for their own sake, whatever the indicators say. */
  measures: Partial<Record<MeasureId, number>>;
}

/** What each citizen of the cast cares about, in numbers. Their persona says the same in words. */
export const INTERESTS: Record<CitizenId, Interests> = {
  montse: {
    home: ["sant-joan"],
    weights: { soroll: -0.9, neteja: 0.5, seguretat: 0.3, activitat: -0.2 },
    measures: {
      terrace_late: -8, terrace_setback: 3, lighting_strong: -4, mediator: 2, strict_controls: 3, cats_removed: 4, cats_volunteers: -3,
      lot_garden: 4, lot_youth_space: -6,
    },
  },
  pol: {
    home: ["maria-rubies"],
    weights: { inclusio: 0.8, activitat: 0.6 },
    measures: {
      cctv: -6, curfew_patrols: -12, park_fence: -6, scooter_ban: -4, scooter_fines: -3, skate_zone: 8, campus_closed_night: -3,
      kids_zone: -3, square_redesign: 3, lot_youth_space: 10,
    },
  },
  karim: {
    home: ["sant-joan"],
    weights: { activitat: 0.9, neteja: 0.3 },
    measures: {
      terrace_late: 10, terrace_setback: -6, terrace_reorder: 3, accessible_route: 4, terrace_keep: -6, evening_activities: 2,
      bars_close_early: -10, noise_wardens: -2, strict_controls: -6, mediation: 2, trial_period: 3, low_emission_zone: -6, congestion_charge: -5,
    },
  },
  roser: {
    home: ["carrer-major", "sant-joan"],
    weights: { inclusio: 0.6, seguretat: 0.5, neteja: 0.3, soroll: -0.2 },
    measures: {
      benches: 6, shade: 5, public_toilet: 6, scooter_ban: 6, scooter_fines: 4, scooter_parking: 2, terrace_setback: 4,
      low_emission_zone: 3, dogs_leashed: 6, dog_hours: -2, square_redesign: 4, kids_zone: 2, lot_garden: 8, cats_cer: 2,
    },
  },
  jordi: {
    home: ["carrer-major", "sant-joan"],
    weights: { inclusio: 1, seguretat: 0.2 },
    measures: { terrace_late: -8, terrace_setback: 8, terrace_reorder: 2, accessible_route: -4, scooter_ban: 4, scooter_parking: 4, park_fence: -2 },
  },
  laia: {
    home: ["camps-elisis"],
    weights: { seguretat: 1, activitat: 0.4 },
    measures: { lighting: 4, lighting_strong: 4, evening_activities: 3, park_fence: -3, noise_wardens: 2, dogs_leashed: 2 },
  },
  joel: {
    home: ["eps-cappont", "ricard-vinyes"],
    weights: { activitat: 0.6, inclusio: 0.4, seguretat: 0.3, soroll: -0.3 },
    measures: { study_late: 10, campus_closed_night: -8, benches: 2, bars_close_early: -2, strict_controls: -2, trial_period: 2 },
  },
  maria: {
    home: ["eps-cappont", "ricard-vinyes"],
    weights: { seguretat: 0.8, soroll: -0.5, inclusio: 0.3 },
    measures: { study_late: 6, lighting: 3, campus_closed_night: -4, bars_close_early: 4, noise_wardens: 2, strict_controls: 4, mediation: 2 },
  },
  nuria: {
    home: ["camps-elisis", "boters"],
    weights: { inclusio: 0.6, activitat: 0.4, neteja: 0.3 },
    measures: { dogs_leashed: -12, dog_area: 10, dog_hours: 4, park_fence: -5, lot_dog_park: 12, lot_garden: -2, cats_cer: 2 },
  },
  carme: {
    home: ["carrer-major", "camps-elisis"],
    weights: { soroll: -0.6, seguretat: 0.6, neteja: 0.4, inclusio: 0.3 },
    measures: {
      low_emission_zone: 10, congestion_charge: 6, clean_fleet: 4, dogs_leashed: 6, dog_hours: -2, kids_zone: 8, square_redesign: 4,
      scooter_ban: 3,
    },
  },
  toni: {
    home: ["carrer-major"],
    weights: { activitat: 0.8, seguretat: 0.2 },
    measures: { low_emission_zone: -12, congestion_charge: -10, clean_fleet: 3, scooter_parking: 1 },
  },
  dolors: {
    home: ["boters"],
    weights: { inclusio: 0.6, neteja: 0.2, seguretat: 0.2 },
    measures: { cats_removed: -14, cats_cer: 8, cats_volunteers: 6, lot_dog_park: -6, lot_garden: 3 },
  },
};
