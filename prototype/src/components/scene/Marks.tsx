"use client";
import { Html, Line } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import type { ReactNode } from "react";
import { mm } from "@/lib/catalogue";
import { TOP_NAME, type Design } from "@/lib/design";
import { at, type Layout, type Top } from "@/lib/layout";
import { planTop } from "@/lib/pricing";
import { jointAt, type Issue } from "@/lib/rules";
import { useStore } from "@/store";
import { M, UNIT_TOP } from "./geometry";

const GREEN = "#093b32";
const RED = "#c23737";
type P3 = [number, number, number];

export const point = (t: Top, u: number, v: number, y: number): P3 => {
  const p = at(t, u, v);
  return [p.x * M, y, p.z * M];
};

function Tag({ at: pos, children, kind }: { at: P3; children: ReactNode; kind: "pin" | "dim" | "bad" }) {
  const look =
    kind === "pin"
      ? "rounded-full bg-white px-3.5 py-1.5 text-brand shadow-float"
      : `rounded-md px-3 py-1.5 text-white ${kind === "bad" ? "bg-bad" : "bg-brand"}`;
  return (
    <Html position={pos} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
      <div className={`whitespace-nowrap text-xs font-semibold select-none md:text-[13px] ${look}`}>{children}</div>
    </Html>
  );
}

/** A dimension line with a tick at each end. */
function Dim({ a, b, label, bad, t = 0.5 }: { a: P3; b: P3; label?: string; bad?: boolean; t?: number }) {
  const dx = b[0] - a[0];
  const dz = b[2] - a[2];
  const len = Math.hypot(dx, dz) || 1;
  const n: P3 = [(-dz / len) * 0.045, 0, (dx / len) * 0.045];
  const color = bad ? RED : GREEN;
  const tick = (p: P3): [P3, P3] => [
    [p[0] - n[0], p[1], p[2] - n[2]],
    [p[0] + n[0], p[1], p[2] + n[2]],
  ];
  return (
    <>
      {[[a, b] as [P3, P3], tick(a), tick(b)].map((pts, i) => (
        <Line key={i} points={pts} color={color} lineWidth={2} depthTest={false} renderOrder={10} transparent />
      ))}
      {label && (
        <Tag kind={bad ? "bad" : "dim"} at={[a[0] + dx * t, a[1], a[2] + dz * t]}>
          {label}
        </Tag>
      )}
    </>
  );
}

export function NamePins({ design, layout }: { design: Design; layout: Layout }) {
  const small = useThree((s) => s.size.width < 700);
  const y = UNIT_TOP + design.thickness * M;
  return layout.tops.map((t) => {
    // Keep the name off the sink or hob when there is one in the middle.
    const busy = [design.sink, design.hob].find((c) => c?.top === t.id);
    const mid = (t.metLeft + t.length - t.metRight) / 2;
    const u = busy ? (busy.left + busy.w / 2 > t.length / 2 ? busy.left / 2 : (busy.left + busy.w + t.length) / 2) : mid;
    return (
      <Tag key={t.id} kind="pin" at={point(t, u, t.depth / 2, y)}>
        {small && t.id !== "I" ? t.id : TOP_NAME[t.id]}
      </Tag>
    );
  });
}

export function SizeMarks({ design, layout, found }: { design: Design; layout: Layout; found: Issue[] }) {
  const small = useThree((s) => s.size.width < 700);
  const view = useStore((s) => s.view);
  const active = useStore((s) => s.top);
  const y = UNIT_TOP + design.thickness * M;
  return layout.tops
    .filter((t) => !small || t.id === active)
    .map((t) => {
      const wrong = found.filter((i) => i.step === "measure" && i.top === t.id);
      const badLen = wrong.some((i) => i.field === "length");
      const badDep = wrong.some((i) => i.field === "depth");
      const v = t.id === "A" && view === "plan" ? t.depth + 170 : small ? t.depth / 2 : -150;
      const end = t.rightEnd === "open" ? t.length + 150 : -150;
      const j = jointAt(planTop(t.length, t.depth, design.thickness));
      return (
        <group key={t.id}>
          <Dim a={point(t, 0, v, y)} b={point(t, t.length, v, y)} label={`${mm(t.length)} mm`} bad={badLen} t={small && t.id !== "I" ? 0.62 : 0.5} />
          {!small && <Dim a={point(t, end, 0, y)} b={point(t, end, t.depth, y)} label={`${mm(t.depth)} mm`} bad={badDep} />}
          {j !== null && (
            <>
              <Line points={[point(t, j, 0, y + 0.002), point(t, j, t.depth, y + 0.002)]} color={GREEN} lineWidth={2} dashed dashSize={0.05} gapSize={0.04} />
              <Tag kind="pin" at={point(t, j, t.depth * 0.5, y)}>
                Joint
              </Tag>
            </>
          )}
        </group>
      );
    });
}

