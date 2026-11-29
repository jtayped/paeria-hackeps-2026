import { Caragol } from "./caragol";

/** How an amount of caragols is written everywhere it's shown; null is a price not known yet. */
export function Cost({ value, prefix = "", size }: { value: number | null; prefix?: string; size?: string }) {
  return (
    <span className="whitespace-nowrap tabular-nums">
      {prefix}
      {value ?? "?"}
      <span className="sr-only"> caragols</span> <Caragol size={size} />
    </span>
  );
}
