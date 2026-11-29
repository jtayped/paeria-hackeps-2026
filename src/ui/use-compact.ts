import { useSyncExternalStore } from "react";

function mediaHook(media: string) {
  const query = window.matchMedia(media);
  const subscribe = (cb: () => void) => {
    query.addEventListener("change", cb);
    return () => query.removeEventListener("change", cb);
  };
  return () => useSyncExternalStore(subscribe, () => query.matches);
}

/** Phones in either orientation: too narrow or too short for the full side panel. */
export const useCompact = mediaHook("(max-width: 639px), (max-height: 559px)");

/** Phones held upright: the panels become a bottom sheet over a full-screen scene. */
export const useNarrow = mediaHook("(max-width: 639px)");
