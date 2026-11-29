import { useEffect, type RefObject } from "react";
import { useGame } from "@/game/store";

/**
 * Publishes how far the HUD and the situation panel reach into the screen, so the camera can frame
 * the citizens in what's left. A panel wider than most of the screen is a bottom sheet; anything
 * narrower is a side panel on the left.
 */
export function useOverlayInset(hud: RefObject<HTMLElement | null>, panel: RefObject<HTMLElement | null>, remount: unknown) {
  const setInset = useGame((s) => s.setInset);

  useEffect(() => {
    const measure = () => {
      const h = hud.current?.getBoundingClientRect();
      const p = panel.current?.getBoundingClientRect();
      const sheet = !!p && p.width > window.innerWidth * 0.6;
      setInset({
        top: Math.round(h?.bottom ?? 0),
        left: p && !sheet ? Math.round(p.right) : 0,
        bottom: p && sheet ? Math.round(window.innerHeight - p.top) : 0,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const el of [hud.current, panel.current]) if (el) observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [hud, panel, setInset, remount]);
}
