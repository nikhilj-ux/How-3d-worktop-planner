"use client";
import { Line } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import type { ReactNode } from "react";
import { mm } from "@/lib/catalogue";
import { TOP_NAME, type Design, type Spot } from "@/lib/design";
import { at, type Layout, type Top } from "@/lib/layout";
import { planTop } from "@/lib/pricing";
import { boxOf, jointAt, type Issue } from "@/lib/rules";
import { useStore } from "@/store";
import { barsAt } from "./Fittings";
import { M, UNIT_TOP } from "./geometry";
import { Label } from "./Labels";

const GREEN = "#093b32";
const RED = "#c23737";
type P3 = [number, number, number];

export const point = (t: Top, u: number, v: number, y: number): P3 => {
  const p = at(t, u, v);
  return [p.x * M, y, p.z * M];
};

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
        <Label kind={bad ? "bad" : "dim"} at={[a[0] + dx * t, a[1], a[2] + dz * t]} text={label} />
      )}
    </>
  );
}

export function NamePins({ design, layout }: { design: Design; layout: Layout }) {
  const small = useThree((s) => s.size.width < 700);
  const y = UNIT_TOP + design.thickness * M;
  return layout.tops.map((t) => {
    // Keep the name off the sink or hob when there is one in the middle.
    const busy = boxOf(design, t, "sink") ?? boxOf(design, t, "hob");
    const j = jointAt(planTop(t.length, t.depth, design.thickness));
    const mid = j !== null ? (t.metLeft + j) / 2 : (t.metLeft + t.length - t.metRight) / 2;
    const u = busy ? (busy.left + busy.w / 2 > t.length / 2 ? busy.left / 2 : (busy.left + busy.w + t.length) / 2) : mid;
    return (
      <Label key={t.id} kind="pin" at={point(t, u, t.depth / 2, y)} text={small && t.id !== "I" ? t.id : TOP_NAME[t.id]} />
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
      // On a phone the line runs along the worktop itself, with its label clear of the name.
      const isle = t.id === "I";
      const v = small ? (isle ? t.depth + 130 : t.depth / 2) : t.id === "A" && view === "plan" ? t.depth + 170 : -150;
      const nameAt = (t.metLeft + t.length - t.metRight) / 2 / t.length;
      const labelAt = !small || isle ? 0.5 : nameAt > 0.55 ? 0.25 : 0.8;
      const end = t.rightEnd === "open" ? t.length + 150 : -150;
      const j = jointAt(planTop(t.length, t.depth, design.thickness));
      return (
        <group key={t.id}>
          <Dim a={point(t, 0, v, y)} b={point(t, t.length, v, y)} label={`${mm(t.length)}mm`} bad={badLen} t={labelAt} />
          {!small && <Dim a={point(t, end, 0, y)} b={point(t, end, t.depth, y)} label={`${mm(t.depth)}mm`} bad={badDep} />}
          {j !== null && (
            <>
              <Line points={[point(t, j, 0, y + 0.002), point(t, j, t.depth, y + 0.002)]} color={GREEN} lineWidth={2} dashed dashSize={0.05} gapSize={0.04} />
              <Label kind="pin" at={point(t, j, t.depth * 0.5, y)} text="Joint" />
            </>
          )}
        </group>
      );
    });
}

const SPOT_PLACE = (t: Top, s: Spot) => {
  const [row, col] = s.split("-");
  return { u: col === "left" ? 0 : col === "right" ? t.length : t.length / 2, v: row === "top" ? t.depth : row === "bottom" ? 0 : t.depth / 2 };
};

export function FeaturePins({ design, layout, found }: { design: Design; layout: Layout; found: Issue[] }) {
  const y = UNIT_TOP + design.thickness * M;
  const small = useThree((s) => s.size.width < 700);
  const active = useStore((s) => s.top);
  const out: ReactNode[] = [];
  // A phone only has room for one worktop's labels.
  for (const t of layout.tops.filter((x) => !small || x.id === active)) {
    const f = design.features[t.id];
    const kind = (k: string, item?: number) => (found.some((i) => i.top === t.id && i.target === k && (item === undefined || i.item === item)) ? "bad" : "pin");
    const pin = (key: string, k: "bad" | "pin", u: number, v: number, up: number, text: string, group?: { key: string; name: string; n?: number }) =>
      out.push(<Label key={t.id + key} kind={k} at={point(t, u, v, y + up)} text={text} move="up" group={group} />);
    for (const k of ["sink", "hob"] as const) {
      const c = boxOf(design, t, k);
      if (c) pin(k, kind(k), c.left + c.w / 2, t.depth - c.back - c.d / 2, k === "sink" ? 0.02 : 0.16, `${k === "sink" ? "Sink" : "Hob"}${f[k]!.later ? ", to confirm" : ""}`);
    }
    f.holes?.items.forEach((h, i) => pin(`h${h.id}`, kind("holes", h.id), h.left, t.depth - h.back, 0.12, `Hole ${i + 1}`, { key: `${t.id}-holes`, name: "Hole", n: i + 1 }));
    f.irregular?.items.forEach((c, i) => pin(`c${c.id}`, kind("irregular", c.id), c.shape === "circle" ? c.left : c.left + c.w / 2, t.depth - (c.shape === "circle" ? c.back : c.back + c.d / 2), 0.1, `Cut-out ${i + 1}`, { key: `${t.id}-cuts`, name: "Cut-out", n: i + 1 }));
    if (f.joints?.type)
      for (const s of f.joints.spots) {
        const at = SPOT_PLACE(t, s);
        pin(`j${s}`, "pin", at.u, at.v, 0.14, "Joint", { key: "joints", name: "Joint" });
      }
  }
  return <>{out}</>;
}

/** What the open panel is about: outlines, distances and hidden steel. */
export function PlacingMarks({ design, layout, found }: { design: Design; layout: Layout; found: Issue[] }) {
  const panel = useStore((s) => s.panel);
  const active = useStore((s) => s.top);
  const small = useThree((s) => s.size.width < 700);
  const y = UNIT_TOP + design.thickness * M + 0.003;
  const t = layout.tops.find((x) => x.id === active);
  if (!t || !panel) return null;
  const f = design.features[t.id];
  const wrong = found.filter((i) => i.target === panel && i.top === t.id);
  const unit = (n: number) => (small ? mm(n) : `${mm(n)}mm`);
  const near = (len: number) => (small ? Math.min(0.5, 270 / Math.max(1, len)) : 0.5);
  // With several holes in a row, each distance sits next to its own hole.
  const beside = (len: number) => Math.min(0.5, (small ? 200 : 170) / Math.max(1, len));
  const lines = (pts: P3[], bad: boolean) => (
    <>
      <Line points={pts} color="#ffffff" lineWidth={5} depthTest={false} renderOrder={8} transparent />
      <Line points={pts} color={bad ? RED : "#1f8964"} lineWidth={2.5} depthTest={false} renderOrder={9} transparent />
    </>
  );

  if (panel === "sink" || panel === "hob") {
    const c = boxOf(design, t, panel);
    if (!c || f[panel]!.later) return null;
    const front = t.depth - c.back - c.d;
    const v = front + c.d / 2;
    const r = c.left + c.w;
    const box: P3[] = [point(t, c.left, front, y), point(t, r, front, y), point(t, r, front + c.d, y), point(t, c.left, front + c.d, y), point(t, c.left, front, y)];
    const badLeft = wrong.some((i) => i.field === "left" || i.field === "w" || i.field === "groove");
    const badBack = wrong.some((i) => i.field === "back" || i.field === "d");
    return (
      <>
        {lines(box, wrong.length > 0)}
        {c.left > 0 && <Dim a={point(t, c.left, v, y)} b={point(t, 0, v, y)} label={unit(c.left)} bad={badLeft} t={near(c.left)} />}
        {t.length - r > 0 && <Dim a={point(t, r, v, y)} b={point(t, t.length, v, y)} label={unit(t.length - r)} bad={badLeft} t={near(t.length - r)} />}
        {c.back > 0 && <Dim a={point(t, c.left + c.w * 0.15, t.depth - c.back, y)} b={point(t, c.left + c.w * 0.15, t.depth, y)} bad={badBack} />}
        <Label kind={badBack ? "bad" : "dim"} at={point(t, c.left + c.w * 0.15, t.depth, y + 0.1)} text={`${mm(c.back)}mm from the back`} />
      </>
    );
  }
  if (panel === "holes") {
    const many = (f.holes?.items.length ?? 0) > 1;
    return f.holes?.items.map((h, i) => {
      if (h.later) return null;
      const bad = wrong.some((w) => w.item === h.id);
      const v = t.depth - h.back;
      return (
        <group key={h.id}>
          <Dim a={point(t, h.left, v, y)} b={point(t, 0, v, y)} label={many ? undefined : unit(h.left)} bad={bad} t={beside(h.left)} />
          <Label kind={bad ? "bad" : "dim"} at={point(t, h.left, v - 170, y)} text={many ? `Hole ${i + 1}: ${h.left}mm from left, ${h.back}mm from back` : `${mm(h.back)}mm from the back`} move="down" />
        </group>
      );
    });
  }
  if (panel === "irregular") {
    const many = (f.irregular?.items.length ?? 0) > 1;
    return f.irregular?.items.map((c, i) => {
      if (c.later) return null;
      const circle = c.shape === "circle";
      const v = t.depth - (circle ? c.back : c.back + c.d / 2);
      const bad = wrong.some((w) => w.item === c.id);
      return (
        <group key={c.id}>
          <Dim a={point(t, c.left, v, y)} b={point(t, 0, v, y)} label={many ? undefined : unit(c.left)} bad={bad} t={beside(c.left)} />
          {many && <Label kind={bad ? "bad" : "dim"} at={point(t, circle ? c.left : c.left + c.w / 2, v - 220, y)} text={`Cut-out ${i + 1}: ${c.left}mm from left, ${c.back}mm from back`} move="down" />}
        </group>
      );
    });
  }
  if (panel === "cut")
    return (
      <>
        <Dim a={point(t, 0, t.id === "A" ? t.depth + 170 : -150, y)} b={point(t, t.length, t.id === "A" ? t.depth + 170 : -150, y)} label={`${mm(t.length)}mm`} />
        <Dim a={point(t, t.length / 2, 0, y)} b={point(t, t.length / 2, t.depth, y)} label={`${mm(t.depth)}mm`} />
      </>
    );
  if (panel === "bar")
    return barsAt(t, f).map((x) => (
      <group key={x}>{lines([[x - 25, 50], [x + 25, 50], [x + 25, t.depth - 50], [x - 25, t.depth - 50], [x - 25, 50]].map(([u, v]) => point(t, u, v, y)), false)}</group>
    ));
  if (panel === "edge" && f.edge?.profile)
    return f.edge.sides.map((s) => {
      // Just outside the edge, so it does not cover the profile.
      const o = 30;
      const ends = { face: [[0, -o], [t.length, -o]], back: [[0, t.depth + o], [t.length, t.depth + o]], left: [[-o, 0], [-o, t.depth]], right: [[t.length + o, 0], [t.length + o, t.depth]] }[s];
      return <Line key={s} points={ends.map(([u, v]) => point(t, u, v, y))} color="#1f8964" lineWidth={3} depthTest={false} renderOrder={9} transparent />;
    });
  if (panel === "joints" && f.joints)
    return f.joints.spots.map((s) => {
      const at = SPOT_PLACE(t, s);
      return <Label key={s} kind="pin" at={point(t, at.u, at.v, y + 0.1)} text="Joint" />;
    });
  return null;
}
