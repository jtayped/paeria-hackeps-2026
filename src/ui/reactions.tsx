import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CITIZENS } from "@/game/citizens";
import { useGame } from "@/game/store";
import { PLACES } from "@/game/places";
import { INDICATOR_KEYS, type Indicators, type Reaction } from "@/game/types";
import { cn } from "@/lib/utils";
import { Cost } from "./cost";
import { INDICATOR_LABELS, deltaTone, inkOn, signed } from "./format";
import { useCompact } from "./use-compact";

/** "soroll +6, neteja −3", each change coloured by whether it's good for the place. */
function Deltas({ deltas }: { deltas: Partial<Indicators> }) {
  const changed = INDICATOR_KEYS.map((k) => ({ k, d: Math.round(deltas[k] ?? 0) })).filter((x) => x.d !== 0);
  return changed.map((x, i) => (
    <span key={x.k}>
      {i > 0 && ", "}
      {INDICATOR_LABELS[x.k]} <span className={deltaTone(x.d, x.k !== "soroll")}>{signed(x.d)}</span>
    </span>
  ));
}

function Outcome({ compact }: { compact: boolean }) {
  const result = useGame((s) => s.lastResult)!;
  const placeId = useGame((s) => s.situation().placeId);
  const before = useGame((s) => s.previousCity?.indicators[placeId]);
  const after = useGame((s) => s.city.indicators[placeId]);
  const changed = before ? Object.fromEntries(INDICATOR_KEYS.map((k) => [k, after[k] - before[k]])) : {};
  const moved = Object.values(changed).some((d) => Math.round(d) !== 0);

  return (
    <div className="flex flex-col gap-1">
      <p className={cn("leading-snug", compact && "text-sm")}>{result.interpretation}</p>
      {result.feasible && (
        <p className="text-muted-foreground text-xs tabular-nums">
          {result.cost > 0 && <><Cost value={result.cost} prefix="−" /> de pressupost</>}
          {moved && result.cost > 0 && " · "}
          <Deltas deltas={changed} />
        </p>
      )}
      {result.spill && (
        <p className="text-muted-foreground text-xs tabular-nums">
          part del problema es trasllada a prop · {PLACES[result.spill.placeId].name}: <Deltas deltas={result.spill.deltas} />
        </p>
      )}
    </div>
  );
}

/** What lands when the player moves on: works being finished and the follow-up, which may carry no numbers. */
function Upcoming({ compact }: { compact: boolean }) {
  const result = useGame((s) => s.lastResult)!;
  const items = result.pending.map((p) => ({ text: p.text, deltas: p.deltas }));
  if (result.follow_up && !items.some((p) => p.text === result.follow_up)) items.push({ text: result.follow_up, deltas: {} });

  return items.map((p) => (
    <p key={p.text} className={cn("text-muted-foreground text-sm", compact && "text-xs leading-normal")}>
      <span className="text-foreground font-semibold">aviat</span> {p.text}
      {Object.keys(p.deltas).length > 0 && (
        <span className="tabular-nums">
          {" · "}
          <Deltas deltas={p.deltas} />
        </span>
      )}
    </p>
  ));
}

function QuoteList({ reactions }: { reactions: Reaction[] }) {
  return (
    <ul className="divide-border flex flex-col divide-y">
      {reactions.map((r) => (
        <li key={r.citizen} className="flex gap-3 py-2.5 first:pt-0">
          <span className="mt-1.5 size-2 shrink-0 rounded-full" style={{ background: CITIZENS[r.citizen].color }} aria-hidden />
          <p className="flex-1 text-sm leading-relaxed">
            <span className="font-semibold">{CITIZENS[r.citizen].name}</span> {r.quote}
          </p>
          <span className={cn("shrink-0 text-sm font-semibold tabular-nums", deltaTone(r.satisfaction_delta))}>{signed(r.satisfaction_delta)}</span>
        </li>
      ))}
    </ul>
  );
}

/** One quote at a time behind a row of portraits, so the reactions fit a phone without hiding the square. */
export function QuotePicker({ reactions }: { reactions: Reaction[] }) {
  const [picked, setPicked] = useState(0);
  const current = reactions[Math.min(picked, reactions.length - 1)];

  return (
    <div className="flex flex-col gap-2">
      <div role="tablist" aria-label="què en diuen els veïns" className="-m-1 flex justify-between gap-1 overflow-x-auto p-1">
        {reactions.map((r, i) => {
          const card = CITIZENS[r.citizen];
          const selected = r === current;
          return (
            <button
              key={r.citizen}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="reaction-quote"
              aria-label={`${card.name}, ${signed(r.satisfaction_delta)}`}
              onClick={() => setPicked(i)}
              className={cn(
                "focus-visible:ring-ring/50 flex min-h-11 max-w-16 min-w-11 flex-1 shrink-0 flex-col items-center gap-1 rounded-xl py-1.5 outline-none transition-colors focus-visible:ring-[3px]",
                selected && "bg-accent",
              )}
            >
              <span
                className={cn("font-heading ring-offset-card grid size-8 place-items-center rounded-full text-sm font-bold ring-2 ring-offset-2 transition-shadow", selected ? "ring-primary" : "ring-transparent")}
                style={{ background: card.color, color: inkOn(card.color) }}
                aria-hidden
              >
                {card.name[0]}
              </span>
              <span className={cn("text-xs font-semibold tabular-nums", deltaTone(r.satisfaction_delta))} aria-hidden>
                {signed(r.satisfaction_delta)}
              </span>
            </button>
          );
        })}
      </div>
      {/* every quote sits in the same cell so the panel keeps the tallest one's height and the camera doesn't reframe on each tap */}
      <div id="reaction-quote" role="tabpanel" className="grid text-sm leading-normal">
        {reactions.map((r) => (
          <p key={r.citizen} className={cn("[grid-area:1/1]", r !== current && "invisible")}>
            <span className="font-semibold">{CITIZENS[r.citizen].name}</span> {r.quote}
          </p>
        ))}
      </div>
    </div>
  );
}

/** What the decision did and what comes next, without the quotes. */
export function ReactionSummary() {
  return (
    <section className="flex flex-col gap-3" aria-live="polite">
      <Outcome compact />
      <Upcoming compact />
    </section>
  );
}

export function Reactions() {
  const result = useGame((s) => s.lastResult)!;
  const compact = useCompact();

  return (
    <section className={cn("flex flex-col gap-4", compact && "gap-3")} aria-live="polite">
      <Outcome compact={compact} />
      {compact ? <QuotePicker reactions={result.reactions} /> : <QuoteList reactions={result.reactions} />}
      <Upcoming compact={compact} />
    </section>
  );
}

export function NextButton() {
  const feasible = useGame((s) => s.lastResult?.feasible);
  const next = useGame((s) => s.next);
  const compact = useCompact();

  return (
    <Button className={cn("h-11 rounded-xl px-5", compact && "h-12 w-full text-base")} onClick={next}>
      {feasible ? "continua" : "torna-ho a provar"}
    </Button>
  );
}
