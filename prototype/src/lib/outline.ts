// The shape of a worktop after every cut, in millimetres. No 3D code in here.
// x runs along the worktop from the left end, y from the front edge to the back.
import pc, { type MultiPolygon, type Ring } from "polygon-clipping";
import type { Angle, Design, Features, Side } from "./design";
import type { Top } from "./layout";
import { planOf } from "./pricing";
import { boxOf, jointAt, tapPoint } from "./rules";

export type P = [number, number];
export interface Loop {
  /** Outer edge anticlockwise, holes clockwise, so wood is always on the left. */
  pts: P[];
  /** Which side of the worktop the stretch from this point to the next belongs to. */
  sides: (Side | null)[];
}
export interface Piece {
  outer: Loop;
  holes: Loop[];
}
interface Tag {
  a: P;
  b: P;
  side: Side;
}

const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, n: number): P[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = from + ((to - from) * i) / n;
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
  });

function roundRect(x: number, y: number, w: number, d: number, r: number): P[] {
  const q = Math.min(r, w / 2 - 0.5, d / 2 - 0.5);
  if (q < 0.5) return [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
  const H = Math.PI / 2;
  return [
    ...arc(x + w - q, y + q, q, q, -H, 0, 8),
    ...arc(x + w - q, y + d - q, q, q, 0, H, 8),
    ...arc(x + q, y + d - q, q, q, H, Math.PI, 8),
    ...arc(x + q, y + q, q, q, Math.PI, Math.PI * 1.5, 8),
  ];
}
const circle = (x: number, y: number, r: number) => arc(x, y, r, r, 0, Math.PI * 2, 48).slice(0, -1);
const ring = (p: P[]): Ring => [...p, p[0]];

/** The worktop with its rounded corners and ellipse ends, and which side each stretch is on. */
function base(d: Design, t: Top): { pts: P[]; tags: Tag[] } {
  const { length: L, depth: D } = t;
  const f = d.features[t.id];
  const half = D / 2;
  // One end can take up the whole of a short piece. Two have to share it.
  const depth = f.ellipse ? Math.min(Math.max(1, f.ellipse.depth), half, f.ellipse.ends.length > 1 ? L / 2 : L - 0.5) : 0;
  const oval = (end: "left" | "right") => !!f.ellipse?.ends.includes(end) && depth > 1;
  const r = (c: "face-left" | "face-right" | "back-left" | "back-right") =>
    f.radius?.corners.includes(c) ? Math.min(f.radius.r[c] ?? 0, half - 1, f.radius.corners.some((x) => x !== c && x.split("-")[0] === c.split("-")[0]) ? L / 2 - 1 : L - 1) : 0;
  const H = Math.PI / 2;
  const pts: P[] = [];
  const corner = (cx: number, cy: number, sx: number, sy: number, rad: number, from: number) => {
    if (rad < 1) pts.push([cx, cy]);
    else pts.push(...arc(cx + sx * rad, cy + sy * rad, rad, rad, from, from + H, 16));
  };
  if (oval("right")) pts.push(...arc(L - depth, half, depth, half, -H, H, 48));
  else {
    corner(L, 0, -1, 1, r("face-right"), -H);
    corner(L, D, -1, -1, r("back-right"), 0);
  }
  if (oval("left")) pts.push(...arc(depth, half, depth, half, H, Math.PI * 1.5, 48));
  else {
    corner(0, D, 1, -1, r("back-left"), H);
    corner(0, 0, 1, 1, r("face-left"), Math.PI);
  }
  const tags = pts.map((a, i): Tag => {
    const b = pts[(i + 1) % pts.length];
    const nx = b[1] - a[1];
    const ny = a[0] - b[0];
    return { a, b, side: Math.abs(nx) > Math.abs(ny) ? (nx > 0 ? "right" : "left") : ny > 0 ? "back" : "face" };
  });
  return { pts, tags };
}

/** What an angled cut takes away, and its new edge. */
function wedge(a: Angle, L: number, D: number): { cut: P[]; tag: Tag } | null {
  if (a.later || !a.edge || !a.corner || a.depth < 1) return null;
  const right = a.corner.endsWith("right");
  const back = a.corner.startsWith("back");
  const upright = a.edge === "left" || a.edge === "right";
  const fixed: P = [right ? L : 0, back ? D : 0];
  const far: P = upright ? [fixed[0], back ? 0 : D] : [right ? 0 : L, fixed[1]];
  const out: P = a.edge === "left" ? [-1, 0] : a.edge === "right" ? [1, 0] : a.edge === "face" ? [0, -1] : [0, 1];
  const past: P = [Math.sign(far[0] - fixed[0]), Math.sign(far[1] - fixed[1])];
  const depth = Math.min(a.depth, (upright ? L : D) - 1);
  const c: P = [far[0] - out[0] * depth, far[1] - out[1] * depth];
  return {
    cut: [fixed, c, [c[0] + past[0], c[1] + past[1]], [far[0] + past[0] + out[0], far[1] + past[1] + out[1]], [fixed[0] + out[0], fixed[1] + out[1]]],
    tag: { a: fixed, b: c, side: a.edge },
  };
}

const area = (p: P[]) => p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0) / 2;

