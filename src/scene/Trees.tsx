import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { SceneGeometry, TerrainGeom, Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { Footprints, hash, inPolygon, nearWay, rng } from "./geometry";
import { softToon } from "./materials";
import { tone } from "./palette";

const dummy = new THREE.Object3D();
const GREENS = ["#03c8aa", "#42b69f", "#2fd3b5", "#36a88f"].map((c) => new THREE.Color(tone(c, 0.85)));

/** One smooth lumpy blob per crown: merged spheres leave creases that the ink pass draws as scribbles. */
function crownGeometry() {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 4).deleteAttribute("normal").deleteAttribute("uv"));
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + 0.13 * Math.sin(v.x * 2.3 + 0.4) * Math.sin(v.z * 2.1 + 1.1) + 0.09 * Math.sin(v.y * 2.9 + v.z * 1.7));
    // flatter underside, like a pruned crown
    if (v.y < 0) v.y *= 0.85;
    p.setXYZ(i, v.x, v.y + 0.05, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export interface TreeSpot {
  p: Vec2;
  scale: number;
  tint: number;
}

/**
 * Trees that OpenStreetMap doesn't map, read off the ICGC orthophoto, per place. Campus de Cappont: the
 * young trees dotted over the paved square and along its paths, and the three on the Torre Abizanda lawn. Ricard Vinyes: the grove on the square's west side.
 */
const PLANTED: Record<string, Vec2[]> = {
  "eps-cappont": [
    [8, -156], [-2, -151], [79, -145], [51, -130], [54, -125], [120, -119], [111, -117], [45, -115], [120, -110], [72, -109], [59, -104], [128, -104],
    [70, -93], [87, -91], [84, -83], [-66, -82], [99, -78], [-72, -74], [94, -74], [111, -68], [-81, -65], [127, -64], [-88, -58], [114, -57], [127, -56],
    [-1, -55], [147, -50], [-97, -49], [136, -49], [129, -46], [-3, -45], [6, -44], [141, -42], [-104, -40], [21, -40], [34, -31], [115, -26], [15, -25],
    [106, -24], [6, -23], [-122, -22], [62, -18], [28, -16], [10, -10], [76, -10], [158, -9], [62, -7], [-137, -6], [42, -6], [70, -6], [-9, -4], [114, -2],
    [22, -1], [58, 3], [111, 5], [3, 6], [148, 8], [37, 9], [-15, 11], [17, 15], [-33, 17], [142, 20], [-2, 21], [-20, 27], [116, 43], [-45, 48],
    [-54, 50], [-90, 60], [-103, 63], [-51, 63], [-57, 78], [-76, 84], [-95, 90], [-62, 94], [88, 99], [-100, 105], [85, 108], [-68, 109], [66, 110],
    [85, 111], [-87, 115], [-55, 119], [74, 120], [-107, 121], [-74, 124], [-43, 128], [-93, 130], [-10, 133], [-67, 136], [-29, 138], [-38, 141],
    [-55, 142], [3, 142], [-46, 144], [38, 146], [-37, 148], [-33, 149], [-21, 149], [16, 149], [78, 150], [37, 152], [29, 166],
    [-30, 72], [-22, 88], [36, 34],
  ],
  "ricard-vinyes": [
    [-60, -22], [-50, -20], [-42, -17], [-26, -6], [-10, 34], [-4, 22], [2, -47], [10, -33], [26, 5],
  ],
};

/** Park and grass areas per place that are open lawn, so the park scatter leaves them to their `PLANTED` trees. */
const OPEN: Record<string, string[]> = {
  // the Plaça de la Torre Abizanda: a grassy mound with a few trees
  "eps-cappont": ["w45544826"],
};

/** OSM trees, the place's unmapped trees, plus plane trees scattered through parks and along the wider streets. */
export function placeTrees(geom: SceneGeometry, foot: Footprints, placeId: string): TreeSpot[] {
  const R = geom.radiusM - 4;
  const rand = rng(hash(geom.center.lat + "," + geom.center.lng));
  const out: TreeSpot[] = [];
  const ok = (x: number, z: number) => Math.hypot(x, z) < R && foot.free(x, z, 2.5) && out.every((t) => Math.hypot(t.p[0] - x, t.p[1] - z) > 4.5);
  const add = (x: number, z: number) => out.push({ p: [x, z], scale: 0.8 + rand() * 0.5, tint: rand() });

  for (const pt of geom.points) if (pt.kind === "tree" && ok(pt.p[0], pt.p[1])) add(pt.p[0], pt.p[1]);
  for (const [x, z] of PLANTED[placeId] ?? []) if (ok(x, z)) add(x, z);

  const roads = geom.ways.filter((w) => w.kind !== "path" && w.kind !== "footway" && w.kind !== "steps");
  const open = new Set(OPEN[placeId] ?? []);
  for (const a of geom.areas.filter((x) => (x.kind === "park" || x.kind === "grass") && !open.has(x.id))) {
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, z] of a.outer) [x0, z0, x1, z1] = [Math.min(x0, x), Math.min(z0, z), Math.max(x1, x), Math.max(z1, z)];
    const tries = Math.min(300, ((x1 - x0) * (z1 - z0)) / 70);
    for (let i = 0; i < tries && out.length < 420; i++) {
      const x = x0 + rand() * (x1 - x0);
      const z = z0 + rand() * (z1 - z0);
      if (!inPolygon(x, z, a.outer, a.holes) || nearWay(x, z, roads, new Set(roads.map((w) => w.kind)), 0.5)) continue;
      if (ok(x, z)) add(x, z);
    }
  }

  for (const a of geom.areas.filter((x) => x.kind === "square" || x.kind === "pedestrian")) {
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, z] of a.outer) [x0, z0, x1, z1] = [Math.min(x0, x), Math.min(z0, z), Math.max(x1, x), Math.max(z1, z)];
    const tries = Math.min(80, ((x1 - x0) * (z1 - z0)) / 140);
    for (let i = 0; i < tries; i++) {
      const x = x0 + rand() * (x1 - x0);
      const z = z0 + rand() * (z1 - z0);
      if (Math.hypot(x, z) < R && inPolygon(x, z, a.outer, a.holes) && foot.free(x, z, 4) && out.every((t) => Math.hypot(t.p[0] - x, t.p[1] - z) > 8)) add(x, z);
    }
  }

  for (const w of geom.ways) {
    if (!["primary", "secondary", "tertiary", "pedestrian"].includes(w.kind) || w.widthM < 8) continue;
    for (let i = 1; i < w.points.length; i++) {
      const [ax, az] = w.points[i - 1];
      const [bx, bz] = w.points[i];
      const len = Math.hypot(bx - ax, bz - az);
      const nx = -(bz - az) / len;
      const nz = (bx - ax) / len;
      for (let s = 4; s < len - 2; s += 11)
        for (const side of [-1, 1]) {
          const off = w.widthM / 2 + 1.2;
          const x = ax + ((bx - ax) * s) / len + nx * off * side;
          const z = az + ((bz - az) * s) / len + nz * off * side;
          if (out.length < 600 && ok(x, z)) add(x, z);
        }
    }
  }
  return out;
}

