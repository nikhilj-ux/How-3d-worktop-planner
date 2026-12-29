"use client";
import { mm } from "@/lib/catalogue";
import { topName } from "@/lib/design";
import { at, cornersOf, layout } from "@/lib/layout";
import { outline } from "@/lib/outline";
import { boxOf } from "@/lib/rules";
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
  return (
    <svg viewBox={`${x0} ${z0} ${w} ${h}`} className="size-full" role="img" aria-label="Plan of your worktops">
      {tops.map((t) => {
        const mid = at(t, t.length / 2, t.depth / 2);
        const hob = boxOf(d, t, "hob");
        const front = hob ? t.depth - hob.back - hob.d : 0;
        const path = (pts: [number, number][]) => `M${pts.map(([u, v]) => { const p = at(t, u, v); return `${p.x},${p.z}`; }).join("L")}Z`;
        return (
          <g key={t.id}>
            {outline(d, t).map((p, i) => (
              <path key={i} d={[p.outer, ...p.holes].map((l) => path(l.pts)).join("")} fillRule="evenodd" fill="#d9b98c" stroke="#093b32" strokeWidth="8" />
            ))}
            {hob && <path d={path([[hob.left, front], [hob.left + hob.w, front], [hob.left + hob.w, front + hob.d], [hob.left, front + hob.d]])} fill="#212529" />}
            <text x={mid.x} y={mid.z} fontSize="95" textAnchor="middle" fill="#212529">
              {topName(d, t.id)} {mm(t.length)}mm
            </text>
          </g>
        );
      })}
    </svg>
  );
}
