import type { Ref } from "react";
import { PLACES } from "@/game/places";
import { convivencia } from "@/game/rules";
import { useGame } from "@/game/store";
import { wavePlaces } from "@/game/waves";
import { cn } from "@/lib/utils";
import { useCompact } from "./use-compact";

/** Convivència this low gets a teasing line: a true 0 almost never happens, since it needs every citizen furious. */
const ROCK_BOTTOM = 5;

export function Hud({ ref }: { ref: Ref<HTMLElement> }) {
  const sceneIndex = useGame((s) => s.sceneIndex);
  const phase = useGame((s) => s.phase);
  const score = useGame((s) => convivencia(s.city));
  const wave = useGame((s) => s.wave);
  const places = wavePlaces(wave);
  const done = phase === "report" || phase === "wave-report";
  const compact = useCompact();
  const card = cn("bg-card/95 pointer-events-auto flex flex-col gap-2 rounded-2xl px-4 py-3 shadow-panel", compact && "gap-1.5 px-3.5 py-2.5");

  return (
    <header ref={ref} className={cn("pointer-events-none flex items-start justify-between gap-6 p-4 sm:p-6", compact && "gap-3 p-3 sm:p-3")}>
      <div className={card}>
        <span className="font-heading text-sm font-bold tracking-[-0.02em]">
          lleida en joc{wave > 1 && <span className="text-muted-foreground font-normal"> · ronda {wave}</span>}
        </span>
        <ol className="flex gap-1" aria-label={`situació ${sceneIndex + 1} de ${places.length}`}>
          {places.map((placeId, i) => (
            <li
              key={placeId}
              title={PLACES[placeId].name}
              className={cn("h-1 w-8 rounded-full transition-colors duration-500", done || i < sceneIndex ? "bg-foreground/70" : i === sceneIndex ? "bg-primary" : "bg-border")}
            />
          ))}
        </ol>
      </div>
      <div className={cn(card, "w-44", compact && "w-36")}>
        <div className="flex items-baseline justify-between">
          <span className="text-muted-foreground text-xs">convivència</span>
          <span className="font-heading text-sm font-bold tabular-nums">{score}</span>
        </div>
        <div className="bg-border h-1 overflow-hidden rounded-full" role="meter" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100} aria-label="convivència">
          <div className="bg-primary h-full rounded-full transition-[width] duration-1000 ease-out" style={{ width: `${score}%` }} />
        </div>
        {score <= ROCK_BOTTOM && (
          <p role="status" className="text-muted-foreground text-xs leading-snug">
            potser millor que només siguis alcalde dels sims.
          </p>
        )}
      </div>
    </header>
  );
}
