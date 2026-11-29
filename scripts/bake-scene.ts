// Bakes each place's 3D scene into public/scenes/<id>.json: Catastro buildings, OpenStreetMap ways,
// areas and points, and ICGC terrain within the place's radius, with the terrain reshapes from
// src/game/terrain-shape.ts applied. Run after adding a place or changing its centre or radius.
// usage: pnpm bake [place-id]   (all places when no id is given)
import { mkdirSync, writeFileSync } from "node:fs";
import { PLACES } from "../src/game/places";
import { shapeTerrain, TERRAIN_SHAPES } from "../src/game/terrain-shape";
import { buildArea } from "../server/geometry";

const only = process.argv[2];
const ids = Object.keys(PLACES).filter((id) => !only || id === only);
if (!ids.length) throw new Error(`unknown place ${only}`);
mkdirSync("public/scenes", { recursive: true });

for (const id of ids) {
  const p = PLACES[id];
  const g = await buildArea({ lat: p.lat, lng: p.lng, radiusM: p.radiusM ?? 160 });
  if (g.terrain && TERRAIN_SHAPES[id]) g.terrain = shapeTerrain(g.terrain, TERRAIN_SHAPES[id]);
  const json = JSON.stringify(g);
  writeFileSync(`public/scenes/${id}.json`, json);
  const unknown = g.buildings.filter((b) => b.floors === null).length;
  const t = g.terrain;
  const relief = t ? `, terrain ${t.cols}x${t.rows} from ${Math.min(...t.heights)} to ${Math.max(...t.heights)} m` : ", flat";
  console.log(`${id}: buildings ${g.buildings.length} (${unknown} no floors), ways ${g.ways.length}, areas ${g.areas.length}, points ${g.points.length}${relief}, ${(json.length / 1024).toFixed(0)} KB`);
}
