import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { SceneGeometry, TerrainGeom, Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { env, reducedMotion } from "./env";
import { rng } from "./geometry";
import { FIGURE_SCALE } from "./citizen-look";
import { softToon } from "./materials";

const tmpColor = new THREE.Color();
const dummy = new THREE.Object3D();

/** Ways people can walk along, as polylines in metres, clipped to the island. */
export function walkways(geom: SceneGeometry): Vec2[][] {
  const R = geom.radiusM - 6;
  const lines: Vec2[][] = [];
  for (const w of geom.ways) {
    if (!["pedestrian", "footway", "living_street", "path", "residential", "tertiary", "primary", "secondary"].includes(w.kind)) continue;
    let cur: Vec2[] = [];
    for (const p of w.points) {
      if (Math.hypot(p[0], p[1]) < R) cur.push(p);
      else {
        if (cur.length > 1) lines.push(cur);
        cur = [];
      }
    }
    if (cur.length > 1) lines.push(cur);
  }
  return lines.filter((l) => l.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0) > 15);
}

interface Line {
  pts: Vec2[];
  cum: number[];
  len: number;
}

function toLine(pts: Vec2[]): Line {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, len: cum[cum.length - 1] };
}

function sample(l: Line, s: number): [number, number, number] {
  let i = 1;
  while (i < l.cum.length - 1 && l.cum[i] < s) i++;
  const a = l.pts[i - 1];
  const b = l.pts[i];
  const t = (s - l.cum[i - 1]) / (l.cum[i] - l.cum[i - 1] || 1);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], b[1] - a[1])];
}

const MAX_WALKERS = 48;
const PASSERBY = ["#f08a6c", "#7d95c9", "#f5d66e", "#5fc1a8", "#f2a066", "#8fa3b8", "#e9787a", "#6aa9d8", "#c9b8a6"];

/** Background passers-by along the ways; how many follows the place's activitat. */
export function Walkers({ ways, activitat, avoid, terrain }: { ways: Vec2[][]; activitat: number; avoid: Vec2[]; terrain: TerrainGeom | undefined }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    const body = new THREE.CapsuleGeometry(0.25, 0.5, 4, 10).translate(0, 0.62, 0);
    const head = new THREE.SphereGeometry(0.2, 12, 10).translate(0, 1.32, 0);
    return mergeGeometries([body, head])!;
  }, []);
  const lines = useMemo(() => ways.map(toLine), [ways]);
  const agents = useMemo(() => {
    const rand = rng(0.37 + lines.length / 1000);
    return Array.from({ length: MAX_WALKERS }, () => {
      const line = Math.floor(rand() * lines.length);
      return { line, s: rand() * lines[line].len, dir: rand() < 0.5 ? 1 : -1, speed: 1.1 + rand() * 0.6, off: (rand() - 0.5) * 2.4, phase: rand() * 10, rand };
    });
  }, [lines]);

  useLayoutEffect(() => {
    agents.forEach((_, i) => mesh.current?.setColorAt(i, tmpColor.set(PASSERBY[i % PASSERBY.length])));
    if (mesh.current?.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  }, [agents]);

  useFrame((state, dt) => {
    const m = mesh.current;
    if (!m || !lines.length) return;
    const n = Math.round((MAX_WALKERS * Math.min(100, activitat)) / 100 * (1 - env.night * 0.55));
    m.count = n;
    const step = Math.min(dt, 0.1) * (reducedMotion ? 0.4 : 1);
    for (let i = 0; i < n; i++) {
      const a = agents[i];
      let l = lines[a.line];
      a.s += a.dir * a.speed * step;
      if (a.s < 0 || a.s > l.len) {
        a.line = Math.floor(a.rand() * lines.length);
        l = lines[a.line];
        a.dir = a.rand() < 0.5 ? 1 : -1;
        a.s = a.dir > 0 ? 0 : l.len;
      }
      const [x, z, h] = sample(l, a.s);
      const heading = a.dir > 0 ? h : h + Math.PI;
      let px = x + Math.cos(h) * a.off;
      let pz = z - Math.sin(h) * a.off;
      for (const c of avoid) {
        const d = Math.hypot(px - c[0], pz - c[1]);
        if (d < 3.2 && d > 0.01) {
          px = c[0] + ((px - c[0]) / d) * 3.2;
          pz = c[1] + ((pz - c[1]) / d) * 3.2;
        }
      }
      const t = state.clock.elapsedTime * a.speed * 4 + a.phase;
      dummy.position.set(px, terrainAt(terrain, px, pz) + Math.abs(Math.sin(t)) * 0.08, pz);
      dummy.rotation.set(0, heading, Math.sin(t) * 0.05);
      dummy.scale.setScalar(FIGURE_SCALE * 0.95);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[geo, undefined, MAX_WALKERS]} castShadow frustumCulled={false} material={softToon("#ffffff")}>
    </instancedMesh>
  );
}
