import { X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDev, type Picked } from "@/game/dev-view";
import { PLACES } from "@/game/places";
import { describe, notesMarkdown, osmRef } from "./notes-markdown";

const KIND_LABEL: Record<Picked["kind"], string> = {
  building: "edifici",
  landmark: "monument",
  street: "carrer",
  area: "zona",
  ground: "terra",
  tree: "arbre",
  lamp: "fanal",
  citizen: "veí",
  walker: "vianant",
  pigeon: "colom",
  prop: "decorat",
};

const EMPTY: never[] = [];

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="text-muted-foreground text-xs font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Facts({ pick }: { pick: Picked }) {
  const rows: [string, string | number | null | undefined][] = [
    ["tipus", pick.osmKind ? `${KIND_LABEL[pick.kind]} · ${pick.osmKind}` : KIND_LABEL[pick.kind]],
    ["id", pick.id && osmRef(pick.id)],
    ["nom", pick.name],
    ["plantes", pick.floors],
    ["alçada", pick.heightM != null ? `${pick.heightM} m` : null],
    ["x, z", `${pick.point[0].toFixed(1)}, ${pick.point[2].toFixed(1)}`],
    ["y", pick.point[1].toFixed(1)],
  ];
  return (
    <dl className="grid grid-cols-[4.5rem_1fr] gap-x-2 gap-y-0.5 text-xs">
      {rows.map(([k, v]) =>
        v == null || v === "" ? null : (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="font-mono [overflow-wrap:anywhere]">{v}</dd>
          </div>
        ),
      )}
    </dl>
  );
}

/** The selected object with a field to pin a note on it, and the place's pinned notes with markdown export. */
export function DevNotes({ placeId }: { placeId: string }) {
  const selected = useDev((s) => s.selected);
  const pins = useDev((s) => s.pins[placeId] ?? EMPTY);
  const { addPin, removePin, flyTo } = useDev.getState();
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState<"ok" | string | null>(null);

  const pin = () => {
    if (!note.trim()) return;
    addPin(placeId, note);
    setNote("");
  };
  const copy = () => {
    const md = notesMarkdown(PLACES[placeId], pins);
    navigator.clipboard.writeText(md).then(
      () => {
        setCopied("ok");
        setTimeout(() => setCopied(null), 1500);
      },
      () => setCopied(md),
    );
  };

  return (
    <>
      <Section title="selecció">
        {selected ? (
          <>
            <Facts pick={selected} />
            <form
              className="flex gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                pin();
              }}
            >
              <Input className="h-8 text-sm" placeholder="què cal canviar aquí?" value={note} onChange={(e) => setNote(e.target.value)} />
              <Button size="sm" type="submit" disabled={!note.trim()}>
                fixa
              </Button>
            </form>
          </>
        ) : (
          <p className="text-muted-foreground text-xs">fes clic a qualsevol cosa de l'escena.</p>
        )}
      </Section>

      <Section title={`notes (${pins.length})`}>
        {pins.length > 0 && (
          <ol className="flex flex-col gap-1">
            {pins.map((p, i) => (
              <li key={p.key} className="bg-secondary flex items-start gap-1 rounded-lg">
                <button className="flex min-w-0 flex-1 gap-2 px-2 py-1.5 text-left" title="vola-hi" onClick={() => flyTo(p.pick.view)}>
                  <span className="text-primary font-heading font-bold">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block leading-snug">{p.note}</span>
                    <span className="text-muted-foreground block truncate text-xs">{describe(p.pick)}</span>
                  </span>
                </button>
                <Button size="icon-xs" variant="ghost" className="m-1" aria-label="esborra la nota" onClick={() => removePin(placeId, p.key)}>
                  <X />
                </Button>
              </li>
            ))}
          </ol>
        )}
        <Button size="sm" variant="outline" disabled={!pins.length} onClick={copy}>
          {copied === "ok" ? "copiat" : "copia notes"}
        </Button>
        {copied && copied !== "ok" && <textarea readOnly className="bg-secondary h-32 rounded-lg p-2 font-mono text-xs" value={copied} onFocus={(e) => e.target.select()} />}
      </Section>
    </>
  );
}
