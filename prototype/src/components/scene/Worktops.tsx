"use client";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import { MeshStandardMaterial, MirroredRepeatWrapping, SRGBColorSpace, TextureLoader, type Material } from "three";
import type { Design } from "@/lib/design";
import type { Layout, Top } from "@/lib/layout";
import { planTop } from "@/lib/pricing";
import { tapPoint } from "@/lib/rules";
import { M, slab, topMatrix, UNIT_TOP, type SlabSpec } from "./geometry";

const BEVEL = { square: 0.0012, pencil: 0.003, round: 0.006 };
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

/** One worktop, in one or two pieces, with everything cut out of it. */
function specs(d: Design, t: Top): SlabSpec[] {
  const plan = planTop(t.length, t.depth, d.thickness);
  const ends = plan.ok && plan.pieces.length > 1 ? [0, plan.pieces[0].length, t.length] : [0, t.length];
  const round = d.rounded.tops.includes(t.id) ? Math.min(d.rounded.radius, t.depth / 2 - 5, t.length / 2 - 5) * M : 0;
  const isle = t.id === "I";
  const rects: SlabSpec["rects"] = [];
  const circles: SlabSpec["circles"] = [];
  let notch: SlabSpec["notch"] = null;
  const inside = (l: number, f: number, w: number, dd: number) => l > 2 && f > 2 && l + w < t.length - 2 && f + dd < t.depth - 2;

  if (d.sink?.top === t.id) {
    const s = d.sink;
    const r = Math.max(1, Math.min(s.radius, s.w / 2 - 1, s.d / 2 - 1)) * M;
    if (s.fit === "belfast") {
      if (s.left > 2 && s.left + s.w < t.length - 2 && s.front + s.d < t.depth - 2)
        notch = { x: s.left * M, w: s.w * M, d: (s.front + s.d) * M, r };
    } else if (inside(s.left, s.front, s.w, s.d)) rects.push({ x: s.left * M, y: s.front * M, w: s.w * M, d: s.d * M, r });
    const p = tapPoint(t, s);
    if (s.tap && t.depth - s.front - s.d > 45) circles.push({ x: p.u * M, y: p.v * M, r: 0.0175 });
  }
  // The hob sits on top and hides its cut-out, so the hole is not modelled.
  for (const h of d.holes)
    if (h.top === t.id && inside(h.left - h.dia / 2, t.depth - h.back - h.dia / 2, h.dia, h.dia))
      circles.push({ x: h.left * M, y: (t.depth - h.back) * M, r: (h.dia / 2) * M });

  return ends.slice(1).map((to, i) => {
    const from = ends[i];
    const first = i === 0;
    const last = i === ends.length - 2;
    const mine = (x: number) => x * 1000 >= from && x * 1000 <= to;
    return {
      from: from * M,
      to: to * M,
      depth: t.depth * M,
      thickness: d.thickness * M,
      bevel: BEVEL[d.edge],
      radii: [
        first && (isle || t.leftEnd === "open") ? round : 0,
        last && (isle || t.rightEnd === "open") ? round : 0,
        last && isle ? round : 0,
        first && isle ? round : 0,
      ],
      rects: rects.filter((r) => mine(r.x + r.w / 2)),
      circles: circles.filter((c) => mine(c.x)),
      notch: notch && mine(notch.x + notch.w / 2) ? notch : null,
    };
  });
}

function Piece({ spec, top, index, material }: { spec: SlabSpec; top: Top; index: number; material: Material }) {
  const key = JSON.stringify(spec);
  const geometry = useMemo(() => {
    const [a, b] = OFFSET[top.id];
    return slab(JSON.parse(key) as SlabSpec, [a + index * 0.37, b + index * 0.4]);
  }, [key, top.id, index]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} material={material} castShadow receiveShadow />;
}

export function Worktops({ design, layout, material }: { design: Design; layout: Layout; material: Material }) {
  return layout.tops.map((t) => (
    <group key={t.id} matrixAutoUpdate={false} matrix={topMatrix(t)}>
      {specs(design, t).map((s, i) => (
        <Piece key={i} index={i} spec={s} top={t} material={material} />
      ))}
    </group>
  ));
}

/** 80 mm high, 20 mm thick, along every wall a worktop touches. */
export function Upstands({ design, layout, material }: { design: Design; layout: Layout; material: Material }) {
  const y = UNIT_TOP + design.thickness * M;
  return layout.tops
    .filter((t) => t.id !== "I")
    .map((t) => {
      const spec: SlabSpec = {
        from: 0,
        to: t.length * M + (t.leftEnd === "stops" || t.rightEnd === "stops" ? (design.sizes.A.depth - 20) * M : 0),
        depth: 0.02,
        thickness: 0.08,
        bevel: 0.001,
        radii: [0, 0, 0, 0],
        rects: [],
        circles: [],
        notch: null,
      };
      if (t.leftEnd === "stops") {
        spec.from = -(design.sizes.A.depth - 20) * M;
        spec.to = t.length * M;
      }
      return (
        <group key={t.id} matrixAutoUpdate={false} matrix={topMatrix(t, y)}>
          <group position={[0, t.depth * M - 0.02, 0]}>
            <Piece index={1} spec={spec} top={t} material={material} />
          </group>
        </group>
      );
    });
}
