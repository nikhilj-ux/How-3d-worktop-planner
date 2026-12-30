"use client";
import { Environment, Lightformer } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense, useMemo } from "react";
import { NeutralToneMapping, PCFShadowMap } from "three";
import { isMixed, plain, stuffOf, withFeature, type TopId } from "@/lib/design";
import { layout as makeLayout, type Layout } from "@/lib/layout";
import { cutsOf, planOf } from "@/lib/pricing";
import { issues } from "@/lib/rules";
import { wallsOf } from "@/lib/strips";
import { useStore, workOn, workTop } from "@/store";
import { Rig } from "./Camera";
import { IslandHandle, PlacingHandles } from "./Drag";
import { Fittings } from "./Fittings";
import { M } from "./geometry";
import { LabelLayer, LabelTracker } from "./Labels";
import { FeaturePins, NamePins, PlacingMarks, SizeMarks } from "./Marks";
import { AllUnits, Room } from "./Room";
import { Outlines, PlanShadows } from "./Standout";
import { Strips, useClay, useSurface, Worktops, type Finish } from "./Worktops";

export function Lights({ layout, plan }: { layout: Layout; plan: boolean }) {
  const cx = ((layout.room.x0 + layout.room.x1) / 2) * M;
  const cz = (layout.room.z1 / 2) * M;
  const side = layout.room.right && !layout.room.left ? -1 : 1;
  const target = useMemo(() => [cx, 0.8, cz] as const, [cx, cz]);
  return (
    <>
      <Environment resolution={128} frames={1} environmentIntensity={0.72}>
        <color attach="background" args={["#d9dbd8"]} />
        <Lightformer intensity={2.2} position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[8, 8, 1]} />
        <Lightformer intensity={1.6} position={[5, 2, 4]} target={[0, 0, 0]} scale={[4, 3, 1]} />
        <Lightformer intensity={0.7} position={[-5, 2, 3]} target={[0, 0, 0]} scale={[4, 3, 1]} />
      </Environment>
      <directionalLight
        position={[target[0] + 2.6 * side, 5.4, target[2] + 1.6]}
        intensity={1.7}
        color="#fff8ee"
        castShadow={!plan}
        shadow-mapSize={[2048, 2048]}
        shadow-radius={6}
        shadow-bias={-0.0003}
        shadow-normalBias={0.012}
      >
        <orthographicCamera attach="shadow-camera" args={[-4.5, 4.5, 4.5, -4.5, 0.1, 14]} />
        <object3D attach="target" position={[...target]} />
      </directionalLight>
    </>
  );
}

/** Millimetres between two joined boards, for show only. */
const GAP_CHOOSING = 60;
const GAP = 8;

function Kitchen() {
  const design = useStore(workOn);
  const step = useStore((s) => s.step);
  const view = useStore((s) => s.view);
  const panel = useStore((s) => s.panel);
  const layout = useMemo(() => makeLayout(design), [design]);
  const found = useMemo(() => issues(design).filter((i) => i.offcut === undefined), [design]);
  const main = useSurface(design.product);
  // The worktop that stands apart can be made of something else.
  const second = useSurface(isMixed(design) ? design.other!.product : null);
  const clay = useClay();
  const surfaceOf = (id: TopId) => (stuffOf(design, id) === design.other ? (second ?? main) : main);
  // Until the next picture arrives, the last worktop stays on show, cut edges and all.
  const finish: Finish = (id) => {
    const s = surfaceOf(id);
    return { product: s?.product ?? stuffOf(design, id).product, material: step === "layout" || !s ? clay : s.material };
  };
  const single = design.shape === "single";
  // While one worktop is cut down, the floor carries on under the rest of its board.
  const floor = useMemo(() => {
    const board = single && panel === "cut" ? cutsOf(planOf(design, layout.tops[0]), layout.tops[0])[0]?.board : null;
    return board ? { ...layout, room: { ...layout.room, x1: Math.max(layout.room.x1, board.length + 450), z1: Math.max(layout.room.z1, board.width) } } : layout;
  }, [layout, design, single, panel]);
  const placing = step === "features" && !!panel && panel !== "upstands";
  const top = useStore(workTop);
  const shown = useMemo(() => {
    if (step === "layout") return { ...design, features: plain() };
    // Two boards that make one worktop are drawn apart: well apart while choosing them, and just enough to see after.
    const apart = { ...design, gap: step === "measure" ? GAP_CHOOSING : GAP };
    const edge = design.features[top].edge;
    // A profile shows on the front as soon as it is picked, before any side is.
    if (panel === "edge" && edge?.profile && !edge.sides.length) return withFeature(apart, top, "edge", { ...edge, sides: ["face"] });
    return apart;
  }, [design, step, panel, top]);
  return (
    <>
      <LabelTracker />
      <Rig design={design} layout={layout} />
      <Lights layout={layout} plan={view === "plan"} />
      <Room layout={floor} plan={view === "plan"} tall={Math.max(0, ...wallsOf(design).map((w) => w.height))} />
      {!single && <AllUnits layout={layout} design={shown} />}
      <Worktops design={shown} layout={layout} finish={finish} />
      <Outlines design={shown} layout={layout} isDark={(id) => step !== "layout" && !!surfaceOf(id)?.dark} view={view} />
      {view === "plan" && <PlanShadows design={shown} layout={layout} />}
      {step !== "layout" && !design.offcut && <Strips design={design} layout={layout} finish={finish} isDark={(id) => !!surfaceOf(id)?.dark} />}
      {step !== "layout" && <Fittings design={design} layout={layout} />}
      {!single && (step === "layout" || step === "measure" || (step === "material" && isMixed(design)) || (step === "review" && view !== "close")) && <NamePins design={design} layout={layout} />}
      {step === "measure" && view !== "close" && <SizeMarks design={design} layout={layout} found={found} />}
      {step === "features" && !placing && view !== "close" && <FeaturePins design={design} layout={layout} found={found} />}
      {(step === "layout" || step === "measure") && <IslandHandle design={design} layout={layout} />}
      {placing && (
        <>
          <PlacingMarks design={design} layout={layout} found={found} />
          <PlacingHandles design={design} layout={layout} found={found} />
        </>
      )}
    </>
  );
}

export default function Scene({ onLost }: { onLost: () => void }) {
  return (
    <>
      <Canvas
        shadows={{ type: PCFShadowMap }}
        frameloop="demand"
        dpr={[1, 2]}
        camera={{ fov: 26, near: 0.1, far: 60, position: [6, 5, 7] }}
        gl={{ antialias: true, toneMapping: NeutralToneMapping, toneMappingExposure: 1 }}
        onCreated={({ gl }) => gl.domElement.addEventListener("webglcontextlost", onLost)}
        aria-hidden
      >
        <color attach="background" args={["#e2e7e4"]} />
        <Suspense fallback={null}>
          <Kitchen />
        </Suspense>
      </Canvas>
      <LabelLayer />
    </>
  );
}
