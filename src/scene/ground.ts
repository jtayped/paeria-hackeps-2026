import * as THREE from "three";
import type { AreaGeom, SceneGeometry, Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { drape, terrainNormal } from "./geometry";
import { bareShare } from "./island";
import { FADE, makeSoftToon, patch, withWorld } from "./materials";
import { PALETTE } from "./palette";

export const WAY_STYLE: Record<string, { color: string; y: number } | undefined> = {
  primary: { color: PALETTE.road, y: 0.06 },
  primary_link: { color: PALETTE.road, y: 0.06 },
  secondary: { color: PALETTE.road, y: 0.06 },
  tertiary: { color: PALETTE.road, y: 0.06 },
  residential: { color: PALETTE.road, y: 0.06 },
  service: { color: PALETTE.road, y: 0.055 },
  living_street: { color: PALETTE.footway, y: 0.07 },
  pedestrian: { color: PALETTE.footway, y: 0.07 },
  footway: { color: PALETTE.footway, y: 0.08 },
  steps: { color: PALETTE.footway, y: 0.08 },
  cycleway: { color: "#cfe3f3", y: 0.08 },
  path: { color: PALETTE.path, y: 0.08 },
};

export const AREA_STYLE: Record<AreaGeom["kind"], { color: string; y: number }> = {
  park: { color: PALETTE.park, y: 0.02 },
  grass: { color: PALETTE.grass, y: 0.03 },
  square: { color: PALETTE.paving, y: 0.04 },
  pedestrian: { color: PALETTE.paving, y: 0.04 },
  playground: { color: PALETTE.playground, y: 0.045 },
  water: { color: PALETTE.water, y: 0.05 },
};

/** Surface pattern drawn by the ground material: 0 plain, 1 paving slabs, 2 mown grass. */
const GROUND_PATTERN: Record<AreaGeom["kind"], number> = { park: 2, grass: 2, square: 1, pedestrian: 1, playground: 0, water: 0 };

/**
 * Areas and street ribbons merged into one geometry with vertex colours, laid on the terrain:
 * each layer keeps its height `y` above the ground, so the stacking order holds on slopes too.
 */
export function buildGround(geom: SceneGeometry): THREE.BufferGeometry {
  const t = geom.terrain;
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const kinds: number[] = [];
  const c = new THREE.Color();
  const bare = new THREE.Color(PALETTE.slope);
  const v = new THREE.Color();
  let kind = 0;
  // lawns on the steep hillsides are dry earth, as on the bare ground round them
  let dries = false;
  const tri = (corners: Vec2[], y: number) => {
    for (const [a, b, d] of drape(t, corners)) {
      // keep every triangle facing up
      const up = (b[1] - a[1]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[1] - a[1]);
      for (const [x, z] of up >= 0 ? [a, b, d] : [a, d, b]) {
        const [h, n] = [terrainAt(t, x, z), terrainNormal(t, x, z)];
        pos.push(x, h + y, z);
        nor.push(...n);
        v.copy(c).lerp(bare, dries ? bareShare(h, n[1]) : 0);
        col.push(v.r, v.g, v.b);
        kinds.push(kind);
      }
    }
  };

  const order: AreaGeom["kind"][] = ["park", "grass", "square", "pedestrian", "playground", "water"];
  for (const areaKind of order)
    for (const a of geom.areas.filter((x) => x.kind === areaKind)) {
      const st = AREA_STYLE[areaKind];
      c.set(st.color);
      kind = GROUND_PATTERN[a.kind];
      dries = a.kind === "park" || a.kind === "grass";
      const tris = THREE.ShapeUtils.triangulateShape(
        a.outer.map(([x, z]) => new THREE.Vector2(x, z)),
        a.holes.map((r) => r.map(([x, z]) => new THREE.Vector2(x, z))),
      );
      const all = [...a.outer, ...a.holes.flat()];
      for (const ix of tris) tri(ix.map((i) => all[i]), st.y);
    }

  for (const w of geom.ways) {
    const st = WAY_STYLE[w.kind];
    if (!st || w.points.length < 2) continue;
    c.set(st.color);
    kind = st.color === PALETTE.road ? 0 : 1;
    dries = false;
    const hw = Math.max(1, w.widthM) / 2;
    const pts = w.points;
    const side: number[][] = [];
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      let dx = next[0] - prev[0];
      let dz = next[1] - prev[1];
      const l = Math.hypot(dx, dz) || 1;
      dx /= l;
      dz /= l;
      side.push([-dz * hw, dx * hw]);
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const l0: Vec2 = [a[0] + side[i][0], a[1] + side[i][1]];
      const r0: Vec2 = [a[0] - side[i][0], a[1] - side[i][1]];
      const l1: Vec2 = [b[0] + side[i + 1][0], b[1] + side[i + 1][1]];
      const r1: Vec2 = [b[0] - side[i + 1][0], b[1] - side[i + 1][1]];
      tri([l0, r0, r1], st.y);
      tri([l0, r1, l1], st.y);
    }
    // round caps hide gaps where ways meet
    for (const p of [pts[0], pts[pts.length - 1]]) {
      const n = 10;
      for (let k = 0; k < n; k++) {
        const t0 = (k / n) * Math.PI * 2;
        const t1 = ((k + 1) / n) * Math.PI * 2;
        tri([p, [p[0] + Math.cos(t0) * hw, p[1] + Math.sin(t0) * hw], [p[0] + Math.cos(t1) * hw, p[1] + Math.sin(t1) * hw]], st.y);
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("aKind", new THREE.Float32BufferAttribute(kinds, 1));
  return g;
}

/** Ground layers: vertex colours, cut to the island's outline and softened at its edge. */
export function makeGroundMaterial() {
  return patch(makeSoftToon("#ffffff", { vertexColors: true }), (shader) => {
    withWorld(shader);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aKind;\nvarying float vKind;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvKind = aKind;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vKind;").replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      if (vKind > 0.5 && vKind < 1.5) {
        vec2 q = vWorldXZ / 1.8;
        vec2 g = abs(fract(q) - 0.5);
        float w = max(fwidth(q.x), fwidth(q.y));
        float joint = smoothstep(0.5 - w * 1.5, 0.5, max(g.x, g.y)) * (1.0 - smoothstep(0.1, 0.3, w));
        diffuseColor.rgb *= 1.0 - joint * 0.07;
      } else if (vKind > 1.5) {
        float stripe = step(0.5, fract((vWorldXZ.x + vWorldXZ.y) / 6.0));
        diffuseColor.rgb *= 0.965 + stripe * 0.06;
      }
      ${FADE}`,
    );
  });
}
