import { PerformanceMonitor } from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame } from "@react-three/fiber";
import { lazy, type ReactNode, Suspense, use, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useDev } from "@/game/dev-view";
import { PLACES } from "@/game/places";
import { useSceneStatus } from "@/game/scene-status";
import { SEASON } from "@/game/situations";
import { useGame } from "@/game/store";
import { makeBuildingMaterial } from "./building-material";
import { Bunting } from "./Bunting";
import { CameraRig } from "./CameraRig";
import { Citizens } from "./Citizens";
import { Clouds } from "./Clouds";
import { Effects } from "./Effects";
import { Layer } from "./dev/Layer";
import { env } from "./env";
import { loadScene } from "./geometry";
import { makeGroundMaterial } from "./ground";
import { PlaceLamps } from "./Lamps";
import { Landmarks } from "./landmarks/Landmarks";
import { LotBuilds } from "./landmarks/LotBuilds";
import { DAY_SKY, DAY_SKY_LOW, Lighting } from "./Lighting";
import { sceneUniforms, setOutline, softToon } from "./materials";
import { PALETTE } from "./palette";
import { Pigeons } from "./Pigeons";
import { layoutPlace } from "./place-layout";
import { quality, TOP_QUALITY } from "./quality";
import { SceneBoundary } from "./SceneBoundary";
import { placeTerrace, Terrace } from "./Terrace";
import { Trees } from "./Trees";
import { Walkers } from "./Walkers";

const DevTools = lazy(() => import("./dev/DevTools"));

function usePlaceId() {
  const shown = useDev((s) => s.place);
  const playing = useGame((s) => (s.phase === "menu" ? SEASON[0].placeId : s.situation().placeId));
  return shown ?? playing;
}

export function CityScene() {
  useEffect(() => {
    for (const id of Object.keys(PLACES)) loadScene(id).catch(() => {});
  }, []);
  const [step, setStep] = useState(TOP_QUALITY);
  const q = quality(step, window.devicePixelRatio);
  return (
    // the sky colour shows while the canvas is hidden, so the island fades in over the same sky
    <div className="fixed inset-0 -z-10" style={{ background: DAY_SKY_LOW }} aria-hidden>
      <SceneBoundary>
        <FadeIn>
          <Canvas
            shadows="percentage"
            flat
            dpr={q.dpr}
            // opaque, so the ink pass's alpha marker on citizens never reaches the page
            gl={{ antialias: false, alpha: false, powerPreference: "high-performance" }}
            camera={{ fov: 20, near: 5, far: 4000, position: [300, 500, 600] }}
            onCreated={({ scene }) => {
              scene.background = DAY_SKY.clone();
              scene.fog = new THREE.Fog(DAY_SKY.clone(), 400, 1200);
            }}
          >
            <PerformanceMonitor onDecline={() => setStep((s) => Math.max(0, s - 1))} onIncline={() => setStep((s) => Math.min(TOP_QUALITY, s + 1))} flipflops={3} onFallback={() => setStep(0)} />
            <Suspense fallback={null}>
              <Place />
            </Suspense>
            <Lighting />
            <Effects ao={q.ao} msaa={q.msaa} />
          </Canvas>
        </FadeIn>
      </SceneBoundary>
    </div>
  );
}

function Place() {
  const placeId = useDeferredValue(usePlaceId());
  const geom = use(loadScene(placeId));
  const d = layoutPlace(placeId, geom);
  const activitat = useGame((s) => s.city.indicators[placeId]?.activitat ?? 50);
  const buildingMat = useMemo(makeBuildingMaterial, []);
  const groundMat = useMemo(makeGroundMaterial, []);
  const karim = useGame((s) => s.situation().involved.indexOf("karim"));
  const terrace = useMemo(() => placeTerrace(d.spots, karim, d.foot), [d, karim]);
  const terrain = d.geom.terrain;
  const trees = useMemo(() => (terrace ? d.trees.filter((t) => Math.hypot(t.p[0] - terrace.at[0], t.p[1] - terrace.at[1]) > 5) : d.trees), [d, terrace]);
  const dev = useDev((s) => s.enabled);
  const R = geom.radiusM;
  sceneUniforms.uRadius.value = R;
  setOutline(d.reach);

  const down = (e: ThreeEvent<PointerEvent>) => env.scatter?.([e.point.x, e.point.z]);

  return (
    <>
      <ReadyAfterFrames />
      <Layer id="ground">
        <mesh geometry={d.island} receiveShadow onPointerDown={down}>
          <primitive attach="material-0" object={softToon("#ffffff", { vertexColors: true })} />
          <primitive attach="material-1" object={softToon(PALETTE.plinth)} />
        </mesh>
        <mesh geometry={d.ground} material={groundMat} receiveShadow onPointerDown={down} />
      </Layer>
      <Layer id="buildings">
        <mesh geometry={d.buildings} material={buildingMat} castShadow receiveShadow onPointerDown={down} />
      </Layer>
      <Landmarks marks={d.landmarks} />
      <LotBuilds placeId={placeId} marks={d.landmarks} />
      <Layer id="trees">
        <Trees trees={trees} terrain={terrain} />
      </Layer>
      <Layer id="props" name="terrace">
        {terrace && <Terrace at={terrace.at} yaw={terrace.yaw} terrain={terrain} />}
      </Layer>
      <Layer id="props" name="bunting">
        <Bunting strings={d.bunting} />
      </Layer>
      <Layer id="props" name="clouds">
        <Clouds radius={R} />
      </Layer>
      <Layer id="lamps">
        <PlaceLamps placeId={placeId} lamps={d.lamps} spots={d.spots} azimuth={d.azimuth} terrain={terrain} />
      </Layer>
      <Layer id="walkers">
        <Walkers ways={d.ways} activitat={activitat} avoid={d.spots} terrain={terrain} />
      </Layer>
      <Layer id="pigeons">
        <Pigeons flocks={d.flocks} terrain={terrain} />
      </Layer>
      <Layer id="citizens">
        <Citizens spots={d.spots} terrain={terrain} />
      </Layer>
      {dev ? (
        <Suspense fallback={null}>
          <DevTools placeId={placeId} layout={d} />
        </Suspense>
      ) : (
        <CameraRig placeId={placeId} spots={d.spots} radius={R} azimuth={d.azimuth} orbit={d.orbit} view={d.view} frame={d.overview} terrain={terrain} />
      )}
    </>
  );
}

/** Hides the scene until it is ready, then fades it in. Only this re-renders when it turns ready, not the canvas inside. */
function FadeIn({ children }: { children: ReactNode }) {
  const ready = useSceneStatus((s) => s.status === "ready");
  return <div className={`absolute inset-0 ${ready ? "opacity-100 transition-opacity duration-700 motion-reduce:transition-none" : "opacity-0"}`}>{children}</div>;
}

/** Marks the scene ready once the place has drawn two frames, past the first one that compiles its shaders. */
function ReadyAfterFrames() {
  const frames = useRef(0);
  useFrame(() => {
    if (++frames.current === 3 && useSceneStatus.getState().status === "loading") useSceneStatus.setState({ status: "ready" });
  });
  return null;
}
