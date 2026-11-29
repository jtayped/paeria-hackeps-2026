import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { fetchEstimate, fetchReaction, fetchReport, fetchSituation, type GeneratedSituation } from "../api";
import { useDev } from "./dev-view";
import fallbacks from "./fallbacks.json";
import { priceMeasures } from "./measures";
import { applyPending, applyResult, initialCity, sanitize } from "./rules";
import type { RawReactionResult, Report } from "./schema";
import { ROUND_OPENERS, SEASON } from "./situations";
import { CITIZEN_IDS } from "./types";
import type { CityState, Decision, Estimate, ReactionResult, Situation, TimeOfDay } from "./types";
import { needsNight, startWave, waveLength, wavePlaces } from "./waves";

export type Phase = "menu" | "situation" | "waiting" | "reacting" | "generating" | "wave-report" | "report";

/** How far the overlay reaches in from each screen edge, in CSS px. */
export interface Inset {
  top: number;
  left: number;
  bottom: number;
}

interface GameStore {
  phase: Phase;
  /** Phase the saved run was in, so "continua" can pick it up. */
  savedPhase: Phase;
  wave: number;
  /** Situations of the current wave so far; generated ones are appended as they arrive. */
  situations: Situation[];
  sceneIndex: number;
  city: CityState;
  /** City when the current wave began, for the wave report. */
  waveStart: CityState;
  /** City before the last decision, so the UI can animate from old to new values. */
  previousCity: CityState | null;
  lastResult: ReactionResult | null;
  lastDecision: string | null;
  report: Report | null;
  reportFailed: boolean;
  error: string | null;
  /** The next generated situation couldn't be written; the player can retry. */
  generationFailed: boolean;
  timeOfDay: TimeOfDay;
  /** View state set by the overlay, so the camera can frame the citizens in the part of the screen left free. */
  inset: Inset;
  setInset: (inset: Inset) => void;
  /** The player has moved the camera with the keyboard this session; the controls hint goes away. */
  keyboardMoved: boolean;
  setKeyboardMoved: () => void;
  situation: () => Situation;
  hasSavedRun: () => boolean;
  start: () => void;
  resume: () => void;
  /** A preset option, or typed text with its preview: a priced preview pins the measures and the price. */
  decide: (decision: Decision | string, estimate?: Estimate | null) => Promise<void>;
  /** Maps typed text onto the catalogue at the current situation's place. Changes nothing. */
  estimate: (text: string, signal: AbortSignal) => Promise<Estimate>;
  next: () => void;
  retry: () => void;
  anotherWave: () => void;
  stop: () => void;
  reset: () => void;
  /** Shows a handcrafted situation (or the menu overview, for null) without playing it. Used by the dev view. */
  preview: (sceneIndex: number | null, timeOfDay?: TimeOfDay) => void;
}

/** Stored model output per preset; it gets its numbers from the tables like a live answer. */
const FALLBACKS = fallbacks as unknown as Record<string, RawReactionResult>;
const PRESET_TIMEOUT_MS = 15000;
const FREE_TEXT_TIMEOUT_MS = 20000;
const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "1";
const BUSY = "l'ajuntament està col·lapsat. prova-ho una altra vegada o tria una de les propostes.";

/** The generated situation for the next slot, written ahead so the player never waits. */
let queued: { key: string; promise: Promise<GeneratedSituation> } | null = null;
const slotKey = (wave: number, index: number) => `${wave}:${index}`;

const freshRun = () => {
  const city = initialCity();
  return { wave: 1, situations: SEASON, sceneIndex: 0, city, waveStart: city, previousCity: null, lastResult: null, lastDecision: null, report: null, reportFailed: false, error: null, generationFailed: false };
};

/** localStorage key of the player's saved run. */
export const RUN_KEY = "ciutat-compartida-run";
/** Bump when the cast, the season or the shape of the city changes: older saves lack what the code expects. */
export const RUN_VERSION = 6;

