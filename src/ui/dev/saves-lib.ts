export const SLOTS_KEY = "lleida-en-joc-saves";

export type Slot = { json: string; savedAt: number };
export type Slots = Record<string, Slot>;

/** A run save is zustand persist output: `{ state: {...}, version: number }`. Returns the version, or null when the text is not one. */
export function saveVersion(text: string): number | null {
  try {
    const v: unknown = JSON.parse(text);
    if (typeof v !== "object" || v === null) return null;
    const { state, version } = v as { state?: unknown; version?: unknown };
    if (typeof state !== "object" || state === null || typeof version !== "number") return null;
    return version;
  } catch {
    return null;
  }
}

export function readSlots(storage: Pick<Storage, "getItem">): Slots {
  try {
    const v: unknown = JSON.parse(storage.getItem(SLOTS_KEY) ?? "{}");
    return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Slots) : {};
  } catch {
    return {};
  }
}

/** Stores `json` under `name`; returns an error message in Catalan, or null on success. */
export function putSlot(storage: Pick<Storage, "getItem" | "setItem">, name: string, json: string, now = Date.now()): string | null {
  const key = name.trim();
  if (!key) return "posa-li un nom";
  if (saveVersion(json) === null) return "això no és una partida vàlida";
  try {
    storage.setItem(SLOTS_KEY, JSON.stringify({ ...readSlots(storage), [key]: { json, savedAt: now } }));
    return null;
  } catch {
    return "no s'ha pogut desar";
  }
}

export function deleteSlot(storage: Pick<Storage, "getItem" | "setItem">, name: string): void {
  const rest = readSlots(storage);
  delete rest[name];
  try {
    storage.setItem(SLOTS_KEY, JSON.stringify(rest));
  } catch {
    /* storage unavailable: nothing to delete */
  }
}
