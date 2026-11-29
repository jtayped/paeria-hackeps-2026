import type { IndicatorKey } from "@/game/types";

export const INDICATOR_LABELS: Record<IndicatorKey, string> = {
  seguretat: "seguretat",
  inclusio: "inclusió",
  activitat: "activitat",
  soroll: "soroll",
  neteja: "neteja",
};

/** Signed number with a real minus sign. */
export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

/** Text colour for a change, where `goodWhenUp` is false for soroll. */
export const deltaTone = (n: number, goodWhenUp = true) => {
  if (n === 0) return "text-muted-foreground";
  return n > 0 === goodWhenUp ? "text-positive" : "text-destructive";
};

/** Charcoal on the light bunting colours, white on red and navy. */
export const inkOn = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#2f2f2f" : "#ffffff";
};