export const useGame = create<GameStore>()(
  persist(
    (set, get) => {
      /** Starts writing the situation for slot `i` of wave `w`, unless it's handcrafted or already on its way. */
      const request = (w: number, i: number) => {
        if (w === 1 || (i === 0 && ROUND_OPENERS[w]) || queued?.key === slotKey(w, i)) return;
        const { wave, situations, city, waveStart } = get();
        const handcrafted = [...SEASON, ...Object.values(ROUND_OPENERS)].map((s) => s.title);
        const pastTitles = [...new Set([...handcrafted, ...city.history.map((h) => h.title)])];
        const night = needsNight(w, i, w === wave ? situations : []);
        const promise = fetchSituation({ wave: w, placeId: wavePlaces(w)[i], cast: [...CITIZEN_IDS], night, pastTitles, fullFrom: waveStart.history.length, city });
        promise.catch(() => {});
        queued = { key: slotKey(w, i), promise };
      };

      /** Writes the situation after the current one ahead of time, so the player never waits. */
      const prefetch = () => {
        const { wave, sceneIndex } = get();
        if (sceneIndex + 1 < waveLength(wave)) request(wave, sceneIndex + 1);
        else request(wave + 1, 0);
      };

      /** Moves to slot `index` of the current wave, waiting for its situation if it's still being written. */
      const advance = async (index: number) => {
        const { wave, situations } = get();
        if (situations[index]) {
          set({ phase: "situation", sceneIndex: index, lastResult: null, error: null, timeOfDay: situations[index].timeOfDay });
          return;
        }
        set({ phase: "generating", sceneIndex: index, lastResult: null, error: null, generationFailed: false });
        request(wave, index);
        const key = queued!.key;
        try {
          const { situation, newMeasure } = await queued!.promise;
          if (get().phase !== "generating" || slotKey(get().wave, get().sceneIndex) !== key) return;
          queued = null;
          const city = get().city;
          const catalogue = newMeasure ? { ...city.catalogue, [newMeasure.id]: newMeasure } : city.catalogue;
          set({ situations: [...get().situations, situation], city: { ...city, catalogue }, phase: "situation", timeOfDay: situation.timeOfDay });
        } catch {
          queued = null;
          set({ generationFailed: true });
        }
      };

      return {
        phase: "menu",
        savedPhase: "menu",
        ...freshRun(),
        timeOfDay: SEASON[0].timeOfDay,
        inset: { top: 0, left: 0, bottom: 0 },
        keyboardMoved: false,
        setKeyboardMoved: () => set({ keyboardMoved: true }),
        setInset: (inset) => {
          const c = get().inset;
          if (c.top !== inset.top || c.left !== inset.left || c.bottom !== inset.bottom) set({ inset });
        },
        situation: () => {
          const { situations, sceneIndex } = get();
          return situations[Math.min(sceneIndex, situations.length - 1)] ?? SEASON[0];
        },
        hasSavedRun: () => !["menu", "report"].includes(get().savedPhase) && get().city.history.length > 0,

        start: () => {
          queued = null;
          set({ ...freshRun(), phase: "situation", timeOfDay: SEASON[0].timeOfDay });
        },

        resume: () => {
          const { savedPhase, sceneIndex } = get();
          if (savedPhase === "reacting") set({ phase: "reacting" });
          else if (savedPhase === "wave-report") {
            set({ phase: "wave-report" });
            prefetch();
          } else if (savedPhase === "generating") void advance(sceneIndex);
          else set({ phase: "situation" });
        },

        decide: async (decision, estimate) => {
          const { city, phase } = get();
          if (phase !== "situation") return;
          const situation = get().situation();
          const preset = typeof decision === "string" ? null : decision;
          const text = preset ? preset.text : (decision as string).trim();
          const pinned = preset ? { measures: preset.measures } : estimate && estimate.cost !== null ? estimate : null;
          const existing = city.measures[situation.placeId] ?? [];
          if (preset ? preset.cost > city.budget : pinned && priceMeasures(city.catalogue, existing, pinned.measures).cost > city.budget) return;
          set({ phase: "waiting", error: null, lastDecision: text });

          let result: ReactionResult | null = null;
          if (!(DEMO_MODE && preset)) {
            try {
              result = await fetchReaction(situation, text, pinned, city, preset ? PRESET_TIMEOUT_MS : FREE_TEXT_TIMEOUT_MS);
            } catch {
              result = null;
            }
          }
          if (!result && preset && FALLBACKS[preset.id]) {
            const { placeId, involved, timeOfDay } = situation;
            const ctx = { placeId, involved, night: timeOfDay === "night", existing, catalogue: city.catalogue, preset: preset.measures };
            result = sanitize(FALLBACKS[preset.id], ctx);
          }
          if (!result) {
            set({ phase: "situation", error: BUSY });
            return;
          }
          if (result.cost > city.budget) {
            set({ phase: "situation", error: `aquesta proposta costa ${result.cost} caragols i només en queden ${city.budget}. prova una altra cosa o tria no fer res.` });
            return;
          }
          set({ phase: "reacting", previousCity: city, lastResult: result, city: applyResult(city, situation, text, result) });
          if (result.feasible) prefetch();
        },

        estimate: (text, signal) => fetchEstimate(get().situation().placeId, text, get().city, signal),

        next: () => {
          const { sceneIndex, wave, lastResult } = get();
          set({ city: applyPending(get().city) });
          if (lastResult && !lastResult.feasible) {
            set({ phase: "situation", lastResult: null });
            return;
          }
          if (sceneIndex + 1 < waveLength(wave)) {
            void advance(sceneIndex + 1);
            return;
          }
          set({ phase: "wave-report", lastResult: null, timeOfDay: "day" });
          prefetch();
        },

        retry: () => void advance(get().sceneIndex),

        anotherWave: () => {
          // The new wave's report counts from before time passed, so it shows what the built measures kept doing.
          const before = get().city;
          const wave = get().wave + 1;
          set({ wave, situations: ROUND_OPENERS[wave] ? [ROUND_OPENERS[wave]] : [], city: startWave(before), waveStart: before, previousCity: null });
          void advance(0);
        },

        stop: () => {
          queued = null;
          set({ phase: "report", report: null, reportFailed: false, timeOfDay: "day" });
          fetchReport(get().city)
            .then((report) => set({ report }))
            .catch(() => set({ reportFailed: true }));
        },

        reset: () => {
          queued = null;
          set({ ...freshRun(), phase: "menu", savedPhase: "menu" });
        },

        preview: (sceneIndex, timeOfDay) =>
          set(
            sceneIndex === null
              ? { phase: "menu", lastResult: null }
              : { wave: 1, situations: SEASON, phase: "situation", sceneIndex, lastResult: null, error: null, timeOfDay: timeOfDay ?? SEASON[sceneIndex].timeOfDay },
          ),
      };
    },
    {
      name: RUN_KEY,
      version: RUN_VERSION,
      // The dev view previews situations freely; it must never overwrite a player's saved run.
      storage: createJSONStorage(() => (useDev.getState().enabled ? sessionStorage : localStorage)),
      partialize: (s) => ({
        savedPhase: s.phase === "menu" ? s.savedPhase : s.phase,
        wave: s.wave,
        situations: s.situations,
        sceneIndex: s.sceneIndex,
        city: s.city,
        waveStart: s.waveStart,
        previousCity: s.previousCity,
        lastResult: s.lastResult,
        lastDecision: s.lastDecision,
      }),
      merge: (persisted, current) => ({ ...current, ...(persisted as Partial<GameStore>), phase: "menu" }),
    },
  ),
);
