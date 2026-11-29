import { lazy, Suspense, useRef } from "react";
import { useDev } from "./game/dev-view";
import { useGame } from "./game/store";
import { cn } from "./lib/utils";
import { CityScene } from "./scene/CityScene";
import { CitizenStrip } from "./ui/citizen-strip";
import { Hud } from "./ui/hud";
import { KeyHint } from "./ui/key-hint";
import { Menu } from "./ui/menu";
import { Report } from "./ui/report";
import { SceneLoading } from "./ui/scene-loading";
import { SituationPanel } from "./ui/situation-panel";
import { SituationSheet } from "./ui/situation-sheet";
import { Generating, WaveReport } from "./ui/wave-report";
import { useCompact, useNarrow } from "./ui/use-compact";
import { useOverlayInset } from "./ui/use-overlay-inset";

const DevPanel = lazy(() => import("./ui/dev/dev-panel"));

function Overlay() {
  const phase = useGame((s) => s.phase);
  const compact = useCompact();
  const narrow = useNarrow();
  const hud = useRef<HTMLElement>(null);
  const panel = useRef<HTMLElement>(null);
  const summary = phase === "report" || phase === "wave-report";
  useOverlayInset(hud, panel, phase === "menu" || summary);
  if (phase === "menu") return <Menu />;

  return (
    <div className="pointer-events-none fixed inset-0 flex flex-col pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
      <Hud ref={hud} />
      <KeyHint />
      <main
        className={cn(
          "flex min-h-0 flex-1 items-end p-4 pt-0 sm:items-start sm:px-6 sm:pb-6 [&>*]:pointer-events-auto",
          summary ? "pb-[max(1rem,env(safe-area-inset-bottom))]" : "max-sm:px-0 max-sm:pb-0",
          compact && "sm:px-3 sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]",
        )}
      >
        {summary ? (
          <div className="flex size-full items-center justify-center">{phase === "report" ? <Report /> : <WaveReport ref={panel} />}</div>
        ) : phase === "generating" ? (
          <Generating />
        ) : narrow ? (
          <SituationSheet ref={panel} />
        ) : (
          <SituationPanel ref={panel} />
        )}
      </main>
      {!compact && (
        <footer className="absolute right-4 bottom-4 hidden sm:right-6 sm:bottom-6 md:block [&>*]:pointer-events-auto">
          <CitizenStrip />
        </footer>
      )}
    </div>
  );
}

export default function App() {
  return (
    <>
      <CityScene />
      <SceneLoading />
      {useDev.getState().enabled ? (
        <Suspense fallback={null}>
          <DevPanel />
        </Suspense>
      ) : (
        <Overlay />
      )}
    </>
  );
}
