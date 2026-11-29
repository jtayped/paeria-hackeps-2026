import { Html } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { CITIZENS } from "@/game/citizens";
import type { TerrainGeom, Vec2 } from "@/game/geometry-types";
import { terrainAt } from "@/game/terrain";
import { useGame } from "@/game/store";
import type { CitizenId, Mood } from "@/game/types";
import { figureDims } from "./citizen/dims";
import { Figure } from "./citizen/Figure";
import { cloth } from "./citizen/paint";
import { FIGURE_SCALE, makeRingMaterial } from "./citizen-look";
import { angleTo, pose, targetYaw, type PoseInput } from "./citizen-pose";
import { chatTalker, speakerAt, speakingOrder } from "./citizen-talk";
import { Laptop, Props, ShoppingBag, Skateboard } from "./citizen-props";
import { env, reducedMotion } from "./env";
import { terrainNormal } from "./geometry";
import { CITIZEN_INK, softToon } from "./materials";
import { Wheelchair } from "./Wheelchair";

/** Who holds the floor in the group right now, and where they stand. */
interface Floor {
  id: CitizenId | null;
  at: Vec2 | null;
}

export function Citizens({ spots, terrain }: { spots: Vec2[]; terrain: TerrainGeom | undefined }) {
  const involved = useGame((s) => s.situation().involved);
  const reactions = useGame((s) => (s.phase === "reacting" ? s.lastResult?.reactions : undefined));
  const order = useMemo(() => (reactions ? speakingOrder(reactions, involved) : null), [reactions, involved]);
  const center = useMemo<Vec2>(() => [spots.reduce((s, p) => s + p[0], 0) / spots.length, spots.reduce((s, p) => s + p[1], 0) / spots.length], [spots]);
  const floor = useRef<Floor>({ id: null, at: null });
  const spokeFrom = useRef<number | null>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (order && spokeFrom.current === null) spokeFrom.current = t;
    if (!order) spokeFrom.current = null;
    const id = order ? speakerAt(order, t - spokeFrom.current!) : involved[chatTalker(t, involved.length)];
    const at = id ? spots[involved.indexOf(id)] : null;
    floor.current = { id, at };
    env.speaker = order ? at : null;
  });
  useEffect(
    () => () => {
      env.speaker = null;
    },
    [],
  );

  return (
    <>
      {involved.map((id, i) => (
        <Citizen key={id} id={id} spot={spots[i]} center={center} index={i} floor={floor} terrain={terrain} />
      ))}
    </>
  );
}

