import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { Footprints } from "./geometry";
import { softToon } from "./materials";

const dummy = new THREE.Object3D();

/** Facade-to-facade spans across the open space near the citizens, kept clear of their heads. */
export function buntingStrings(foot: Footprints, center: Vec2, spots: Vec2[]): [THREE.Vector3, THREE.Vector3][] {
  const hit = (o: Vec2, a: number) => {
    for (let d = 1; d < 40; d += 0.5) {
      const x = o[0] + Math.sin(a) * d;
      const z = o[1] + Math.cos(a) * d;
      const b = foot.at(x, z);
      if (!b) continue;
      const [px, pz] = [x - Math.sin(a) * 0.3, z - Math.cos(a) * 0.3];
      const ground = terrainAt(foot.terrain, px, pz);
      // how much of the facade stands above the street here
      const h = foot.base(b) + b.heightM - ground;
      return h > 6 ? new THREE.Vector3(px, ground + Math.min(h - 1, 8), pz) : null;
    }
    return null;
  };
  const clear = (p: THREE.Vector3, q: THREE.Vector3) =>
    spots.every((s) => {
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const t = Math.max(0, Math.min(1, ((s[0] - p.x) * dx + (s[1] - p.z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(s[0] - p.x - t * dx, s[1] - p.z - t * dz) > 6;
    });
  const out: [THREE.Vector3, THREE.Vector3][] = [];
  for (const [ox, oz] of [[0, -14], [14, 0], [-14, 0], [0, 14], [10, -10], [-10, 10]]) {
    const o: Vec2 = [center[0] + ox, center[1] + oz];
    if (!foot.free(o[0], o[1], 1)) continue;
    for (let k = 0; k < 12 && out.length < 2; k++) {
      const a = (k * Math.PI) / 12;
      const p = hit(o, a);
      const q = hit(o, a + Math.PI);
      if (!p || !q || p.distanceTo(q) < 14 || p.distanceTo(q) > 60 || !clear(p, q)) continue;
      const dir = Math.atan2(q.x - p.x, q.z - p.z);
      if (out.some(([u, v]) => Math.abs(Math.sin(Math.atan2(v.x - u.x, v.z - u.z) - dir)) < 0.5)) continue;
      out.push([p, q]);
      break;
    }
  }
  return out;
}

const BUNTING = ["#e94447", "#ffe245", "#3b5da8", "#03c8aa", "#ff7430", "#fefcfb"].map((c) => new THREE.Color(c));

/** Strings of triangular flags hung between facades, sagging under their own weight. */
export function Bunting({ strings }: { strings: [THREE.Vector3, THREE.Vector3][] }) {
  const flags = useRef<THREE.InstancedMesh>(null);
  const flagGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-0.28, 0, 0, 0.28, 0, 0, 0, -0.62, 0], 3));
    g.computeVertexNormals();
    return g;
  }, []);
  const { points, cords } = useMemo(() => {
    const points: { p: THREE.Vector3; yaw: number }[] = [];
    const cords: THREE.Line[] = [];
    for (const [a, b] of strings) {
      const len = a.distanceTo(b);
      const n = Math.floor(len / 0.9);
      const sag = Math.min(2.2, len * 0.06);
      const yaw = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2;
      const line: THREE.Vector3[] = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const p = new THREE.Vector3().lerpVectors(a, b, t);
        p.y -= sag * 4 * t * (1 - t);
        line.push(p);
        if (i > 0 && i < n) points.push({ p, yaw });
      }
      cords.push(new THREE.Line(new THREE.BufferGeometry().setFromPoints(line), CORD));
    }
    return { points, cords };
  }, [strings]);

  useLayoutEffect(() => {
    const m = flags.current;
    if (!m) return;
    points.forEach(({ p, yaw }, i) => {
      dummy.position.copy(p);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, BUNTING[i % BUNTING.length]);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [points]);

  if (!points.length) return null;
  return (
    <>
      <instancedMesh key={points.length} ref={flags} args={[flagGeo, undefined, points.length]} castShadow material={softToon("#ffffff", { side: THREE.DoubleSide })}>
      </instancedMesh>
      {cords.map((l, i) => (
        <primitive key={i} object={l} />
      ))}
    </>
  );
}

const CORD = new THREE.LineBasicMaterial({ color: "#2f2f2f" });
