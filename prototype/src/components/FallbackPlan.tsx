"use client";
import { mm } from "@/lib/catalogue";
import { TOP_NAME } from "@/lib/design";
import { at, cornersOf, layout } from "@/lib/layout";
import { useStore } from "@/store";

/** A flat plan, for browsers that cannot show 3D. */
export function FallbackPlan() {
  const d = useStore((s) => s.design);
  const { tops } = layout(d);
  const all = tops.flatMap(cornersOf);
  const x0 = Math.min(...all.map((p) => p.x)) - 150;
  const z0 = Math.min(...all.map((p) => p.z)) - 150;
  const w = Math.max(...all.map((p) => p.x)) + 150 - x0;
  const h = Math.max(...all.map((p) => p.z)) + 150 - z0;
  const poly = (pts: { x: number; z: number }[]) => pts.map((p) => `${p.x},${p.z}`).join(" ");
  return (
    <svg viewBox={`${x0} ${z0} ${w} ${h}`} className="size-full" role="img" aria-label="Plan of your worktops">
      {tops.map((t) => {
        const mid = at(t, t.length / 2, t.depth / 2);
        const cuts = [d.sink, d.hob].filter((c) => c?.top === t.id);
        return (
          <g key={t.id}>
            <polygon points={poly(cornersOf(t))} fill="#d9b98c" stroke="#093b32" strokeWidth="8" />
            {cuts.map((c, i) => (
              <polygon key={i} fill="#fff" stroke="#093b32" strokeWidth="6" points={poly([at(t, c!.left, c!.front), at(t, c!.left + c!.w, c!.front), at(t, c!.left + c!.w, c!.front + c!.d), at(t, c!.left, c!.front + c!.d)])} />
            ))}
            <text x={mid.x} y={mid.z} fontSize="95" textAnchor="middle" fill="#212529">
              {TOP_NAME[t.id]} {mm(t.length)} mm
            </text>
          </g>
        );
      })}
    </svg>
  );
}
