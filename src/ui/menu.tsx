import { Button } from "@/components/ui/button";
import { useGame } from "@/game/store";

export function Menu() {
  const start = useGame((s) => s.start);
  const resume = useGame((s) => s.resume);
  const saved = useGame((s) => s.hasSavedRun());
  return (
    <main className="flex min-h-svh items-end p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-10">
      <div className="bg-card/95 shadow-panel flex max-w-lg flex-col gap-5 rounded-3xl p-6 sm:p-8">
        <h1 className="font-heading text-5xl leading-[0.95] font-bold tracking-[-0.035em] sm:text-6xl">lleida en joc</h1>
        <p className="text-muted-foreground text-lg leading-relaxed">fas d'ajuntament de lleida. els veïns comparteixen la ciutat, i cap no en vol el mateix. juga una ronda rere l'altra i plega quan vulguis.</p>
        <div className="flex flex-wrap gap-2">
          {saved && (
            <Button size="lg" className="h-12 rounded-xl px-6 text-base" onClick={resume}>
              continua la partida
            </Button>
          )}
          <Button size="lg" variant={saved ? "outline" : "default"} className="h-12 rounded-xl px-6 text-base" onClick={start}>
            {saved ? "nova partida" : "juga"}
          </Button>
        </div>
      </div>
    </main>
  );
}
