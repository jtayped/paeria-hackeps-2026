import { create } from "zustand";

/** Whether the 3D scene has drawn a place yet: the scene sets it, the overlay shows a loading note until it is ready. */
export type SceneStatus = "loading" | "ready" | "failed";

export const useSceneStatus = create<{ status: SceneStatus }>(() => ({ status: "loading" }));
