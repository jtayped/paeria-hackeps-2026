import type { CitizenId, Reaction } from "@/game/types";

/** Seconds a citizen holds the floor while the group chats. */
const CHAT_TURN = 4.5;
/** Seconds each citizen speaks for after a decision. */
export const SPEAK_TURN = 1.8;

/** Who holds the floor while the group chats, `t` seconds in: a different one of the `n` citizens every few seconds. */
export function chatTalker(t: number, n: number): number {
  const slot = Math.floor(t / CHAT_TURN);
  // each turn moves on by 2 or 3 places (1 in small groups), never a whole lap, so nobody talks twice in a row
  return n > 3 ? (slot * 2 + Math.floor(slot / 3)) % n : slot % n;
}

/** The order the citizens speak in after a decision: the one it helps most first, the one it hurts most last. */
export const speakingOrder = (reactions: Reaction[], involved: CitizenId[]): CitizenId[] =>
  reactions
    .filter((r) => involved.includes(r.citizen))
    .sort((a, b) => b.satisfaction_delta - a.satisfaction_delta)
    .map((r) => r.citizen);

/** Who is speaking `since` seconds into the reactions; null once everyone has spoken. */
export const speakerAt = (order: CitizenId[], since: number): CitizenId | null => order[Math.floor(since / SPEAK_TURN)] ?? null;
