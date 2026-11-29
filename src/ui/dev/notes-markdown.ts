import type { Picked, Pin, Vec3 } from "@/game/dev-view";

const OSM_TYPE: Record<string, string> = { w: "way", n: "node", r: "relation" };

/** Scene ids like "w123" as "osm:way/123", the same path openstreetmap.org uses. Other ids pass through. */
export function osmRef(id: string): string {
  const m = /^([wnr])(\d+)$/.exec(id);
  return m ? `osm:${OSM_TYPE[m[1]]}/${m[2]}` : id;
}

const n1 = (n: number) => n.toFixed(1);
const xyz = (v: Vec3) => `(${v.map(n1).join(", ")})`;

/** What was picked, in the words a developer greps the scene data for. */
export function describe(p: Picked): string {
  switch (p.kind) {
    case "building": {
      const size = [p.floors != null && `${p.floors} ${p.floors === 1 ? "floor" : "floors"}`, p.heightM != null && `${Math.round(p.heightM)} m`].filter(Boolean).join(", ");
      return `building ${p.id ?? "(unknown)"}${size ? ` (${size})` : ""}`;
    }
    case "landmark":
      return `landmark "${p.name}"`;
    case "street":
    case "area":
      return `ground on ${p.osmKind} ${p.name ? `"${p.name}"` : osmRef(p.id ?? "")}`;
    case "tree":
      return p.id ? `tree ${osmRef(p.id)}` : "tree (generated)";
    case "lamp":
      return "lamp (generated)";
    case "citizen":
      return `citizen ${p.id}`;
    case "prop":
      return `prop ${p.id}`;
    default:
      return p.kind;
  }
}

/** All pins of a place as a markdown list a developer can act on without guessing. */
export function notesMarkdown(place: { id: string; name: string }, pins: Pin[]): string {
  const lines = pins.flatMap(({ pick, note }) => [
    `- ${describe(pick)} at (${n1(pick.point[0])}, ${n1(pick.point[2])}): ${note.replace(/\s+/g, " ").trim()}`,
    `  view: cam ${xyz(pick.view.cam)} → ${xyz(pick.view.target)}`,
  ]);
  return [`## notes · ${place.name} (${place.id})`, ...lines].join("\n") + "\n";
}