export function FeaturePins({ design, layout, found }: { design: Design; layout: Layout; found: Issue[] }) {
  const y = UNIT_TOP + design.thickness * M;
  const top = (id: string) => layout.tops.find((t) => t.id === id);
  const bad = (k: string) => found.some((i) => i.target === k);
  const out: ReactNode[] = [];
  for (const k of ["sink", "hob"] as const) {
    const c = design[k];
    const t = c && top(c.top);
    if (c && t)
      out.push(
        <Tag key={k} kind={bad(k) ? "bad" : "pin"} at={point(t, c.left + c.w / 2, c.front + c.d / 2, y + (k === "sink" ? 0.02 : 0.16))}>
          {k === "sink" ? "Sink" : "Hob"}
        </Tag>,
      );
  }
  for (const h of design.holes) {
    const t = top(h.top);
    if (t)
      out.push(
        <Tag key={h.id} kind={bad(`hole-${h.id}`) ? "bad" : "pin"} at={point(t, h.left, t.depth - h.back, y + 0.12)}>
          {h.use === "tap" ? "Tap hole" : "Cable hole"}
        </Tag>,
      );
  }
  if (design.cornerJoint)
    for (const t of layout.tops)
      if (t.leftEnd === "stops" || t.rightEnd === "stops")
        out.push(
          <Tag key={`j${t.id}`} kind="pin" at={point(t, t.leftEnd === "stops" ? 0 : t.length, t.depth / 2, y + 0.14)}>
            Corner joint
          </Tag>,
        );
  return <>{out}</>;
}

/** Outline and distances for the cut-out being placed. */
export function PlacingMarks({ design, layout, found }: { design: Design; layout: Layout; found: Issue[] }) {
  const panel = useStore((s) => s.panel);
  const small = useThree((s) => s.size.width < 700);
  const y = UNIT_TOP + design.thickness * M + 0.003;
  const wrong = found.filter((i) => i.target === panel);
  const bad = wrong.length > 0;
  const unit = (n: number) => (small ? mm(n) : `${mm(n)} mm`);

  if (panel === "sink" || panel === "hob") {
    const c = design[panel];
    const t = c && layout.tops.find((x) => x.id === c.top);
    if (!c || !t) return null;
    const v = c.front + c.d / 2;
    const r = c.left + c.w;
    const box: P3[] = [
      point(t, c.left, c.front, y),
      point(t, r, c.front, y),
      point(t, r, c.front + c.d, y),
      point(t, c.left, c.front + c.d, y),
      point(t, c.left, c.front, y),
    ];
    const near = (len: number) => (small ? Math.min(0.5, 270 / Math.max(1, len)) : 0.5);
    const badLeft = wrong.some((i) => i.field === "left" || i.field === "w");
    const badFront = wrong.some((i) => i.field === "front" || i.field === "d");
    const belfast = panel === "sink" && design.sink?.fit === "belfast";
    return (
      <>
        <Line points={box} color="#ffffff" lineWidth={5} depthTest={false} renderOrder={8} transparent />
        <Line points={box} color={bad ? RED : "#1f8964"} lineWidth={2.5} depthTest={false} renderOrder={9} transparent />
        {c.left > 0 && <Dim a={point(t, c.left, v, y)} b={point(t, 0, v, y)} label={unit(c.left)} bad={badLeft} t={near(c.left)} />}
        {t.length - r > 0 && (
          <Dim a={point(t, r, v, y)} b={point(t, t.length, v, y)} label={unit(t.length - r)} bad={badLeft} t={near(t.length - r)} />
        )}
        {!belfast && (
          <Tag kind={badFront ? "bad" : "dim"} at={point(t, c.left + c.w / 2, small ? -70 : -110, y)}>
            {mm(c.front)} mm to front edge
          </Tag>
        )}
      </>
    );
  }
  const h = design.holes.find((x) => `hole-${x.id}` === panel);
  const t = h && layout.tops.find((x) => x.id === h.top);
  if (!h || !t) return null;
  const v = t.depth - h.back;
  const near = (len: number) => (small ? Math.min(0.5, 270 / Math.max(1, len)) : 0.5);
  return (
    <>
      <Dim a={point(t, h.left, v, y)} b={point(t, 0, v, y)} label={unit(h.left)} bad={bad} t={near(h.left)} />
      <Dim a={point(t, h.left, v, y)} b={point(t, t.length, v, y)} label={unit(t.length - h.left)} bad={bad} t={near(t.length - h.left)} />
      <Tag kind={bad ? "bad" : "dim"} at={point(t, h.left, v - 170, y)}>
        {mm(h.back)} mm from the back
      </Tag>
    </>
  );
}
