import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RUN_KEY, RUN_VERSION } from "@/game/store";
import { Section } from "./dev-notes";
import { deleteSlot, putSlot, readSlots, saveVersion, type Slots } from "./saves-lib";

// every access is guarded: storage throws in private windows or when site data is blocked
function local(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** Named copies of the player's run, so a demo can jump to a set point: save at the point, load it later. */
export function Saves() {
  const [slots, setSlots] = useState<Slots>(() => {
    const s = local();
    return s ? readSlots(s) : {};
  });
  const [name, setName] = useState("");
  const [pasteName, setPasteName] = useState("");
  const [pasted, setPasted] = useState("");
  const [msg, setMsg] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);

  const refresh = (error: string | null, ok: string) => {
    const s = local();
    if (s) setSlots(readSlots(s));
    setMsg(error ?? ok);
  };
  const store = (n: string, json: string, ok: string) => {
    const s = local();
    refresh(s ? putSlot(s, n, json) : "no hi ha emmagatzematge", ok);
  };

  const saveRun = () => {
    let run: string | null = null;
    try {
      run = local()?.getItem(RUN_KEY) ?? null;
    } catch {
      /* treated as no save */
    }
    if (!run) return setMsg("el jugador no té cap partida desada");
    store(name, run, "partida desada");
  };
  const load = (json: string) => {
    try {
      localStorage.setItem(RUN_KEY, json);
    } catch {
      return setMsg("no s'ha pogut carregar");
    }
    location.assign(location.pathname);
  };
  const copy = async (json: string) => {
    try {
      await navigator.clipboard.writeText(json);
      setMsg("copiada");
    } catch {
      setMsg("no s'ha pogut copiar");
    }
  };
  const remove = (n: string) => {
    if (confirm !== n) return setConfirm(n);
    const s = local();
    if (s) deleteSlot(s, n);
    setConfirm(null);
    refresh(null, "esborrada");
  };

  return (
    <Section title="partides">
      <div className="flex gap-1">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="nom" aria-label="nom de la partida" />
        <Button size="sm" onClick={saveRun}>
          desa la partida del jugador
        </Button>
      </div>
      {Object.entries(slots).map(([n, slot]) => {
        const v = saveVersion(slot.json);
        return (
          <div key={n} className="bg-muted/40 flex flex-col gap-1 rounded-xl p-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold break-all">{n}</span>
              <span className="text-muted-foreground shrink-0 text-xs">{new Date(slot.savedAt).toLocaleTimeString("ca")}</span>
            </div>
            {v !== RUN_VERSION && (
              <p className="text-destructive text-xs">versió {v ?? "?"}, el joc és a la {RUN_VERSION}: es pot descartar en carregar</p>
            )}
            <div className="flex gap-1">
              <Button size="xs" onClick={() => load(slot.json)}>
                carrega
              </Button>
              <Button size="xs" variant="secondary" onClick={() => copy(slot.json)}>
                copia
              </Button>
              <Button size="xs" variant="destructive" onClick={() => remove(n)} onBlur={() => setConfirm(null)}>
                {confirm === n ? "segur?" : "esborra"}
              </Button>
            </div>
          </div>
        );
      })}
      <Input value={pasteName} onChange={(e) => setPasteName(e.target.value)} placeholder="nom de la partida enganxada" aria-label="nom de la partida enganxada" />
      <textarea
        value={pasted}
        onChange={(e) => setPasted(e.target.value)}
        placeholder="enganxa aquí una partida"
        aria-label="partida enganxada"
        rows={2}
        className="border-input bg-input/30 rounded-xl border p-2 text-xs"
      />
      <Button
        size="xs"
        variant="secondary"
        onClick={() => {
          store(pasteName, pasted.trim(), "partida importada");
          setPasted("");
        }}
      >
        enganxa
      </Button>
      {msg && <p className="text-muted-foreground text-xs">{msg}</p>}
    </Section>
  );
}
