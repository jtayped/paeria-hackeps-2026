import { Button } from "@/components/ui/button";
import { CITIZENS } from "@/game/citizens";
import { useGame } from "@/game/store";

export function Report() {
  const report = useGame((s) => s.report);
  const failed = useGame((s) => s.reportFailed);
  const start = useGame((s) => s.start);

  return (
    <section className="bg-card text-card-foreground shadow-panel flex max-h-full w-full max-w-xl flex-col gap-5 overflow-y-auto rounded-3xl p-6 sm:p-8" aria-live="polite">
      <h1 className={report ? "font-heading text-3xl leading-tight font-bold tracking-[-0.03em]" : "text-muted-foreground animate-pulse text-lg"}>
        {report?.headline ?? (failed ? "temporada acabada" : "la premsa local escriu la crònica…")}
      </h1>
      {report && (
        <>
          <p className="text-lg leading-relaxed">{report.reflection}</p>
          <ul className="flex flex-col gap-3">
            {report.closing_quotes.map((q) => (
              <li key={q.citizen} className="flex gap-3">
                <span className="mt-2 size-2 shrink-0 rounded-full" style={{ background: CITIZENS[q.citizen].color }} aria-hidden />
                <p className="leading-relaxed">
                  <span className="font-semibold">{CITIZENS[q.citizen].name}</span> {q.quote}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
      <Button className="h-11 self-start rounded-xl px-5" onClick={start}>
        torna a jugar
      </Button>
    </section>
  );
}
