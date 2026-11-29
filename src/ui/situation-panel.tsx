import type { Ref } from "react";
import { Button } from "@/components/ui/button";
import { CITIZENS } from "@/game/citizens";
import { PLACES } from "@/game/places";
import { optionsOf } from "@/game/rules";
import { useGame } from "@/game/store";
import { CITIZEN_IDS } from "@/game/types";
import { cn } from "@/lib/utils";
import { Cost } from "./cost";
import { NextButton, Reactions } from "./reactions";
import { TypedDecision } from "./typed-decision";
import { useCompact } from "./use-compact";

const listFormat = new Intl.ListFormat("ca", { type: "conjunction" });

function Options({ compact }: { compact: boolean }) {
  const situation = useGame((s) => s.situation());
  const budget = useGame((s) => s.city.budget);
  const catalogue = useGame((s) => s.city.catalogue);
  const decide = useGame((s) => s.decide);
  const error = useGame((s) => s.error);

  return (
    <section className={cn("flex flex-col gap-3", compact && "gap-2.5")} aria-labelledby="decide-heading">
      <div className="flex items-baseline justify-between">
        <h2 id="decide-heading" className="font-heading text-base font-bold">
          què decideixes?
        </h2>
        <span className="text-muted-foreground text-xs tabular-nums">et queden <Cost value={budget} /></span>
      </div>
      <div className={cn("flex flex-col gap-2", compact && "gap-1.5")}>
        {optionsOf(situation).map((o) => {
          const short = o.cost - budget;
          const defs = o.measures.map((m) => catalogue[m]).filter((d) => d !== undefined);
          const upkeep = defs.reduce((sum, d) => sum + (d.upkeep ?? 0), 0);
          const caveats = defs.flatMap((d) => d.caveat ?? []);
          return (
            <Button
              key={o.id}
              variant="outline"
              className={cn("h-auto items-start justify-between gap-4 rounded-xl px-4 py-3 text-left font-normal whitespace-normal", compact && "min-h-11 items-center gap-3 py-2.5")}
              disabled={short > 0}
              onClick={() => decide(o)}
            >
              <span className="flex flex-col gap-1">
                <span className="leading-snug">{o.text}</span>
                {caveats.map((c) => (
                  <span key={c} className="text-muted-foreground text-xs leading-snug">
                    compte: {c}
                  </span>
                ))}
              </span>
              <span className="text-muted-foreground flex shrink-0 flex-col items-end tabular-nums">
                {short > 0 ? <>en falten <Cost value={short} /></> : o.cost > 0 ? <Cost value={o.cost} prefix="−" /> : "sense cost"}
                {upkeep > 0 && <span className="text-xs">i <Cost value={upkeep} /> cada ronda</span>}
              </span>
            </Button>
          );
        })}
      </div>
      <TypedDecision key={situation.id} />
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </section>
  );
}

function Waiting() {
  return (
    <div className="flex flex-col gap-3 py-2" role="status">
      <div className="flex gap-1.5">
        {CITIZEN_IDS.map((id, i) => (
          <span key={id} className="size-2.5 animate-chatter rounded-full motion-reduce:animate-none" style={{ background: CITIZENS[id].color, animationDelay: `${i * 120}ms` }} />
        ))}
      </div>
      <p className="text-muted-foreground text-sm">els veïns en parlen…</p>
    </div>
  );
}

export function SituationPanel({ ref }: { ref: Ref<HTMLElement> }) {
  const phase = useGame((s) => s.phase);
  const situation = useGame((s) => s.situation());
  const compact = useCompact();
  const place = PLACES[situation.placeId];
  const raisedBy = listFormat.format(situation.raisedBy.map((c) => CITIZENS[c].name));
  const reacting = phase === "reacting";

  return (
    <aside
      ref={ref}
      className={cn("bg-card text-card-foreground shadow-panel flex max-h-full w-full flex-col overflow-hidden rounded-3xl sm:w-[26rem]", compact && "sm:w-[22rem]", "max-sm:rounded-b-none")}
    >
      <div
        className={cn(
          // the fade covers only the bottom padding, so it shows just while more content is scrolled out of view
          "flex min-h-0 flex-col gap-5 overflow-y-auto overscroll-contain p-5 [mask-image:linear-gradient(to_bottom,#000_calc(100%-1rem),transparent)] sm:p-6",
          compact && "gap-4 p-4 sm:p-4",
          reacting ? "pb-4 sm:pb-4" : "max-sm:pb-[calc(1rem+env(safe-area-inset-bottom))]",
        )}
      >
        <div className={cn("flex flex-col gap-2", compact && "gap-1")}>
          <h1 className={cn("font-heading text-2xl font-bold tracking-[-0.02em]", compact && "text-xl leading-tight")}>{situation.title}</h1>
          {!(compact && reacting) && (
            <p className="text-muted-foreground text-sm">
              {place.name}
              {situation.timeOfDay === "night" && ", de nit"}
              {compact && ` · ho planteja ${raisedBy}`}
            </p>
          )}
          {!reacting && (
            <>
              <p className={cn("mt-1 leading-relaxed", compact && "text-sm leading-normal")}>{situation.context}</p>
              {!compact && <p className="text-muted-foreground text-sm">ho planteja {raisedBy}</p>}
            </>
          )}
        </div>
        {phase === "situation" && <Options compact={compact} />}
        {phase === "waiting" && <Waiting />}
        {reacting && <Reactions />}
      </div>
      {reacting && (
        <footer className={cn("flex shrink-0 px-5 pb-5 sm:px-6 sm:pb-6", compact && "px-4 pb-4 sm:px-4 sm:pb-4", "max-sm:pb-[calc(1rem+env(safe-area-inset-bottom))]")}>
          <NextButton />
        </footer>
      )}
    </aside>
  );
}
