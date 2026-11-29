import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CITIZENS } from "@/game/citizens";
import { useDev } from "@/game/dev-view";
import {
  ACCESSORIES, AGES, BOTTOMS, BUILDS, CLOTH_COLORS, FACIAL_HAIR, HAIR_COLORS, HAIR_STYLES, HEADWEAR, HEIGHTS, PATTERNS, SHAPES, SHOES, SKIN_TONES, TOPS, type CitizenLook,
} from "@/game/look";
import { lookFromSeed } from "@/game/look-seed";
import { Section } from "./dev-notes";

type Path = [keyof CitizenLook, string?];
type Field = { label: string; path: Path } & ({ options: readonly string[] } | { palette: Record<string, string> });

const FIELDS: Field[] = [
  { label: "alçada", path: ["body", "height"], options: HEIGHTS },
  { label: "complexió", path: ["body", "build"], options: BUILDS },
  { label: "silueta", path: ["body", "shape"], options: SHAPES },
  { label: "edat", path: ["body", "age"], options: AGES },
  { label: "pell", path: ["skin"], palette: SKIN_TONES },
  { label: "cabell", path: ["hair", "style"], options: HAIR_STYLES },
  { label: "color", path: ["hair", "color"], palette: HAIR_COLORS },
  { label: "barba", path: ["hair", "facial"], options: FACIAL_HAIR },
  { label: "al cap", path: ["headwear", "kind"], options: HEADWEAR },
  { label: "color", path: ["headwear", "color"], palette: CLOTH_COLORS },
  { label: "dalt", path: ["top", "kind"], options: TOPS },
  { label: "estampat", path: ["top", "pattern"], options: PATTERNS },
  { label: "color", path: ["top", "color"], palette: CLOTH_COLORS },
  { label: "baix", path: ["bottom", "kind"], options: BOTTOMS },
  { label: "color", path: ["bottom", "color"], palette: CLOTH_COLORS },
  { label: "calçat", path: ["shoes", "kind"], options: SHOES },
  { label: "color", path: ["shoes", "color"], palette: CLOTH_COLORS },
  { label: "complements", path: ["accessories", "color"], palette: CLOTH_COLORS },
];

const get = (look: CitizenLook, [a, b]: Path) => String(b ? (look[a] as Record<string, unknown>)[b] : look[a]);

function put(look: CitizenLook, [a, b]: Path, value: string): CitizenLook {
  const next = structuredClone(look);
  if (b) (next[a] as Record<string, unknown>)[b] = value;
  else (next as Record<string, unknown>)[a] = value;
  return next;
}

function Swatches({ palette, value, onPick }: { palette: Record<string, string>; value: string; onPick: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-0.5">
      {Object.entries(palette).map(([id, hex]) => (
        <button
          key={id}
          title={id}
          aria-label={id}
          aria-pressed={id === value}
          onClick={() => onPick(id)}
          className="size-4 rounded-full border border-black/15 aria-pressed:ring-2 aria-pressed:ring-offset-1 aria-pressed:ring-foreground"
          style={{ background: hex }}
        />
      ))}
    </div>
  );
}

/** Builds a citizen look part by part on a figure shown up close in the scene, and copies it as JSON. */
export function LookEditor() {
  const look = useDev((s) => s.look);
  const setLook = useDev((s) => s.setLook);
  const [seed, setSeed] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const fromSeed = (s: number) => {
    setSeed(s);
    setLook(lookFromSeed(s));
  };
  const random = () => fromSeed(Math.floor(Math.random() * 1e6));
  const edit = (next: CitizenLook) => {
    setSeed(null);
    setLook(next);
  };

  if (!look)
    return (
      <Section title="aspecte dels veïns">
        <div className="flex flex-wrap gap-1">
          <Button size="xs" variant="secondary" onClick={random}>
            prova un aspecte
          </Button>
        </div>
      </Section>
    );

  const json = JSON.stringify(look, null, 2);
  return (
    <Section title="aspecte">
      <div className="flex flex-wrap items-center gap-1">
        <Button size="xs" onClick={random}>
          aleatori
        </Button>
        <input
          aria-label="llavor"
          placeholder="llavor"
          inputMode="numeric"
          className="bg-secondary h-6 w-20 rounded-md px-1.5 text-xs"
          value={seed ?? ""}
          onChange={(e) => {
            const n = Number.parseInt(e.target.value, 10);
            if (Number.isFinite(n)) fromSeed(n);
            else setSeed(null);
          }}
        />
        <Button
          size="xs"
          variant="secondary"
          onClick={() => {
            void navigator.clipboard?.writeText(json).then(() => setCopied(true));
            setTimeout(() => setCopied(false), 1200);
          }}
        >
          {copied ? "copiat" : "copia JSON"}
        </Button>
        <Button size="xs" variant="ghost" onClick={() => setLook(null)}>
          tanca
        </Button>
      </div>
      <div className="flex flex-wrap gap-1">
        {Object.values(CITIZENS).map((c) => (
          <Button key={c.id} size="xs" variant="outline" onClick={() => edit(c.look)}>
            {c.name}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-[5.5rem_1fr] items-center gap-x-2 gap-y-1 text-xs">
        {FIELDS.map((f) => (
          <label key={f.path.join(".")} className="contents">
            <span className="text-muted-foreground">{f.label}</span>
            {"options" in f ? (
              <select className="bg-secondary h-6 rounded-md px-1.5" value={get(look, f.path)} onChange={(e) => edit(put(look, f.path, e.target.value))}>
                {f.options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            ) : (
              <Swatches palette={f.palette} value={get(look, f.path)} onPick={(id) => edit(put(look, f.path, id))} />
            )}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        {ACCESSORIES.map((a) => {
          const on = look.accessories.items.includes(a);
          const items = on ? look.accessories.items.filter((i) => i !== a) : [...look.accessories.items, a];
          return (
            <Button key={a} size="xs" variant={on ? "default" : "secondary"} aria-pressed={on} onClick={() => edit({ ...look, accessories: { ...look.accessories, items } })}>
              {a}
            </Button>
          );
        })}
      </div>
      <pre className="bg-secondary max-h-32 overflow-auto rounded-md p-2 text-[10px] leading-tight">{json}</pre>
    </Section>
  );
}
