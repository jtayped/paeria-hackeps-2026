import type { Ref } from "react";
import { Button } from "@/components/ui/button";
import { CITIZENS } from "@/game/citizens";
import { PLACES } from "@/game/places";
import { useGame } from "@/game/store";
import { cn } from "@/lib/utils";
import { NextButton, QuotePicker, ReactionSummary } from "./reactions";
import { Sheet, useSheet } from "./sheet";
import { Options, Waiting } from "./situation-panel";

const listFormat = new Intl.ListFormat("ca", { type: "conjunction" });

function Brief() {
  const situation = useGame((s) => s.situation());
  const { snap } = useSheet();
  const raisedBy = listFormat.format(situation.raisedBy.map((c) => CITIZENS[c].name));

  return (
    <div className="flex flex-col gap-1">
      <h1 className="font-heading text-xl leading-tight font-bold tracking-[-0.02em]">{situation.title}</h1>
      <p className="text-muted-foreground text-sm">
        {PLACES[situation.placeId].name}
        {situation.timeOfDay === "night" && ", de nit"} · ho planteja {raisedBy}
      </p>
      <p className={cn("mt-1 text-sm leading-normal", snap === "peek" && "line-clamp-2")}>{situation.context}</p>
    </div>
  );
}

/** At peek the options are folded away; this opens them. */
function DecideButton() {
  const { snap, setSnap } = useSheet();
  if (snap !== "peek") return null;
  return (
    <Button className="h-12 w-full rounded-xl text-base" onClick={() => setSnap("half")}>
      decideix
    </Button>
  );
}

/** The situation, the decision and the reactions on a phone held upright, as a bottom sheet over the scene. */
export function SituationSheet({ ref }: { ref: Ref<HTMLElement> }) {
  const phase = useGame((s) => s.phase);
  const situation = useGame((s) => s.situation());
  const reactions = useGame((s) => s.lastResult?.reactions);
  const error = useGame((s) => s.error);
  const reacting = phase === "reacting" && reactions;

  return (
    <Sheet
      ref={ref}
      label={situation.title}
      resetOn={`${situation.id}:${phase}`}
      // a decision that came back with an error reopens the options, where the error shows
      resetTo={error ? "half" : "peek"}
      header={
        reacting ? (
          <div aria-live="polite">
            <QuotePicker reactions={reactions} />
          </div>
        ) : (
          <Brief />
        )
      }
      footer={phase === "situation" ? <DecideButton /> : phase === "waiting" ? <Waiting /> : reacting && <NextButton />}
    >
      {phase === "situation" && <Options compact />}
      {reacting && <ReactionSummary />}
    </Sheet>
  );
}
