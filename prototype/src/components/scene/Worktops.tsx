"use client";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import { MeshStandardMaterial, MirroredRepeatWrapping, SRGBColorSpace, TextureLoader, type Material } from "three";
import type { Design } from "@/lib/design";
import type { Layout, Top } from "@/lib/layout";
import { outline, type Piece as Shape } from "@/lib/outline";
import { M, solid, topMatrix, UNIT_TOP } from "./geometry";

const OFFSET: Record<string, [number, number]> = { A: [0, 0.38], B: [0.45, 0.1], C: [0.7, 0.25], I: [0.22, 0.03] };

/** Oak, or null until the first picture arrives. The small one shows first, then the sharp one. */
export function useOak() {
  const small = useThree((s) => s.size.width < 700);
  const max = useThree((s) => s.gl.capabilities.maxTextureSize);
  const invalidate = useThree((s) => s.invalidate);
  const [material, setMaterial] = useState<MeshStandardMaterial | null>(null);
  const sharp = !small && max >= 8192;
  useEffect(() => {
    let live = true;
    const made: { dispose: () => void }[] = [];
    const loader = new TextureLoader();
    const show = async (url: string) => {
      const t = await loader.loadAsync(url);
      if (!live) return t.dispose();
      t.wrapS = t.wrapT = MirroredRepeatWrapping;
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 8;
      const m = new MeshStandardMaterial({ map: t, roughness: 0.52, metalness: 0 });
      made.push(t, m);
      setMaterial(m);
      invalidate();
    };
    const run = async () => {
      await show("/textures/oak-4k.jpg");
      if (sharp && live) await show("/textures/oak-8k.jpg");
    };
    run().catch(() => console.warn("The oak picture did not load, so worktops show in plain colour."));
    return () => {
      live = false;
      made.forEach((x) => x.dispose());
    };
  }, [sharp, invalidate]);
  return material;
}

export const useClay = () => useMemo(() => new MeshStandardMaterial({ color: "#a9d3c5", roughness: 0.62 }), []);

type Edge = Parameters<typeof solid>[2];

function Piece({ shape, edge, thickness, top, index, material }: { shape: Shape; edge: Edge; thickness: number; top: Top; index: number; material: Material }) {
  const key = JSON.stringify([shape, thickness, edge]);
  const geometry = useMemo(() => {
    const [a, b] = OFFSET[top.id];
    const [s, t, e] = JSON.parse(key) as [Shape, number, Edge];
    return solid(s, t, e, [a + index * 0.37, b + index * 0.4]);
  }, [key, top.id, index]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={material} castShadow receiveShadow />;
}

export function Worktops({ design, layout, material }: { design: Design; layout: Layout; material: Material }) {
  return layout.tops.map((t) => {
    const e = design.features[t.id].edge;
    return (
      <group key={t.id} matrixAutoUpdate={false} matrix={topMatrix(t)}>
        {outline(design, t).map((s, i) => (
          <Piece key={i} index={i} shape={s} edge={e?.profile ? { profile: e.profile, sides: e.sides } : null} thickness={design.thickness} top={t} material={material} />
        ))}
      </group>
    );
  });
}

/** 80mm high, 20mm thick, along every wall a worktop touches. */
export function Upstands({ design, layout, material }: { design: Design; layout: Layout; material: Material }) {
  const y = UNIT_TOP + design.thickness * M;
  return layout.tops
    .filter((t) => t.id !== "I")
    .map((t) => {
      const more = design.sizes.A.depth - 20;
      const from = t.leftEnd === "stops" ? -more : 0;
      const to = t.length + (t.rightEnd === "stops" ? more : 0);
      const shape: Shape = { outer: { pts: [[from, 0], [to, 0], [to, 20], [from, 20]], sides: [null, null, null, null] }, holes: [] };
      return (
        <group key={t.id} matrixAutoUpdate={false} matrix={topMatrix(t, y)}>
          <group position={[0, t.depth * M - 0.02, 0]}>
            <Piece index={1} shape={shape} edge={null} thickness={80} top={t} material={material} />
          </group>
        </group>
      );
    });
}
