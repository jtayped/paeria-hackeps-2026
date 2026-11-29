export type Vec2 = [number, number]; // [x, z] local metres, x east, z south
export interface BuildingGeom { id: string; outer: Vec2[]; holes: Vec2[][]; floors: number | null; heightM: number; }
export interface WayGeom { id: string; kind: string; name?: string; widthM: number; points: Vec2[]; }
export interface AreaGeom { id: string; kind: "square" | "pedestrian" | "park" | "grass" | "water" | "playground"; name?: string; outer: Vec2[]; holes: Vec2[][]; }
export interface PointGeom { id: string; kind: "tree" | "bench" | "fountain" | "bin"; p: Vec2; }
/**
 * Ground heights in metres relative to the scene centre, sampled every `cellM` metres in local
 * coordinates. Row-major from the north-west sample at (x0, z0): rows run north to south, columns west to east.
 */
export interface TerrainGeom { x0: number; z0: number; cellM: number; cols: number; rows: number; heights: number[]; }
export interface SceneGeometry {
  center: { lat: number; lng: number };
  radiusM: number;
  buildings: BuildingGeom[];
  ways: WayGeom[];
  areas: AreaGeom[];
  points: PointGeom[];
  /** Missing where the place is drawn flat. */
  terrain?: TerrainGeom;
  attribution: string[];
}
