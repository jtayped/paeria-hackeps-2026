import { describe as group, expect, it } from "vitest";
import type { Picked, Pin } from "@/game/dev-view";
import { describe, notesMarkdown, osmRef } from "./notes-markdown";

const view: Picked["view"] = { cam: [10, 80.25, 140], target: [3, 0, 8.5] };
const pin = (pick: Omit<Picked, "view">, note: string): Pin => ({ key: note, note, pick: { ...pick, view } });

group("notesMarkdown", () => {
  it("writes one line per pin plus its view, under the place heading", () => {
    const md = notesMarkdown({ id: "sant-joan", name: "plaça de sant joan" }, [
      pin({ kind: "building", id: "1234567DF0000A", floors: 5, heightM: 18.2, point: [12.44, 9, -40.06] }, "make it taller,\n it's the church"),
      pin({ kind: "area", id: "w85472779", osmKind: "square", name: "plaça de sant joan", point: [3, 0.04, 8.5] }, "add a fountain here"),
      pin({ kind: "tree", id: "n123", point: [-20, 0, 5.2] }, "remove"),
    ]);
    expect(md).toBe(
      [
        "## notes · plaça de sant joan (sant-joan)",
        "- building 1234567DF0000A (5 floors, 18 m) at (12.4, -40.1): make it taller, it's the church",
        "  view: cam (10.0, 80.3, 140.0) → (3.0, 0.0, 8.5)",
        '- ground on square "plaça de sant joan" at (3.0, 8.5): add a fountain here',
        "  view: cam (10.0, 80.3, 140.0) → (3.0, 0.0, 8.5)",
        "- tree osm:node/123 at (-20.0, 5.2): remove",
        "  view: cam (10.0, 80.3, 140.0) → (3.0, 0.0, 8.5)",
        "",
      ].join("\n"),
    );
  });
});

group("describe", () => {
  it("names unnamed streets by OSM id and generated things as generated", () => {
    expect(describe({ kind: "street", id: "w36968120", osmKind: "footway", point: [0, 0, 0], view })).toBe("ground on footway osm:way/36968120");
    expect(describe({ kind: "tree", point: [0, 0, 0], view })).toBe("tree (generated)");
    expect(describe({ kind: "building", id: "X", floors: null, heightM: 6, point: [0, 0, 0], view })).toBe("building X (6 m)");
    expect(describe({ kind: "citizen", id: "karim", point: [0, 0, 0], view })).toBe("citizen karim");
    expect(describe({ kind: "landmark", name: "església de sant joan", point: [0, 0, 0], view })).toBe('landmark "església de sant joan"');
  });
  it("leaves Catastro ids alone", () => {
    expect(osmRef("2298501CG0029G_part1")).toBe("2298501CG0029G_part1");
  });
});
