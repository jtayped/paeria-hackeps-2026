import { CITIZENS } from "@/game/citizens";
import { useGame } from "@/game/store";
import { CITIZEN_IDS, type CitizenId } from "@/game/types";
import { cn } from "@/lib/utils";
import { signed, deltaTone, inkOn } from "./format";

const R = 19;
const C = 2 * Math.PI * R;

function Portrait({ id, involved }: { id: CitizenId; involved: boolean }) {
  const satisfaction = useGame((s) => s.city.satisfaction[id]);
  const reaction = useGame((s) => (s.phase === "reacting" ? s.lastResult?.reactions.find((r) => r.citizen === id) : undefined));
  const card = CITIZENS[id];
  const value = Math.round(satisfaction);

  return (
    <li className={cn("group flex w-14 flex-col items-center gap-1 transition-opacity duration-500", !involved && !reaction && "opacity-55")}>
      <div className="relative size-12" role="img" aria-label={`${card.name}, satisfacció ${value} de 100`}>
        <svg viewBox="0 0 44 44" className="size-full -rotate-90">
          <circle cx="22" cy="22" r={R} fill="none" stroke="var(--border)" strokeWidth="3" />
          <circle
            cx="22"
            cy="22"
            r={R}
            fill="none"
            stroke={card.color}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - value / 100)}
            className="transition-[stroke-dashoffset] duration-1000 ease-out"
          />
        </svg>
        <span className="font-heading absolute inset-[7px] grid place-items-center rounded-full text-sm font-bold" style={{ background: card.color, color: inkOn(card.color) }}>
          {card.name[0]}
        </span>
        {reaction && reaction.satisfaction_delta !== 0 && (
          <span className={cn("bg-card absolute -top-1 -right-2 rounded-full px-1.5 text-xs font-semibold tabular-nums shadow-sm", deltaTone(reaction.satisfaction_delta))}>
            {signed(reaction.satisfaction_delta)}
          </span>
        )}
      </div>
      <span className="text-xs font-medium">{card.name}</span>
      <span className="text-muted-foreground -mt-1 text-[11px] tabular-nums opacity-0 transition-opacity group-hover:opacity-100">{value}</span>
    </li>
  );
}

export function CitizenStrip() {
  const involved = useGame((s) => s.situation().involved);
  return (
    <ul className="bg-card/95 flex gap-1 rounded-2xl px-3 pt-3 pb-1 shadow-panel">
      {CITIZEN_IDS.map((id) => (
        <Portrait key={id} id={id} involved={involved.includes(id)} />
      ))}
    </ul>
  );
}
