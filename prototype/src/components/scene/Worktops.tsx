"use client";
import { Line } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import { MeshStandardMaterial, TextureLoader, type Material } from "three";
import { stuffOf, type Design, type Side, type TopId } from "@/lib/design";
import { BEVEL, EDGE } from "@/lib/features";
import type { Layout, Top } from "@/lib/layout";
import { lookOf, type Look } from "@/lib/looks";
import { outline, type Piece as Shape } from "@/lib/outline";
import { piecesOn, wallsOf, type Wall } from "@/lib/strips";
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

/** Millimetres between two pieces on one wall, so a join can be seen. */
const JOIN = 4;
/** The room is lit from above, which leaves anything upright looking greyer than the worktop it matches. This puts it back. */
const UPRIGHT = 1.55;

/** Upstands and splashbacks, standing on the worktop against the wall, at their real height and thickness. */
export function Strips({ design, layout, finish, isDark }: { design: Design; layout: Layout; finish: Finish; isDark: (id: TopId) => boolean }) {
  return wallsOf(design).map((w) => {
    if (!w.cover) return null;
    const t = layout.tops.find((x) => x.id === w.id)!;
    const { material, product } = finish(t.id);
    return <Strip key={t.id} design={design} t={t} wall={w} material={material} look={lookOf(product)} dark={isDark(t.id)} />;
  });
}

function Strip({ design, t, wall: w, material, look, dark }: { design: Design; t: Top; wall: Wall; material: Material; look: Look; dark: boolean }) {
  const lit = useMemo(() => {
    const m = material.clone();
    if (m instanceof MeshStandardMaterial) m.color.multiplyScalar(UPRIGHT);
    return m;
  }, [material]);
  useEffect(() => () => lit.dispose(), [lit]);
  const y = UNIT_TOP + stuffOf(design, t.id).thickness * M;
  // From its open end to the corner, or from the left when it has none.
  const corner = t.leftEnd === "stops";
  const pieces = piecesOn(design, w.id);
  const ends = pieces.map((_, i) => pieces.slice(0, i).reduce((a, p) => a + p, 0));
  return (
    <group matrixAutoUpdate={false} matrix={topMatrix(t, y)}>
      <group position={[0, (t.depth - w.thickness) * M, 0]}>
        {pieces.map((p, i) => {
          const a = ends[i] + (i ? JOIN / 2 : 0);
          const b = ends[i] + p - (i < pieces.length - 1 ? JOIN / 2 : 0);
          const [from, to] = corner ? [t.length - b, t.length - a] : [a, b];
          const shape: Shape = { outer: { pts: [[from, 0], [to, 0], [to, w.thickness], [from, w.thickness]], sides: ["face", "right", "back", "left"] }, holes: [] };
          const face = ([[from, 0], [to, 0], [to, w.height], [from, w.height], [from, 0]] as const).map(([u, h]) => [u * M, -0.0015, h * M] as [number, number, number]);
          return (
            <group key={i}>
              <Piece shape={shape} edges={{}} thickness={w.height} start={[START[t.id][0] + 1250 + i * 700, 560]} look={look} standing material={lit} />
              <Line points={face} color={dark ? "#eef2f0" : "#1b2925"} lineWidth={1.25} opacity={0.55} transparent depthWrite={false} />
            </group>
          );
        })}
      </group>
    </group>
  );
}
