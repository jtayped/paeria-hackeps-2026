import type { CameraControlsImpl } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { CITIZENS } from "@/game/citizens";
import { useDev, type LayerId, type Picked, type Vec3 } from "@/game/dev-view";
import { terrainAt } from "@/game/terrain";
import type { CitizenId } from "@/game/types";
import type { PlaceLayout } from "../place-layout";
import { Highlight } from "./Highlight";
import { buildingAt, groundAt, nearest, osmTreeAt } from "./pick";

const round = (n: number) => Math.round(n * 100) / 100;
const vec = (v: THREE.Vector3): Vec3 => [round(v.x), round(v.y), round(v.z)];
const m4 = new THREE.Matrix4();
const v3 = new THREE.Vector3();

/** The dev layer a hit belongs to, skipping hidden objects and see-through overlays like light pools and rings. */
function layerOf(hit: THREE.Intersection): { id: LayerId; name?: string } | null {
  const mat = (hit.object as THREE.Mesh).material;
  if (mat && !Array.isArray(mat) && !mat.depthWrite) return null;
  for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
    // the hit object itself may be an invisible hit target (citizens have one)
    if (o !== hit.object && !o.visible) return null;
    const u = o.userData as { layer?: LayerId; name?: string };
    if (u.layer) return { id: u.layer, name: u.name };
  }
  return null;
}

function toPicked(hit: THREE.Intersection, layer: { id: LayerId; name?: string }, d: PlaceLayout, involved: CitizenId[], view: Picked["view"]): Picked {
  const p = hit.point;
  const base = { point: vec(p), view };
  const instancePoint = (): Vec3 => {
    (hit.object as THREE.InstancedMesh).getMatrixAt(hit.instanceId ?? 0, m4);
    v3.setFromMatrixPosition(m4);
    return [round(v3.x), round(terrainAt(d.geom.terrain, v3.x, v3.z)), round(v3.z)];
  };
  switch (layer.id) {
    case "buildings": {
      const n = hit.face?.normal;
      const b = buildingAt(d.foot, p.x, p.z, n?.x ?? 0, n?.z ?? 0);
      return { kind: "building", id: b?.id, floors: b?.floors, heightM: b?.heightM, ...base };
    }
    case "landmarks":
      return { kind: "landmark", name: layer.name, ...base };
    case "ground": {
      const g = groundAt(d.geom, p.x, p.z);
      if (!g) return { kind: "ground", ...base };
      return { kind: "widthM" in g ? "street" : "area", id: g.id, name: g.name, osmKind: g.kind, ...base };
    }
    case "trees": {
      const point = instancePoint();
      return { kind: "tree", id: osmTreeAt(d.geom, point[0], point[2]), point, view };
    }
    case "lamps":
      return { kind: "lamp", point: instancePoint(), view };
    case "citizens": {
      const i = nearest(d.spots.slice(0, involved.length), p.x, p.z);
      const [x, z] = d.spots[i];
      return { kind: "citizen", id: involved[i], name: CITIZENS[involved[i]].name, point: [round(x), round(terrainAt(d.geom.terrain, x, z)), round(z)], view };
    }
    case "walkers":
      return { kind: "walker", ...base };
    case "pigeons":
      return { kind: "pigeon", ...base };
    case "props":
      return { kind: "prop", id: layer.name, ...base };
  }
}

/** Hover highlight and click-to-select for everything in the place. A click that drags the camera does not select. */
export function Picker({ layout, involved }: { layout: PlaceLayout; involved: CitizenId[] }) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const scene = useThree((s) => s.scene);
  const controls = useThree((s) => s.controls) as CameraControlsImpl | null;
  const selected = useDev((s) => s.selected);
  const [hover, setHover] = useState<Picked | null>(null);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const moved = useRef<[number, number] | null>(null);

  const pickAt = useRef<(x: number, y: number) => Picked | null>(() => null);
  pickAt.current = (x, y) => {
    const r = gl.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
    for (const hit of ray.intersectObject(scene, true)) {
      const layer = layerOf(hit);
      if (!layer) continue;
      const view = { cam: vec(camera.position), target: controls ? vec(controls.getTarget(new THREE.Vector3())) : ([0, 0, 0] as Vec3) };
      return toPicked(hit, layer, layout, involved, view);
    }
    return null;
  };

  useEffect(() => {
    const el = gl.domElement;
    let down: [number, number] | null = null;
    const onMove = (e: PointerEvent) => {
      moved.current = [e.clientX, e.clientY];
    };
    const onDown = (e: PointerEvent) => {
      down = e.button === 0 ? [e.clientX, e.clientY] : null;
    };
    const onUp = (e: PointerEvent) => {
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) useDev.getState().select(pickAt.current(e.clientX, e.clientY));
      down = null;
    };
    const onLeave = () => {
      moved.current = null;
      setHover(null);
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [gl]);

  useFrame(() => {
    if (!moved.current) return;
    const h = pickAt.current(...moved.current);
    moved.current = null;
    setHover((prev) => (prev?.kind === h?.kind && prev?.id === h?.id && prev?.point.join() === h?.point.join() ? prev : h));
  });

  return (
    <>
      {hover && <Highlight pick={hover} geom={layout.geom} strong={false} />}
      {selected && <Highlight pick={selected} geom={layout.geom} strong />}
    </>
  );
}
