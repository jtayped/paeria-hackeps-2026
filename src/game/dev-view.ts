import { create } from "zustand";
import type { CitizenLook } from "./look";
import { PLACES } from "./places";

/** View state of the dev view (`?dev` in the URL): what is hidden, what is selected, and the notes pinned per place. */

export type LayerId = "buildings" | "landmarks" | "ground" | "trees" | "lamps" | "walkers" | "pigeons" | "citizens" | "props";
export const LAYERS: LayerId[] = ["buildings", "landmarks", "ground", "trees", "lamps", "walkers", "pigeons", "citizens", "props"];

export type Vec3 = [number, number, number];
/** Camera position and the point it looks at, in local metres. */
export interface View {
  cam: Vec3;
  target: Vec3;
}

export type PickKind = "building" | "landmark" | "street" | "area" | "ground" | "tree" | "lamp" | "citizen" | "walker" | "pigeon" | "prop";

/** Something clicked in the scene. `point` is in local metres (x east, y up, z south). */
export interface Picked {
  kind: PickKind;
  /** Catastro id for buildings, OSM id for streets, areas and mapped trees, citizen id, or prop name. Landmarks have only a name. */
  id?: string;
  name?: string;
  /** OSM kind of a street or area, like "footway" or "square". */
  osmKind?: string;
  floors?: number | null;
  heightM?: number;
  point: Vec3;
  view: View;
}

export interface Pin {
  key: string;
  note: string;
  pick: Picked;
}

interface DevStore {
  enabled: boolean;
  hidden: LayerId[];
  grid: boolean;
  selected: Picked | null;
  pins: Record<string, Pin[]>;
  /** Last fly-to request; a new object each time so the camera can tell repeats apart. */
  flight: View | null;
  /** A place shown without a situation (it has none in the season yet); null shows the previewed situation's place. */
  place: string | null;
  showPlace: (placeId: string | null) => void;
  /** Look shown up close in the look preview; null when the preview is closed. */
  look: CitizenLook | null;
  setLook: (look: CitizenLook | null) => void;
  toggleLayer: (id: LayerId) => void;
  toggleGrid: () => void;
  select: (p: Picked | null) => void;
  addPin: (placeId: string, note: string) => void;
  removePin: (placeId: string, key: string) => void;
  flyTo: (view: View) => void;
}

const storageKey = (placeId: string) => `ciutat-dev-notes:${placeId}`;

function loadPins(placeId: string): Pin[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey(placeId)) ?? "[]");
    return Array.isArray(parsed) ? (parsed as Pin[]) : [];
  } catch {
    return [];
  }
}

function savePins(placeId: string, pins: Pin[]) {
  try {
    localStorage.setItem(storageKey(placeId), JSON.stringify(pins));
  } catch {
    // storage can be full or blocked; the pins still live for this session
  }
}

const enabled = typeof location !== "undefined" && new URLSearchParams(location.search).has("dev");

export const useDev = create<DevStore>((set, get) => ({
  enabled,
  hidden: [],
  grid: false,
  selected: null,
  pins: enabled ? Object.fromEntries(Object.keys(PLACES).map((id) => [id, loadPins(id)])) : {},
  flight: null,
  place: null,
  showPlace: (place) => set({ place }),
  look: null,
  setLook: (look) => set({ look }),
  toggleLayer: (id) => set({ hidden: get().hidden.includes(id) ? get().hidden.filter((h) => h !== id) : [...get().hidden, id] }),
  toggleGrid: () => set({ grid: !get().grid }),
  select: (selected) => set({ selected }),
  addPin: (placeId, note) => {
    const pick = get().selected;
    if (!pick || !note.trim()) return;
    const pins = [...(get().pins[placeId] ?? []), { key: Date.now().toString(36), note: note.trim(), pick }];
    savePins(placeId, pins);
    set({ pins: { ...get().pins, [placeId]: pins } });
  },
  removePin: (placeId, key) => {
    const pins = (get().pins[placeId] ?? []).filter((p) => p.key !== key);
    savePins(placeId, pins);
    set({ pins: { ...get().pins, [placeId]: pins } });
  },
  flyTo: (view) => set({ flight: { ...view } }),
}));

