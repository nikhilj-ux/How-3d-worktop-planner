"use client";
// One corner of a worktop in the same light as the kitchen, to hold beside the shop's photo.
import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { NeutralToneMapping, PCFShadowMap } from "three";
import { productOf, usualThickness } from "@/lib/catalogue";
import { newDesign, withProduct } from "@/lib/design";
import { layout as makeLayout } from "@/lib/layout";
import { Lights } from "./Scene";
import { M, UNIT_TOP } from "./geometry";
import { useSurface, Worktops } from "./Worktops";

export type SampleView = "corner" | "end" | "top" | "slab";
/** How much of the worktop to show across the picture, in metres. */
const ACROSS: Record<SampleView, number> = { corner: 0.34, end: 0.36, top: 0.6, slab: 2.6 };

function Aim({ view, thin }: { view: SampleView; thin: boolean }) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    // The island's front right corner is at 3, 0.9 here.
    const w = ACROSS[view] * (thin && (view === "corner" || view === "end") ? 0.68 : 1);
    const y = UNIT_TOP + (thin ? 0.012 : 0.03);
    const far = w / (2 * Math.tan((13 * Math.PI) / 180));
    if (view === "corner") {
      camera.position.set((thin ? 2.92 : 2.88) - far * 0.42, y + far * 0.55, 0.86 + far * 0.72);
      camera.lookAt(thin ? 2.92 : 2.88, y - 0.012, thin ? 0.835 : 0.8);
    } else if (view === "end") {
      camera.position.set(2.93 + far * 0.62, y + far * 0.42, 0.83 + far * 0.62);
      camera.lookAt(2.93, y - 0.015, 0.83);
    } else if (view === "top") {
      camera.position.set(2, y + far, 0.4501);
      camera.lookAt(2, y, 0.45);
    } else {
      camera.position.set(1.4 + far * 0.35, y + far * 0.55, 0.45 + far * 0.75);
      camera.lookAt(1.5, y, 0.45);
    }
    camera.updateMatrixWorld();
    invalidate();
  }, [camera, invalidate, view, thin]);
  return null;
}

function Board({ product, view }: { product: string; view: SampleView }) {
  const surface = useSurface(product);
  const design = useMemo(() => {
    const d = withProduct(newDesign(), product);
    return { ...d, thickness: usualThickness(productOf(product)), sizes: { ...d.sizes, I: { length: 3000, depth: 900 } } };
  }, [product]);
  const layout = useMemo(() => {
    const l = makeLayout(design);
    const i = l.tops.find((t) => t.id === "I")!;
    return { ...l, room: { ...l.room, x0: 0, x1: 3000, z1: 900 }, tops: [{ ...i, u: { x: 1, z: 0 }, v: { x: 0, z: -1 }, origin: { x: 0, z: 900 } }] };
  }, [design]);
  useEffect(() => {
    if (surface?.full) document.body.dataset.shown = surface.product;
  }, [surface]);
  return (
    <>
      <Aim view={view} thin={design.thickness < 25} />
      <Lights layout={layout} plan={false} />
      <mesh position={[1.5, UNIT_TOP - 0.06, 0.45]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial color="#e9eaeb" roughness={0.9} />
      </mesh>
      {surface && <Worktops design={design} layout={layout} product={surface.product} material={surface.material} />}
      <group scale={M} />
    </>
  );
}

export default function Sample({ product, view }: { product: string; view: SampleView }) {
  return (
    <Canvas shadows={{ type: PCFShadowMap }} frameloop="demand" dpr={[1, 2]} camera={{ fov: 26, near: 0.02, far: 60 }} gl={{ antialias: true, toneMapping: NeutralToneMapping, toneMappingExposure: 1, preserveDrawingBuffer: true }}>
      <color attach="background" args={["#e6e6e4"]} />
      <Board product={product} view={view} />
    </Canvas>
  );
}
