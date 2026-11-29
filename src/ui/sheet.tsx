import { animate, motion, useMotionValue, useReducedMotion, type AnimationPlaybackControls } from "motion/react";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode, type Ref } from "react";
import { cn } from "@/lib/utils";

export type Snap = "peek" | "half" | "full";

const SheetContext = createContext<{ snap: Snap | null; setSnap: (snap: Snap) => void }>({ snap: null, setSnap: () => {} });

/** The height of the sheet around the caller and a way to change it; `snap` is null outside a sheet. */
export const useSheet = () => useContext(SheetContext);

/** Share of the screen the half height may take. */
const HALF = 0.62;
/** How far ahead (ms) a release's speed carries the sheet when picking where it lands. */
const FLING_MS = 200;
/** Movement (px) before a touch on the header counts as a drag rather than a tap. */
const DRAG_SLOP = 6;

/** Height of the on-screen keyboard, from the visual viewport, so the sheet can sit on top of it. */
function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
  return inset;
}

interface Drag {
  origin: number;
  start: number;
  last: number;
  t: number;
  v: number;
  moved: boolean;
}

/**
 * A bottom sheet over the full-screen scene with three heights: peek shows only the header and footer,
 * half adds the body, full is for typing with the keyboard up. Drag the header to move it, tap it to
 * raise it; a touch on the scene drops it back to peek. It returns to `resetTo` (peek by default) whenever `resetOn` changes.
 */
export function Sheet({ ref, label, resetOn, resetTo = "peek", header, footer, children }: { ref?: Ref<HTMLElement>; label: string; resetOn: unknown; resetTo?: Snap; header: ReactNode; footer?: ReactNode; children?: ReactNode }) {
  const [snap, setSnap] = useState<Snap>("peek");
  const [shownFor, setShownFor] = useState(resetOn);
  if (shownFor !== resetOn) {
    setShownFor(resetOn);
    setSnap(resetTo);
  }
  const keyboard = useKeyboardInset();
  const reduced = useReducedMotion();
  const y = useMotionValue(0);
  const card = useRef<HTMLDivElement>(null);
  const height = useRef(0);
  const peekHeight = useRef(0);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const drag = useRef<Drag | null>(null);
  const dragged = useRef(false);

  const settle = () => {
    anim.current?.stop();
    if (reduced) y.set(0);
    else anim.current = animate(y, 0, { type: "spring", stiffness: 420, damping: 42 });
  };

  // The height changes in layout, which would make the card jump: shift it back by the change and let it glide into place.
  useLayoutEffect(() => {
    const h = card.current?.offsetHeight ?? 0;
    if (snap === "peek") peekHeight.current = h;
    if (height.current && h !== height.current) y.set(y.get() + h - height.current);
    height.current = h;
    if (!drag.current?.moved && y.get() !== 0) settle();
  });

  useEffect(() => {
    const down = (e: globalThis.PointerEvent) => {
      if (!(e.target instanceof HTMLCanvasElement)) return;
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && card.current?.contains(focused)) focused.blur();
      setSnap("peek");
    };
    window.addEventListener("pointerdown", down);
    return () => window.removeEventListener("pointerdown", down);
  }, []);

  const onPointerDown = (e: PointerEvent) => {
    dragged.current = false;
    if (e.isPrimary && e.button === 0) drag.current = { origin: 0, start: e.clientY, last: e.clientY, t: e.timeStamp, v: 0, moved: false };
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved) {
      if (Math.abs(e.clientY - d.start) < DRAG_SLOP) return;
      d.moved = true;
      anim.current?.stop();
      d.origin = e.clientY - y.get();
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (e.timeStamp > d.t) d.v = (e.clientY - d.last) / (e.timeStamp - d.t);
    d.last = e.clientY;
    d.t = e.timeStamp;
    const h = height.current;
    y.set(Math.min(Math.max(e.clientY - d.origin, h - (window.innerHeight - keyboard)), h - 48));
  };
  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    dragged.current = true;
    // a finger that stopped before lifting carries no speed
    const v = e.timeStamp - d.t > 80 ? 0 : d.v;
    const landing = height.current - y.get() - v * FLING_MS;
    const screen = window.innerHeight - keyboard;
    const heights: [Snap, number][] = [["peek", peekHeight.current], ["half", screen * HALF], ["full", screen]];
    setSnap(heights.reduce((a, b) => (Math.abs(b[1] - landing) < Math.abs(a[1] - landing) ? b : a))[0]);
    settle();
  };

  const full = `calc(100dvh - ${keyboard}px - max(0.75rem, env(safe-area-inset-top)))`;

  return (
    <SheetContext value={{ snap, setSnap }}>
      <aside ref={ref} aria-label={label} className="fixed inset-x-0 z-10" style={{ bottom: keyboard }}>
        <motion.div
          ref={card}
          style={{ y, height: snap === "full" ? full : undefined, maxHeight: snap === "half" ? `calc(${HALF * 100}dvh - ${keyboard}px)` : full }}
          className="bg-card text-card-foreground shadow-panel after:bg-card relative flex flex-col rounded-t-3xl pb-[env(safe-area-inset-bottom)] after:absolute after:inset-x-0 after:top-full after:h-dvh"
          onClick={(e) => {
            if (snap === "peek" && !(e.target as Element).closest("button, a, input, textarea")) setSnap("half");
          }}
        >
          <div
            className="flex shrink-0 touch-none flex-col px-4 pb-3 select-none"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onClickCapture={(e) => {
              if (dragged.current) e.stopPropagation();
              dragged.current = false;
            }}
          >
            <button
              type="button"
              aria-label={snap === "peek" ? "mostra-ho tot" : "amaga-ho"}
              aria-expanded={snap !== "peek"}
              onClick={() => setSnap(snap === "peek" ? "half" : "peek")}
              className="focus-visible:ring-ring/50 -mx-4 mb-1 flex h-6 items-center justify-center rounded-t-3xl outline-none focus-visible:ring-[3px]"
            >
              <span className="bg-border h-1 w-10 rounded-full" />
            </button>
            {header}
          </div>
          <div
            className={cn(
              // the fade covers only the bottom padding, so it shows just while more content is scrolled out of view
              "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 [mask-image:linear-gradient(to_bottom,#000_calc(100%-1rem),transparent)]",
              snap === "peek" && "hidden",
            )}
          >
            {children}
          </div>
          {footer && <div className="shrink-0 px-4 pb-4 empty:hidden">{footer}</div>}
        </motion.div>
      </aside>
    </SheetContext>
  );
}
