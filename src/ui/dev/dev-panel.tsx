import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { LAYERS, useDev, type LayerId } from "@/game/dev-view";
import { PLACES } from "@/game/places";
import { SEASON } from "@/game/situations";
import { useGame } from "@/game/store";
import { DevNotes, Section } from "./dev-notes";
import { LookEditor } from "./look-editor";
import { Saves } from "./saves";

const LAYER_LABEL: Record<LayerId, string> = {
  buildings: "edificis",
  landmarks: "monuments",
  ground: "terra i carrers",
  trees: "arbres",
  lamps: "fanals",
  walkers: "vianants",
  pigeons: "coloms",
  citizens: "veïns",
  props: "decorat",
};

function Chip({ on, onClick, disabled, children }: { on: boolean; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <Button size="xs" variant={on ? "default" : "secondary"} aria-pressed={on} disabled={disabled} onClick={onClick}>
      {children}
    </Button>
  );
}

/** Replaces the game overlay when the URL has `?dev`: pick what the scene shows, then inspect and annotate it. */
export default function DevPanel() {
  const { hidden, grid, toggleLayer, toggleGrid, select, place, showPlace } = useDev();
  const overview = useGame((s) => s.phase === "menu") && !place;
  const sceneIndex = useGame((s) => s.sceneIndex);
  // the menu is always lit by day, so a place with no situation is shown at night through a situation preview
  const night = useGame((s) => s.phase !== "menu" && s.timeOfDay === "night");
  const preview = useGame((s) => s.preview);
  const placeId = place ?? (overview ? SEASON[0].placeId : SEASON[sceneIndex].placeId);

  // a place with no situation in the season is shown on its own, from the overview camera
  const show = (index: number | null, only: string | null = null) => {
    select(null);
    showPlace(only);
    preview(index);
  };
  const showPlaceFirst = (id: string) => {
    const i = SEASON.findIndex((s) => s.placeId === id);
    show(i < 0 ? null : i, i < 0 ? id : null);
  };

  return (
    <aside className="bg-card/95 shadow-panel text-foreground fixed top-3 left-3 flex max-h-[calc(100svh-1.5rem)] w-80 flex-col gap-3 overflow-y-auto rounded-2xl p-3 text-sm">
      <header className="flex items-baseline justify-between">
        <h1 className="font-heading text-base font-bold">vista de disseny</h1>
        <a className="text-muted-foreground hover:text-foreground text-xs underline-offset-2 hover:underline" href={location.pathname}>
          torna al joc
        </a>
      </header>

      <Section title="lloc">
        <div className="flex flex-wrap gap-1">
          <Chip on={overview} onClick={() => show(null)}>
            vista general
          </Chip>
          {Object.values(PLACES).map((p) => (
            <Chip key={p.id} on={!overview && placeId === p.id} onClick={() => showPlaceFirst(p.id)}>
              {p.name}
            </Chip>
          ))}
        </div>
      </Section>

      {!overview && (
        <Section title="situació">
          <div className="flex flex-wrap gap-1">
            {SEASON.map((s, i) => s.placeId === placeId && (
              <Chip key={s.id} on={i === sceneIndex} onClick={() => show(i)}>
                {s.title}
              </Chip>
            ))}
          </div>
        </Section>
      )}

      <Section title="vista">
        <div className="flex flex-wrap gap-1">
          <Chip on={night} disabled={overview} onClick={() => preview(sceneIndex, night ? "day" : "night")}>
            {night ? "nit" : "dia"}
          </Chip>
          <Chip on={grid} onClick={toggleGrid}>
            graella 10 m
          </Chip>
        </div>
      </Section>

      <Section title="capes">
        <div className="flex flex-wrap gap-1">
          {LAYERS.map((id) => (
            <Chip key={id} on={!hidden.includes(id)} onClick={() => toggleLayer(id)}>
              {LAYER_LABEL[id]}
            </Chip>
          ))}
        </div>
      </Section>

      {!overview && <LookEditor />}

      <Saves />

      <DevNotes placeId={placeId} />

      <p className="text-muted-foreground text-xs leading-snug">clic: tria · arrossega: gira · botó dret: desplaça · roda: zoom</p>
    </aside>
  );
}