function Citizen({ id, spot, center, index, floor, terrain }: { id: CitizenId; spot: Vec2; center: Vec2; index: number; floor: RefObject<Floor>; terrain: TerrainGeom | undefined }) {
  const card = CITIZENS[id];
  const look = card.look;
  const seated = id === "jordi";
  const d = useMemo(() => figureDims(look.body, seated), [look, seated]);
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const board = useRef<THREE.Group>(null);
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const phase = useGame((s) => s.phase);
  const reaction = useGame((s) => (s.phase === "reacting" ? s.lastResult?.reactions.find((r) => r.citizen === id) : undefined));
  const satisfaction = useGame((s) => s.city.satisfaction[id]);
  const mood: Mood | null = reaction?.mood ?? null;

  const [ring] = useState(() => makeRingMaterial(satisfaction / 100, card.color));
  // the ring lies on the slope; the figure stays upright
  const ringTilt = useMemo(() => {
    const [nx, ny, nz] = terrainNormal(terrain, spot[0], spot[1]);
    const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, ny, nz)).multiply(flat);
  }, [terrain, spot]);

  const shown = useRef(satisfaction);
  const seed = index * 1.7 + id.length;
  const yaw = useRef(0);
  const lean = useRef(0);
  const lift = useRef(0);
  const open = hover || pinned;

  useFrame((state, dt) => {
    if (!root.current || !body.current || !head.current || !armL.current || !armR.current) return;
    const t = state.clock.elapsedTime + seed;
    const cam = state.camera.position;
    const toCam = Math.atan2(cam.x - spot[0], cam.z - spot[1]);
    const toCenter = Math.atan2(center[0] - spot[0], center[1] - spot[1]);
    const k = 1 - Math.exp(-dt * 5);

    const { id: talker, at } = floor.current;
    const toTalker = at && talker !== id ? Math.atan2(at[0] - spot[0], at[1] - spot[1]) : null;
    const input: PoseInput = { mood, phase, t, seated, open, motion: reducedMotion ? 0 : 1, toCam, toCenter, talking: talker === id, toTalker };
    yaw.current += angleTo(yaw.current, targetYaw(input)) * k;
    root.current.rotation.y = yaw.current;

    const m = input.motion;
    const { hop, lean: targetLean, sway, roll, headYaw, nod, aL, aR } = pose(input);
    const breathe = Math.sin(t * 2.1) * 0.012 * m;

    lean.current += (targetLean - lean.current) * k;
    lift.current += ((open ? 0.35 : 0) - lift.current) * k;
    body.current.position.set(sway, hop + lift.current + breathe * 2, 0);
    body.current.rotation.set(lean.current, 0, roll);
    body.current.scale.set(1, 1 + breathe, 1);
    head.current.rotation.y += (headYaw - head.current.rotation.y) * k;
    head.current.rotation.x += (nod - head.current.rotation.x) * k * 2;
    armL.current.rotation.x += (aL[0] - armL.current.rotation.x) * k * 1.5;
    armL.current.rotation.z += (aL[1] - armL.current.rotation.z) * k * 1.5;
    armR.current.rotation.x += (aR[0] - armR.current.rotation.x) * k * 1.5;
    armR.current.rotation.z += (aR[1] - armR.current.rotation.z) * k * 1.5;
    if (board.current) {
      board.current.position.x = Math.sin(t * 0.7) * 0.35 * m;
      body.current.position.x += board.current.position.x;
    }

    shown.current += (satisfaction - shown.current) * (1 - Math.exp(-dt * 2.5));
    ring.uniforms.uValue.value = shown.current / 100;
    ring.uniforms.uHover.value = open ? 1 : 0;
  });

  useEffect(
    () => () => {
      document.body.style.cursor = "";
    },
    [],
  );

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHover(true);
    document.body.style.cursor = "pointer";
  };
  const out = () => {
    setHover(false);
    document.body.style.cursor = "";
  };
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    setPinned((p) => !p);
    env.focus?.(spot);
  };

  const base = seated ? 0 : id === "pol" ? 0.13 : 0;

  return (
    <group position={[spot[0], terrainAt(terrain, spot[0], spot[1]), spot[1]]}>
      <mesh quaternion={ringTilt} position-y={0.12} material={ring} receiveShadow>
        <ringGeometry args={[FIGURE_SCALE * 0.62, FIGURE_SCALE * 0.78, 72]} />
      </mesh>
      <group ref={root} onPointerOver={over} onPointerOut={out} onClick={click} onPointerMissed={() => setPinned(false)} scale={FIGURE_SCALE * d.scale}>
        {/* invisible, generous hit target so small figures stay easy to hover */}
        <mesh position-y={1} visible={false}>
          <cylinderGeometry args={[0.6, 0.6, 2.2, 8]} />
        </mesh>
        {id === "pol" && (
          <group ref={board}>
            <Skateboard />
          </group>
        )}
        <group ref={body} position-y={base}>
          {seated && <Wheelchair legs={cloth(look.bottom.color)} feet={cloth(look.shoes.color)} accent={softToon(card.color, CITIZEN_INK)} />}
          <Figure look={look} d={d} seated={seated} head={head} armL={armL} armR={armR} hand={id === "montse" ? <ShoppingBag /> : id === "joel" && <Laptop />}>
            <Props id={id} d={d} />
          </Figure>
          {open && (
            <Html position={[0, d.head + 0.55, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
              <div className="bg-card text-card-foreground w-60 -translate-y-1/2 rounded-xl border px-3 py-2 text-sm shadow-sm">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-heading font-semibold">{card.name}</span>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {card.age} anys · satisfacció {Math.round(satisfaction)}
                  </span>
                </div>
                <p className="text-muted-foreground mt-0.5 leading-snug">{card.line}</p>
                {reaction && <p className="mt-1.5 leading-snug">«{reaction.quote}»</p>}
              </div>
            </Html>
          )}
        </group>
      </group>
    </group>
  );
}
