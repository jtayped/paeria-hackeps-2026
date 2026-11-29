import { Button } from "@/components/ui/button";
import { CITIZENS } from "@/game/citizens";
import { useGame } from "@/game/store";
import { INDICATOR_KEYS } from "@/game/types";
import { startWave, upkeepOf, waveReport } from "@/game/waves";
import { Cost } from "./cost";
import { INDICATOR_LABELS } from "./format";

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** End of a wave: what changed, computed from state so it shows instantly, then carry on or stop. */
export function WaveReport() {
  const wave = useGame((s) => s.wave);
  const city = useGame((s) => s.city);
  const start = useGame((s) => s.waveStart);
  const anotherWave = useGame((s) => s.anotherWave);
  const stop = useGame((s) => s.stop);
  const report = waveReport(start, city, city.history.slice(start.history.length));
  const moved = report.satisfaction.filter((s) => s.delta !== 0);
  const best = moved[0];
  const worst = moved.at(-1);
  const upkeep = upkeepOf(city);

  return (
    <section className="bg-card text-card-foreground shadow-panel flex max-h-full w-full max-w-xl flex-col gap-5 overflow-y-auto rounded-3xl p-6 sm:p-8" aria-live="polite">
      <div className="flex flex-col gap-1">
        <p className="text-muted-foreground text-sm">ronda {wave} acabada</p>
        <h1 className="font-heading text-3xl leading-tight font-bold tracking-[-0.03em]">
          {best && best.delta > 0 ? `${CITIZENS[best.citizen].name} hi ha guanyat més` : "ningú no ha sortit guanyant"}
        </h1>
        {worst && worst.delta < 0 && <p className="text-lg">{CITIZENS[worst.citizen].name} és qui hi ha perdut més.</p>}
      </div>
      <ul className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
        {INDICATOR_KEYS.map((k) => (
          <li key={k} className="flex justify-between gap-2">
            <span className="text-muted-foreground">{INDICATOR_LABELS[k]}</span>
            <span className="font-semibold tabular-nums">{signed(report.indicators[k])}</span>
          </li>
        ))}
      </ul>
      {report.quotes.length > 0 && (
        <ul className="flex flex-col gap-3">
          {report.quotes.map((q) => (
            <li key={q.citizen + q.quote} className="flex gap-3">
              <span className="mt-2 size-2 shrink-0 rounded-full" style={{ background: CITIZENS[q.citizen].color }} aria-hidden />
              <p className="leading-relaxed">
                <span className="font-semibold">{CITIZENS[q.citizen].name}</span> {q.quote}
              </p>
            </li>
          ))}
        </ul>
      )}
      <p className="text-muted-foreground text-sm">
        la propera ronda comença amb un pressupost nou de <Cost value={startWave(city).budget} />
        {upkeep > 0 && <>: mantenir els serveis que has posat en costa <Cost value={upkeep} /></>}.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button className="h-11 rounded-xl px-5" onClick={anotherWave}>
          una altra ronda
        </Button>
        <Button variant="outline" className="h-11 rounded-xl px-5" onClick={stop}>
          plego aquí
        </Button>
      </div>
    </section>
  );
}

/** While the next generated situation is still being written, or if writing it failed. */
export function Generating() {
  const failed = useGame((s) => s.generationFailed);
  const retry = useGame((s) => s.retry);
  return (
    <aside className="bg-card text-card-foreground shadow-panel flex w-full flex-col gap-4 rounded-3xl p-6 sm:w-[26rem] max-sm:rounded-b-none max-sm:pb-[calc(1.5rem+env(safe-area-inset-bottom))]" aria-live="polite">
      {failed ? (
        <>
          <p className="leading-relaxed">no hem pogut escriure la propera situació.</p>
          <Button className="h-11 self-start rounded-xl px-5" onClick={retry}>
            torna-ho a provar
          </Button>
        </>
      ) : (
        <p className="text-muted-foreground animate-pulse motion-reduce:animate-none">a la ciutat passa alguna cosa nova…</p>
      )}
    </aside>
  );
}