export function Trees({ trees, terrain }: { trees: TreeSpot[]; terrain: TerrainGeom | undefined }) {
  const trunks = useRef<THREE.InstancedMesh>(null);
  const crowns = useRef<THREE.InstancedMesh>(null);
  const crownGeo = useMemo(crownGeometry, []);
  useLayoutEffect(() => {
    if (!trunks.current || !crowns.current) return;
    trees.forEach((t, i) => {
      const ground = terrainAt(terrain, t.p[0], t.p[1]);
      dummy.position.set(t.p[0], ground + 1.6 * t.scale, t.p[1]);
      dummy.rotation.set(0, t.tint * 6, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      trunks.current!.setMatrixAt(i, dummy.matrix);
      dummy.position.y = ground + 4.6 * t.scale;
      dummy.scale.set(t.scale * 2.7, t.scale * 2.4, t.scale * 2.7);
      dummy.updateMatrix();
      crowns.current!.setMatrixAt(i, dummy.matrix);
      crowns.current!.setColorAt(i, GREENS[Math.floor(t.tint * GREENS.length)]);
    });
    trunks.current.instanceMatrix.needsUpdate = true;
    crowns.current.instanceMatrix.needsUpdate = true;
    if (crowns.current.instanceColor) crowns.current.instanceColor.needsUpdate = true;
    trunks.current.computeBoundingSphere();
    crowns.current.computeBoundingSphere();
  }, [trees, terrain]);
  return (
    <>
      <instancedMesh key={`t${trees.length}`} ref={trunks} args={[undefined, undefined, trees.length]} castShadow material={softToon("#7a5a3a")}>
        <cylinderGeometry args={[0.16, 0.24, 3.2, 6]} />
      </instancedMesh>
      <instancedMesh key={`c${trees.length}`} ref={crowns} args={[crownGeo, undefined, trees.length]} castShadow receiveShadow material={softToon("#ffffff")}>
      </instancedMesh>
    </>
  );
}
