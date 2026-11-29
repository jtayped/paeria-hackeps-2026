import type { Estimate } from "@/game/types";

export interface EstimateState {
  /** The last preview that came back, possibly for an earlier version of the text; null if none or it failed. */
  estimate: Estimate | null;
  /** True while the text has changed since `estimate` and a new preview is due or on its way. */
  pending: boolean;
}

export const NO_ESTIMATE: EstimateState = { estimate: null, pending: false };

const MIN_LENGTH = 3;

/**
 * Previews the cost of typed text: one request once typing pauses for `delayMs`, and any request still on its way
 * is aborted when the text changes, so a slow answer for old text never lands over a newer one.
 */
export function createEstimator(fetchEstimate: (text: string, signal: AbortSignal) => Promise<Estimate>, onChange: (state: EstimateState) => void, delayMs = 600) {
  let text = "";
  let last: { text: string; estimate: Estimate | null } | null = null;
  let inflight: { text: string; promise: Promise<Estimate | null> } | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | null = null;

  const emit = () => onChange({ estimate: last?.estimate ?? null, pending: text.length >= MIN_LENGTH && last?.text !== text });

  const cancel = () => {
    clearTimeout(timer);
    controller?.abort();
    controller = null;
    inflight = null;
  };

  const run = (forText: string) => {
    cancel();
    const own = new AbortController();
    controller = own;
    const promise = fetchEstimate(forText, own.signal)
      .catch(() => null)
      .then((estimate) => {
        if (own.signal.aborted) return null;
        last = { text: forText, estimate };
        inflight = null;
        emit();
        return estimate;
      });
    inflight = { text: forText, promise };
    return promise;
  };

  return {
    /** Call on every keystroke. */
    update(next: string) {
      const trimmed = next.trim();
      if (trimmed === text) return;
      cancel();
      text = trimmed;
      if (text.length < MIN_LENGTH) last = null;
      else if (last?.text !== text) timer = setTimeout(() => void run(text), delayMs);
      emit();
    },
    /** The preview for `next`: the last one if it's for this text, otherwise fetched now without waiting for the pause. */
    settle(next: string): Promise<Estimate | null> {
      const trimmed = next.trim();
      if (last?.text === trimmed) return Promise.resolve(last.estimate);
      if (inflight?.text === trimmed) return inflight.promise;
      text = trimmed;
      return run(trimmed);
    },
    dispose: cancel,
  };
}
