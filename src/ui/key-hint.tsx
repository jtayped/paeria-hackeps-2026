import { useEffect, useState } from "react";
import { useGame } from "@/game/store";

const SEEN_KEY = "lleida-en-joc-keys-hint";
const SHOWN_MS = 7000;

function alreadySeen() {
  try {
    return localStorage.getItem(SEEN_KEY) !== null;
  } catch {
    return false;
  }
}

/** One quiet line, shown once on desktop the first time a situation opens, telling the player the camera answers to the keyboard. */
export function KeyHint() {
  const moved = useGame((s) => s.keyboardMoved);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const open = () => {
      if (timer || alreadySeen() || window.matchMedia("(hover: none) and (pointer: coarse)").matches) return;
      try {
        localStorage.setItem(SEEN_KEY, "1");
      } catch {
        // without storage the hint just shows again next visit
      }
      setShown(true);
      timer = setTimeout(() => setShown(false), SHOWN_MS);
    };
    if (useGame.getState().phase === "situation") queueMicrotask(open);
    const unsubscribe = useGame.subscribe((s, prev) => s.phase === "situation" && prev.phase !== "situation" && open());
    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  if (!shown || moved) return null;
  return (
    <p role="status" className="text-muted-foreground pointer-events-none absolute bottom-7 left-8 hidden text-xs sm:block">
      wasd o fletxes per moure't
    </p>
  );
}
