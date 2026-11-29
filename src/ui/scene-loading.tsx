import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useSceneStatus } from "@/game/scene-status";

/** After this long still loading, the note also offers a reload, in case a request hung. */
const SLOW_MS = 20_000;

/** A quiet note at the top while the 3D city loads, and what to do if it never does. */
export function SceneLoading() {
  const status = useSceneStatus((s) => s.status);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (status !== "loading") return;
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(t);
  }, [status]);
  if (status === "ready") return null;
  const failed = status === "failed";

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] flex justify-center px-4">
      <div role="status" className="bg-card/95 shadow-panel pointer-events-auto flex items-center gap-3 rounded-full px-4 py-2 text-sm">
        {failed ? (
          <span>no s'ha pogut carregar la ciutat.</span>
        ) : (
          <>
            <span className="flex gap-1" aria-hidden>
              {[0, 1, 2].map((i) => (
                <span key={i} className="bg-primary animate-chatter size-1.5 rounded-full motion-reduce:animate-none" style={{ animationDelay: `${i * 120}ms` }} />
              ))}
            </span>
            <span className="text-muted-foreground">carregant lleida…</span>
          </>
        )}
        {(failed || slow) && (
          <Button size="sm" variant="ghost" className="-my-1 -mr-2 rounded-full" onClick={() => location.reload()}>
            torna-ho a provar
          </Button>
        )}
      </div>
    </div>
  );
}