function toLoop(r: Ring, tags: Tag[], hole: boolean): Loop | null {
  let pts = r.slice(0, -1).map(([x, y]): P => [x, y]);
  pts = pts.filter((p, i) => {
    const q = pts[(i + 1) % pts.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.02;
  });
  if (pts.length < 3 || Math.abs(area(pts)) < 1) return null;
  if (area(pts) > 0 === hole) pts.reverse();
  const sides = pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const on = tags.find((t) => away(a, t) < 0.05 && away(b, t) < 0.05);
    return on?.side ?? null;
  });
  return { pts, sides };
}
/** How far a point is from a stretch of edge. */
function away(p: P, t: Tag) {
  const dx = t.b[0] - t.a[0];
  const dy = t.b[1] - t.a[1];
  const k = Math.max(0, Math.min(1, ((p[0] - t.a[0]) * dx + (p[1] - t.a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - t.a[0] - dx * k, p[1] - t.a[1] - dy * k);
}

/** How far to stay in from an end that is rounded or cut at an angle, so nothing sticks out from under it. */
export function trimFor(f: Features, end: "left" | "right") {
  const round = Math.max(0, ...(f.radius?.corners ?? []).filter((c) => c.endsWith(end)).map((c) => f.radius!.r[c] ?? 0));
  const corner = round > 20 ? round - Math.sqrt(round ** 2 - (round - 20) ** 2) : 0;
  const taper = (f.angled?.items ?? []).reduce((a, x) => (x.edge === end && !x.later ? a + x.depth : a), 0);
  return Math.max(corner, f.ellipse?.ends.includes(end) ? f.ellipse.depth : 0, taper);
}

/** How much angled cuts have taken off one side, at this distance along it. */
export function taperAt(t: Top, f: Features, side: Side, along: number) {
  const flat = side === "back" || side === "face";
  const long = flat ? t.length : t.depth;
  return (f.angled?.items ?? []).reduce((sum, a) => {
    if (a.later || a.edge !== side || !a.corner) return sum;
    const fromEnd = flat ? a.corner.endsWith("right") : a.corner.startsWith("back");
    return sum + (a.depth * (fromEnd ? long - along : along)) / long;
  }, 0);
}
/** Where a steel bar starts and ends, from the front: 50mm in from both edges, even where an angled cut has moved them. */
export const barSpan = (t: Top, f: Features, x: number): [number, number] => {
  const most = (side: Side) => Math.max(taperAt(t, f, side, x - 25), taperAt(t, f, side, x + 25));
  return [most("face") + 50, t.depth - most("back") - 50];
};

/** Clear of the bolts, which reach 92mm in from the joint. */
const OFF_JOINT = 150;

/** Steel bars let into the underside, from front to back. */
export function barsAt(d: Design, t: Top) {
  const f = d.features[t.id];
  const a = trimFor(f, "left") + 90;
  const b = t.length - trimFor(f, "right") - 90;
  const n = f.bar?.brackets ?? 0;
  const bars = n === 1 ? [(a + b) / 2] : n === 2 ? [a, b] : n === 3 ? [a, (a + b) / 2, b] : [];
  // A bar cannot sit across the joint between two boards, so it goes to one side.
  const j = n ? jointAt(planOf(d, t)) : null;
  return j === null ? bars : bars.map((x) => (Math.abs(x - j) < OFF_JOINT ? (x <= j ? j - OFF_JOINT : j + OFF_JOINT) : x));
}

/**
 * Where to look at an edge from: a corner where its shape shows from the side. Best is an end that is open and not
 * shaped itself, so the end works like a cross-section. Null for the end when both ends are against something.
 */
export function edgeCorner(t: Top, sides: Side[]): { end: "left" | "right" | null; row: "face" | "back" } {
  const open = (["right", "left"] as const).filter((e) => (e === "left" ? t.leftEnd : t.rightEnd) === "open");
  const long = !sides.length || sides.includes("face") || sides.includes("back");
  const row = sides.includes("back") && !sides.includes("face") ? "back" : "face";
  if (long) return { end: open.find((e) => !sides.includes(e)) ?? open[0] ?? null, row };
  return { end: open.find((e) => sides.includes(e)) ?? open[0] ?? null, row };
}

export function outline(d: Design, t: Top): Piece[] {
  const { length: L, depth: D } = t;
  const f = d.features[t.id];
  const { pts, tags } = base(d, t);
  const gone: P[][] = [];
  for (const a of f.angled?.items ?? []) {
    const w = wedge(a, L, D);
    if (!w) continue;
    gone.push(w.cut);
    tags.push(w.tag);
  }
  const sink = boxOf(d, t, "sink");
  if (sink && f.sink && sink.w > 1 && sink.d > 1) {
    const front = D - sink.back - sink.d;
    const belfast = f.sink.fit === "belfast";
    // A Belfast sink opens the front edge, so its cut-out carries on past it.
    gone.push(roundRect(sink.left, belfast ? -100 : front, sink.w, belfast ? sink.d + 100 : sink.d, f.sink.fit === "over" ? 20 : f.sink.radius));
    if (f.sink.tap) {
      const p = tapPoint(sink, f.sink.tap);
      if (f.sink.tap.dia > 1) gone.push(circle(p.left, D - p.back, f.sink.tap.dia / 2));
    }
  }
  // The hob sits on top and hides its cut-out, so that hole is not drawn.
  for (const h of f.holes?.items ?? []) if (h.dia > 1) gone.push(circle(h.left, D - h.back, h.dia / 2));
  for (const c of f.irregular?.items ?? []) {
    if (c.shape === "circle") {
      if (c.r > 1) gone.push(circle(c.left, D - c.back, c.r));
    } else if (c.w > 1 && c.d > 1) {
      // Reach a little past the edge when it touches one, so no sliver is left.
      const x0 = c.left <= 0 ? -1 : c.left;
      const x1 = c.left + c.w >= L ? L + 1 : c.left + c.w;
      const y0 = D - c.back - c.d <= 0 ? -1 : D - c.back - c.d;
      const y1 = c.back <= 0 ? D + 1 : D - c.back;
      if (x1 > x0 && y1 > y0) gone.push([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    }
  }

  let shape: MultiPolygon = [[ring(pts)]];
  try {
    if (gone.length) shape = pc.difference(shape, ...gone.map((g) => [ring(g)]));
    const j = jointAt(planOf(d, t));
    if (j !== null) {
      const half = (a: number, b: number) => pc.intersection(shape, [ring([[a, -10], [b, -10], [b, D + 10], [a, D + 10]])]);
      const gap = (d.gap ?? 0) / 2;
      shape = [...half(-10, j - gap), ...half(j + gap, L + 10)];
    }
  } catch {
    // Never lose the worktop over one awkward cut.
    shape = [[ring(pts)]];
  }
  return shape.flatMap(([outer, ...holes]) => {
    const o = toLoop(outer, tags, false);
    return o ? [{ outer: o, holes: holes.map((h) => toLoop(h, tags, true)).filter((h): h is Loop => !!h) }] : [];
  });
}
