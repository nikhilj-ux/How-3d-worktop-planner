"use client";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import { MeshStandardMaterial, TextureLoader, type Material } from "three";
import { productOf } from "@/lib/catalogue";
import { stuffOf, type Design, type Side, type TopId } from "@/lib/design";
import { BEVEL, EDGE } from "@/lib/features";
import type { Layout, Top } from "@/lib/layout";
import { lookOf, type Look } from "@/lib/looks";
import { outline, type Piece as Shape } from "@/lib/outline";
import { M, solid, topMatrix, UNIT_TOP, type Edges } from "./geometry";
import { isDark, plainPicture, surfaceMaterial } from "./surface";

/** Where each worktop starts on the picture: millimetres along, and front to back. */
const START: Record<string, [number, number]> = { A: [0, 1120], B: [1810, 640], C: [2790, 900], I: [880, 1080] };

/** The chosen worktop, or null until its first picture arrives. The small picture shows first, then the sharp one. */
export function useSurface(product: string | null) {
  const small = useThree((s) => s.size.width < 700);
  const max = useThree((s) => s.gl.capabilities.maxTextureSize);
  const smooth = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  const invalidate = useThree((s) => s.invalidate);
  const [shown, setShown] = useState<{ product: string; material: MeshStandardMaterial; /** The sharpest picture is in place. */ full: boolean; dark: boolean } | null>(null);
  const sharp = !small && max >= 8192;
  useEffect(() => {
    if (!product) return;
    let live = true;
    const made: { dispose: () => void }[] = [];
    const look = lookOf(product);
    const show = (map: Parameters<typeof surfaceMaterial>[1], full: boolean) => {
      if (!live) return map.dispose();
      const material = surfaceMaterial(look, map, Math.min(8, smooth));
      made.push(map, material);
      setShown({ product, material, full, dark: isDark(map) });
      invalidate();
    };
    const run = async () => {
      if (!look.picture) return show(plainPicture(look.color!), true);
      const loader = new TextureLoader();
      show(await loader.loadAsync(`/textures/${look.picture}-s.webp`), !sharp);
      if (sharp && live) show(await loader.loadAsync(`/textures/${look.picture}.webp`), true);
    };
    run().catch(() => console.warn("The worktop picture did not load, so worktops show in plain colour."));
    return () => {
      live = false;
      // After the next worktop has been drawn, so nothing flashes.
      setTimeout(() => made.forEach((x) => x.dispose()), 4000);
    };
  }, [product, sharp, smooth, invalidate]);
  return product ? shown : null;
}

/** What a worktop looks like: its product, for the cut edges, and its material. */
export type Finish = (id: TopId) => { product: string; material: Material };

export const useClay = () => useMemo(() => new MeshStandardMaterial({ color: "#a9d3c5", roughness: 0.62 }), []);

function Piece({ shape, edges, thickness, start, look, standing, material }: { shape: Shape; edges: Edges; thickness: number; start: [number, number]; look: Look; standing?: boolean; material: Material }) {
  const key = JSON.stringify([shape, thickness, edges, start, standing]);
  const geometry = useMemo(() => {
    const [s, t, e, at, up] = JSON.parse(key) as [Shape, number, Edges, [number, number], boolean | null];
    return solid(s, t, e, { look, at, standing: !!up });
  }, [key, look]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={material} castShadow receiveShadow />;
}

/** How each side of a worktop is finished. */
function edgesOf(design: Design, t: Top, look: Look): Edges {
  const f = design.features[t.id];
  const out: Edges = {};
  const e = f.edge;
  if (e?.profile) for (const s of e.sides) out[s] = { top: EDGE[e.profile].top, bottom: EDGE[e.profile].bottom };
  for (const s of f.bevel?.sides ?? []) out[s] = { top: { kind: "chamfer", size: BEVEL }, bottom: { kind: "chamfer", size: BEVEL } };
  if (look.front === "round") {
    // Rolled over at the front. An island is finished on both long sides.
    const sides: Side[] = t.free ? ["face", "back"] : ["face"];
    for (const s of sides) out[s] = { top: { kind: "round", size: 8 }, bottom: { kind: "round", size: 5 } };
  }
  return out;
}

export function Worktops({ design, layout, finish }: { design: Design; layout: Layout; finish: Finish }) {
  return layout.tops.map((t) => {
    const { product, material } = finish(t.id);
    const look = lookOf(product);
    const [x, y] = START[t.id];
    return (
      <group key={t.id} matrixAutoUpdate={false} matrix={topMatrix(t)}>
        {outline(design, t).map((s, i) => (
          <Piece key={i} shape={s} edges={edgesOf(design, t, look)} thickness={stuffOf(design, t.id).thickness} start={[x + i * 1480, y + i * 200]} look={look} material={material} />
        ))}
      </group>
    );
  });
}

/** A strip along every wall a worktop touches. */
export function Upstands({ design, layout, finish }: { design: Design; layout: Layout; finish: Finish }) {
  return layout.tops
    .filter((t) => !t.free)
    .map((t) => {
      const { product, thickness } = stuffOf(design, t.id);
      const up = productOf(product).upstand;
      if (!up) return null;
      const { material, product: shown } = finish(t.id);
      const look = lookOf(shown);
      const y = UNIT_TOP + thickness * M;
      const more = design.sizes.A.depth - up.thickness;
      const from = t.leftEnd === "stops" ? -more : 0;
      const to = t.length + (t.rightEnd === "stops" ? more : 0);
      const shape: Shape = { outer: { pts: [[from, 0], [to, 0], [to, up.thickness], [from, up.thickness]], sides: ["face", "right", "back", "left"] }, holes: [] };
      return (
        <group key={t.id} matrixAutoUpdate={false} matrix={topMatrix(t, y)}>
          <group position={[0, (t.depth - up.thickness) * M, 0]}>
            <Piece shape={shape} edges={{}} thickness={up.height} start={[START[t.id][0] + 1250, 560]} look={look} standing material={material} />
          </group>
        </group>
      );
    });
}
