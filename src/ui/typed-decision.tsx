import { useEffect, useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useGame } from "@/game/store";
import { cn } from "@/lib/utils";
import { Cost } from "./cost";
import { createEstimator, NO_ESTIMATE } from "./estimator";
import { useSheet } from "./sheet";

/** The player's own decision, with its previewed cost on a corner of the confirm button. */
export function TypedDecision() {
  const budget = useGame((s) => s.city.budget);
  const decide = useGame((s) => s.decide);
  const fetchEstimate = useGame((s) => s.estimate);
  const { setSnap } = useSheet();
  const [text, setText] = useState("");
  const [preview, setPreview] = useState(NO_ESTIMATE);
  const [settling, setSettling] = useState(false);
  const estimator = useMemo(() => createEstimator(fetchEstimate, setPreview), [fetchEstimate]);
  useEffect(() => () => estimator.dispose(), [estimator]);

  const ready = text.trim().length >= 3;
  const cost = preview.estimate?.cost ?? null;
  const over = cost !== null && cost > budget;
  const badge = ready && (preview.estimate || preview.pending);

  const submit = async () => {
    setSettling(true);
    const estimate = await estimator.settle(text);
    setSettling(false);
    // An over-budget preview disables the button through `preview`; nothing is sent.
    if (estimate?.cost != null && estimate.cost > budget) return;
    await decide(text, estimate);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && !over && !settling) void submit();
        }}
      >
        <Input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            estimator.update(e.target.value);
          }}
          onFocus={() => setSnap("full")}
          placeholder="l'ajuntament decideix que…"
          aria-label="la teva proposta"
          maxLength={400}
          className="h-11 rounded-xl"
        />
        <div className="relative shrink-0">
          <Button type="submit" size="icon" className="size-11 rounded-xl" disabled={!ready || over || settling} aria-label="decideix" aria-describedby={over ? "typed-over-budget" : undefined}>
            <ArrowRight />
          </Button>
          {badge && (
            <span
              aria-label={preview.estimate ? `cost estimat: ${cost ?? "desconegut"}` : "calculant el cost"}
              className={cn(
                "border-card pointer-events-none absolute -top-2 -right-2 flex h-5 min-w-5 items-center justify-center rounded-full border-2 px-1 text-[11px] leading-none font-semibold transition-opacity",
                over ? "bg-destructive text-white" : "bg-foreground text-background",
                preview.pending && "opacity-60",
              )}
            >
              {preview.estimate ? <Cost value={cost} /> : "…"}
            </span>
          )}
        </div>
      </form>
      {ready && over && (
        <p id="typed-over-budget" className="text-destructive text-sm">
          costaria <Cost value={cost} /> i només en queden <Cost value={budget} />. prova una altra cosa o tria no fer res.
        </p>
      )}
    </div>
  );
}
