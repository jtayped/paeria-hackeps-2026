import { useSyncExternalStore } from "react";

/** Phones in either orientation: too narrow or too short for the full side panel. */
const query = window.matchMedia("(max-width: 639px), (max-height: 559px)");
const subscribe = (cb: () => void) => {
  query.addEventListener("change", cb);
  return () => query.removeEventListener("change", cb);
};

export function useCompact() {
  return useSyncExternalStore(subscribe, () => query.matches);
}
