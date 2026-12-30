// The cutting drawing: every measurement on a worktop, and where each label goes so that none cover each other.
// Millimetres are measured the way customers type them: from the left end, and from the back edge.
// The first half works in millimetres, the second in screen pixels. No React in here.
import type { Corner, Design, FeatureId, Side, TopId } from "./design";
import { joinType, TOP_NAME } from "./design";
import { boardSeams, DOWEL, fixings, meets, POCKET, seamOf, type Seam } from "./joints";
import type { Top } from "./layout";
import { barsAt, barSpan, outline, taperAt, type Piece } from "./outline";
import { featureLine, ORDER, planOf } from "./pricing";
import { boxOf, jointAt, tapPoint } from "./rules";

export type P = [number, number];
type Edge = "top" | "bottom" | "left" | "right";
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** One measuring line outside the worktop. The numbers shown are the gaps between its stops. */
export interface Dim {
  side: Edge;
  stops: number[];
}
export interface Mark {
  /** The feature it belongs to. Null for the worktop itself. */
  id: FeatureId | null;
  /** The number on the drawing and in the priced list: 3, or 3a and 3b when there are several. */
  n: string;
  text?: string;
  dims: Dim[];
  /** What it takes up on the worktop. A label goes in the middle if it fits, or beside it. */
  box: Rect;
  /** The customer has not given its size yet. */
  later?: boolean;
  /** A label that can never sit in the middle of its box. */
  beside?: boolean;
}
export interface Dashed {
  id: FeatureId | null;
  shapes: P[][];
}
export interface Drawing {
  /** Which piece it is: a worktop, "A", or an offcut from it, "A.1". */
  key: string;
  /** Which of its two boards, counted from 1, when it takes two. */
  board?: number;
  top: TopId;
  length: number;
  depth: number;
  pieces: Piece[];
  marks: Mark[];
  /** The hob's hole, grooves and other lines on the top. */
  lines: { id: FeatureId; pts: P[]; closed?: boolean }[];
  /** Everything on the underside. */
  under: Dashed[];
  /** Sides with an edge profile or a bevel. */
  edges: { id: FeatureId; side: Side }[];
  joins: { side: Edge; from: number; to: number; text: string }[];
  /** True when an angled or curved cut takes away part of the full rectangle. */
  ghost: boolean;
}

const UNPLACED: FeatureId[] = ["cut", "oil"];
/** The number of each feature on one worktop. Cutting to size and oiling have no one place, so they have none. */
export function numbers(d: Design, t: Top): Partial<Record<FeatureId, number>> {
  const out: Partial<Record<FeatureId, number>> = {};
  const plan = planOf(d, t);
  let n = 0;
  for (const id of ORDER) if (!UNPLACED.includes(id) && featureLine(d, t, id, plan)) out[id] = ++n;
  return out;
}

/** Without anything the customer has yet to confirm, so a guess is never drawn as a cut. */
function known(d: Design, t: Top): Design {
  const f = d.features[t.id];
  const sure = <T extends { later: boolean }>(x: T | null) => (x?.later ? null : x);
  const sink = sure(f.sink);
  return {
    ...d,
    features: {
      ...d.features,
      [t.id]: {
        ...f,
        ellipse: sure(f.ellipse),
        radius: sure(f.radius),
        hob: sure(f.hob),
        sink: sink?.tap?.later ? { ...sink, tap: null } : sink,
        holes: f.holes && { ...f.holes, items: f.holes.items.filter((h) => !h.later) },
        irregular: f.irregular && { ...f.irregular, items: f.irregular.items.filter((c) => !c.later) },
      },
    },
  };
}

const CONFIRM = "To confirm";
const letter = (n: number, i: number, of: number) => (of > 1 ? n + String.fromCharCode(97 + i) : String(n));

export function drawing(d: Design, tops: Top[], t: Top, key: string = t.id): Drawing {
  const { length: L, depth: D } = t;
  const f = d.features[t.id];
  const num = numbers(d, t);
  const sure = known(d, t);
  const marks: Mark[] = [];
  const lines: Drawing["lines"] = [];
  const under: Dashed[] = [];
  const edges: Drawing["edges"] = [];
  const joins: Drawing["joins"] = [];
  const flip = ([x, y]: P): P => [x, D - y];
  /** Across: from the left. Down: from the back, on whichever side is nearer. */
  const spots = (b: Rect): Dim[] => [
    { side: "top", stops: [0, b.x, b.x + b.w] },
    { side: b.x + b.w / 2 <= L / 2 ? "left" : "right", stops: [0, b.y, b.y + b.h] },
  ];
  const middle = (x: number, y: number): Dim[] => [
    { side: "top", stops: [0, x] },
    { side: x <= L / 2 ? "left" : "right", stops: [0, y] },
  ];
  const round = (x: number, y: number, r: number): Rect => ({ x: x - r, y: y - r, w: r * 2, h: r * 2 });

  if (num.hob && f.hob) {
    const b = { x: f.hob.left, y: f.hob.back, w: f.hob.w, h: f.hob.d };
    marks.push({ id: "hob", n: `${num.hob}`, text: f.hob.later ? CONFIRM : "Hob", dims: f.hob.later ? [] : spots(b), box: b, later: f.hob.later });
    if (!f.hob.later) lines.push({ id: "hob", closed: true, pts: [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]] });
  }
  const sink = boxOf(d, t, "sink");
  if (num.sink && f.sink) {
    const s = f.sink;
    const b = sink ? { x: sink.left, y: sink.back, w: sink.w, h: sink.d } : { x: L / 2 - 1, y: D / 2 - 1, w: 2, h: 2 };
    const later = s.later || !sink;
    marks.push({ id: "sink", n: `${num.sink}`, text: later ? CONFIRM : "Sink", dims: later ? [] : spots(b), box: b, later });
    if (sink && !later) {
      if (s.fit !== "over") marks.push({ id: "sink", n: "", text: `R${s.radius}`, dims: [], box: { x: b.x + b.w - s.radius, y: b.y + b.h - s.radius, w: s.radius, h: s.radius }, beside: true });
      if (s.tap) {
        const p = tapPoint(sink, s.tap);
        const r = s.tap.dia / 2;
        marks.push({ id: "sink", n: `${num.sink}`, text: s.tap.later ? CONFIRM : `Tap, ${s.tap.dia} dia.`, dims: s.tap.later ? [] : middle(p.left, p.back), box: round(p.left, p.back, r), later: s.tap.later, beside: true });
      }
      for (const [long, x0] of [[s.grooveLeft, b.x - (s.grooveLeft ?? 0)], [s.grooveRight, b.x + b.w]] as const) {
        if (!long) continue;
        for (let i = 0; i < 7; i++) {
          const y = b.y + (b.h * (i + 0.5)) / 7;
          lines.push({ id: "sink", pts: [[x0 + 15, y], [x0 + long - 15, y]] });
        }
        marks.push({ id: "sink", n: `${num.sink}`, text: `${long}`, dims: [], box: { x: x0, y: b.y, w: long, h: b.h } });
      }
    }
  }
  if (num.holes)
    f.holes!.items.forEach((h, i, all) =>
      marks.push({ id: "holes", n: letter(num.holes!, i, all.length), text: h.later ? CONFIRM : `${h.dia} dia.`, dims: h.later ? [] : middle(h.left, h.back), box: round(h.left, h.back, h.dia / 2), later: h.later, beside: true }),
    );
  if (num.irregular)
    f.irregular!.items.forEach((c, i, all) => {
      const n = letter(num.irregular!, i, all.length);
      const circle = c.shape === "circle";
      const b = circle ? round(c.left, c.back, c.r) : { x: c.left, y: c.back, w: c.w, h: c.d };
      marks.push({ id: "irregular", n, text: c.later ? CONFIRM : circle ? `R${c.r}` : "Cut-out", dims: c.later ? [] : circle ? middle(c.left, c.back) : spots(b), box: b, later: c.later });
    });

  const corner = (c: Corner): P => [c.endsWith("right") ? L : 0, c.startsWith("back") ? 0 : D];
  if (num.radius)
    for (const c of f.radius!.corners) {
      const r = f.radius!.r[c];
      const later = f.radius!.later || r === undefined;
      const [x, y] = corner(c);
      const q = Math.min(later ? 1 : r, L / 2, D / 2);
      marks.push({ id: "radius", n: `${num.radius}`, text: later ? CONFIRM : `R${r}`, dims: [], box: { x: x ? L - q : 0, y: y ? D - q : 0, w: q, h: q }, later, beside: true });
    }
  if (num.ellipse)
    for (const end of f.ellipse!.ends) {
      const { later } = f.ellipse!;
      const q = Math.min(f.ellipse!.depth, f.ellipse!.ends.length > 1 ? L / 2 : L);
      const right = end === "right";
      marks.push({ id: "ellipse", n: `${num.ellipse}`, text: later ? CONFIRM : "Ellipse", dims: later ? [] : [{ side: "bottom", stops: right ? [L - q, L] : [0, q] }], box: { x: right ? L - q : 0, y: D / 2 - 1, w: q, h: 2 }, later, beside: true });
    }
  if (num.angled)
    f.angled!.items.forEach((a, i, all) => {
      const n = letter(num.angled!, i, all.length);
      if (a.later || !a.edge || !a.corner) return marks.push({ id: "angled", n, text: CONFIRM, dims: [], box: { x: L / 2, y: D / 2, w: 1, h: 1 }, later: true, beside: true });
      // The cut starts at one corner and takes off its full depth at the other end of that edge.
      const [fx, fy] = corner(a.corner);
      const upright = a.edge === "left" || a.edge === "right";
      const [x, y] = upright ? [fx, D - fy] : [L - fx, fy];
      const q = Math.min(a.depth, (upright ? L : D) - 1);
      const dim: Dim = upright ? { side: y ? "bottom" : "top", stops: x ? [L - q, L] : [0, q] } : { side: x ? "right" : "left", stops: y ? [D - q, D] : [0, q] };
      const box = upright ? { x: x ? L - q / 2 : q / 2, y: D / 2, w: 1, h: 1 } : { x: L / 2, y: y ? D - q / 2 : q / 2, w: 1, h: 1 };
      marks.push({ id: "angled", n, text: "Angled cut", dims: [dim], box, beside: true });
    });

  if (num.bar) {
    const bars = barsAt(sure, t);
    under.push({ id: "bar", shapes: bars.map((x) => {
        const [a, b] = barSpan(t, f, x);
        return ([[x - 25, a], [x + 25, a], [x + 25, b], [x - 25, b]] as P[]).map(flip);
      }) });
    bars.forEach((x) => marks.push({ id: "bar", n: `${num.bar}`, text: "T-bar", dims: [], box: { x: x - 25, y: D / 2 - 1, w: 50, h: 2 }, beside: true }));
  }
  const halves = (seam: Seam, type: Parameters<typeof fixings>[0]): P[][] => {
    const { a, b, into } = seam;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const along: P = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const put = (shape: P[], k: number) =>
      shape.map(([s, n]) => flip([a[0] + (b[0] - a[0]) * k + along[0] * s + into[0] * n, a[1] + (b[1] - a[1]) * k + along[1] * s + into[1] * n]));
    const { bolts, dowels } = fixings(type);
    return [...bolts.map((k) => put(POCKET, k)), ...dowels.map((k) => put(DOWEL, k))];
  };
  if (num.joints) {
    const j = f.joints!;
    for (const s of j.spots) {
      const seam = seamOf(tops, t, s, f);
      under.push({ id: "joints", shapes: halves(seam, j.type!) });
      const [p, q] = [flip(seam.a), flip(seam.b)];
      const x = Math.min(p[0], q[0]) + (seam.into[0] < 0 ? -95 : 0);
      const y = Math.min(p[1], q[1]) + (seam.into[1] > 0 ? -95 : 0);
      marks.push({ id: "joints", n: `${num.joints}`, text: { standard: "Bolts", cookie: "Dowels", combo: "Bolts and dowels" }[j.type!], dims: [], box: { x, y, w: Math.abs(p[0] - q[0]) || 95, h: Math.abs(p[1] - q[1]) || 95 }, beside: true });
    }
  }
  for (const m of meets(t)) {
    const { a, b } = seamOf(tops, t, m.spot);
    const [p, q] = [flip(a), flip(b)];
    const flat = m.spot.startsWith("bottom");
    const [from, to] = flat ? [p[0], q[0]] : [p[1], q[1]];
    joins.push({ side: flat ? "bottom" : m.spot === "middle-left" ? "left" : "right", from: Math.min(from, to), to: Math.max(from, to), text: `Joins ${TOP_NAME[m.other]}` });
  }
  const u = jointAt(planOf(d, t));
  if (u !== null) {
    under.push({ id: null, shapes: boardSeams(t, u).flatMap((s) => halves(s, joinType(d, t.id))) });
    marks.push({ id: null, n: "", text: "Two boards join here", dims: [{ side: "bottom", stops: [0, u, L] }], box: { x: u - 95, y: D / 2 - 1, w: 190, h: 2 }, beside: true });
  }
  for (const id of ["edge", "bevel"] as const)
    if (num[id])
      for (const side of f[id]!.sides) {
        edges.push({ id, side });
        const flat = side === "back" || side === "face";
        marks.push({
          id,
          n: `${num[id]}`,
          dims: [],
          box: flat ? { x: L * 0.3, y: side === "back" ? 0 : D, w: 0, h: 0 } : { x: side === "left" ? 0 : L, y: D * 0.3, w: 0, h: 0 },
          beside: true,
        });
      }

  return { key, top: t.id, length: L, depth: D, pieces: outline(sure, t), marks, lines, under, edges, joins, ghost: !!(num.angled || num.ellipse || num.radius) };
}

/**
 * The drawings of a worktop, one for each board it is made from. The workshop cuts boards, so everything is measured from
 * the left of the board it is on.
 */
export function drawings(d: Design, tops: Top[], t: Top, key: string = t.id): Drawing[] {
  const whole = drawing(d, tops, t, key);
  const u = jointAt(planOf(d, t));
  if (u === null) return [whole];
  const f = d.features[t.id];
  const D = t.depth;
  return ([[0, u], [u, t.length]] as const).map(([from, to], i): Drawing => {
    const L = to - from;
    const right = i === 1;
    const on = (x: number) => (right ? x >= u : x < u);
    const move = ([x, y]: P): P => [x - from, y];
    const marks: Mark[] = [];
    for (const m of whole.marks) {
      // The line where they join, long edges and long tapers belong to both boards, and are measured again below.
      const angle = m.id === "angled" && !m.later && m.dims.some((x) => x.side === "left" || x.side === "right");
      if (!m.id || angle || !on(m.box.x + m.box.w / 2 - (right ? 0 : 0.01))) continue;
      if ((m.id === "edge" || m.id === "bevel") && !m.box.h && m.box.x > 0 && m.box.x < t.length) continue;
      const across = (x: Dim): Dim => ({ ...x, stops: x.stops.flatMap((s, j) => (right && !j && !s ? [0] : [s - from])) });
      marks.push({
        ...m,
        box: { ...m.box, x: m.box.x - from },
        dims: m.dims.map((x) => (x.side === "top" || x.side === "bottom" ? across(x) : { ...x, side: m.box.x + m.box.w / 2 - from <= L / 2 ? "left" : "right" })),
      });
    }
    const edges = whole.edges.filter((e) => e.side === "back" || e.side === "face" || (e.side === "right") === right);
    for (const e of edges)
      if (e.side === "back" || e.side === "face") marks.push({ id: e.id, n: whole.marks.find((m) => m.id === e.id)!.n, dims: [], box: { x: L * 0.3, y: e.side === "back" ? 0 : D, w: 0, h: 0 }, beside: true });
    // A taper along the front or back runs across both boards, so each says how much is gone at both of its ends.
    for (const side of ["back", "face"] as const) {
      const cut = f.angled?.items.find((a) => !a.later && a.edge === side && a.corner);
      if (!cut) continue;
      const all = f.angled!.items;
      const n = whole.marks.filter((m) => m.id === "angled")[all.indexOf(cut)].n;
      const gone = [from, to].map((x) => taperAt(t, f, side, x));
      const dims = gone.flatMap((g, e): Dim[] => (g < 0.5 ? [] : [{ side: e ? "right" : "left", stops: side === "back" ? [0, g] : [D - g, D] }]));
      const mid = (gone[0] + gone[1]) / 2;
      marks.push({ id: "angled", n, text: "Angled cut", dims, box: { x: L / 2, y: side === "back" ? mid : D - mid, w: 1, h: 1 }, beside: true });
    }
    // The curve of an end shows on one board only.
    const middle = (pts: P[]) => pts.reduce((a, p) => a + p[0], 0) / pts.length;
    return {
      ...whole,
      board: i + 1,
      length: L,
      pieces: whole.pieces.filter((p) => on(middle(p.outer.pts))).map((p) => ({ outer: { ...p.outer, pts: p.outer.pts.map(move) }, holes: p.holes.map((h) => ({ ...h, pts: h.pts.map(move) })) })),
      marks,
      lines: whole.lines.filter((l) => on(middle(l.pts))).map((l) => ({ ...l, pts: l.pts.map(move) })),
      under: whole.under.map((x) => ({ ...x, shapes: x.shapes.filter((p) => on(middle(p))).map((p) => p.map(move)) })).filter((x) => x.shapes.length),
      edges,
      joins: [
        ...whole.joins
          .filter((j) => (j.side === "bottom" ? j.from < to && j.to > from : (j.side === "right") === right))
          .map((j) => (j.side === "bottom" ? { ...j, from: Math.max(from, j.from) - from, to: Math.min(to, j.to) - from } : j)),
        { side: right ? "left" : "right", from: 0, to: D, text: `Joins board ${right ? 1 : 2}` },
      ],
    };
  });
}

// ---------- on the page, in pixels ----------
export const FONT = 12;
const ROW = 26;
/** Between the worktop and its first measuring line, where "Front" and "Joins Worktop B" go. */
const NEAR = 22;
const DOT = 9;
/** The most height a drawing takes up, against the width of the page. */
const TALLEST = 0.8;
const GAP = 3;

/** About how wide a label is. A little generous, so labels never touch. */
export const wide = (s: string) => s.length * FONT * 0.58 + 2;
const size = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });

export interface Label {
  id: FeatureId | null;
  text: string;
  /** Its middle, or its left end when it follows a number. */
  x: number;
  y: number;
  start?: boolean;
  /** Reads bottom to top. */
  turned?: boolean;
  later?: boolean;
}
export interface Dot {
  id: FeatureId;
  n: string;
  x: number;
  y: number;
  later?: boolean;
}
export interface Rule {
  id: FeatureId | null;
  a: P;
  b: P;
  ticks: P[];
  /** Thin lines from the worktop out to the measuring line. */
  from: [P, P][];
}
export interface Sheet {
  w: number;
  h: number;
  /** Pixels for one millimetre. */
  k: number;
  /** The worktop's back left corner. */
  x: number;
  y: number;
  rules: Rule[];
  labels: Label[];
  dots: Dot[];
  /** Thin lines from a label to what it names, when it sits a little way off. */
  leads: { id: FeatureId | null; a: P; b: P }[];
  /** Names and sizes there was no room for at this width. */
  missed: string[];
}

export const boxOfLabel = (l: Label): Rect => {
  const [w, h] = l.turned ? [FONT + 2, wide(l.text)] : [wide(l.text), FONT + 2];
  return { x: l.start ? l.x : l.x - w / 2, y: l.y - h / 2, w, h };
};
export const boxOfDot = (p: Dot): Rect => ({ x: p.x - DOT, y: p.y - DOT, w: DOT * 2, h: DOT * 2 });
export const hits = (a: Rect, b: Rect, gap = 0) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;

/** Lays a drawing out to a width in pixels. Letters stay the same size, so a wider sheet is a roomier one. */
export function sheet(g: Drawing, width: number): Sheet {
  const { length: L, depth: D } = g;
  type Row = { id: FeatureId | null; n: string; stops: number[] };
  const rows: Record<Edge, Row[]> = { top: [], bottom: [], left: [], right: [] };
  for (const m of g.marks) for (const x of m.dims) rows[x.side].push({ id: m.id, n: m.n, stops: x.stops.filter((s, i, all) => !i || s - all[i - 1] > 0.05) });
  // Shortest next to the worktop, so the lines leading out to one row do not cross another.
  for (const r of Object.values(rows)) r.sort((a, b) => a.stops.at(-1)! - b.stops.at(-1)!);
  rows.bottom.push({ id: null, n: "", stops: [0, L] });
  rows.right.push({ id: null, n: "", stops: [0, D] });

  const room = (e: Edge) => NEAR + rows[e].length * ROW + 12;
  const least = Math.max(room("left"), 34);
  const y = room("top");
  // A tall, narrow offcut would run on for pages at full width, so it is drawn smaller, in the middle.
  const k = Math.max(0.02, Math.min((width - least - room("right")) / L, (width * TALLEST) / D));
  const W = L * k;
  const x = Math.max(least, (width - W) / 2 + (least - room("right")) / 2);
  const H = D * k;
  const out: Sheet = { w: width, h: 0, k, x, y, rules: [], labels: [], dots: [], leads: [], missed: [] };
  let low = y + H + room("bottom");

  for (const e of ["top", "bottom", "left", "right"] as const) {
    const flat = e === "top" || e === "bottom";
    const sign = e === "top" || e === "left" ? -1 : 1;
    const edge = e === "top" ? y : e === "bottom" ? y + H : e === "left" ? x : x + W;
    const start = flat ? x : y;
    rows[e].forEach((r, i) => {
      const across = edge + sign * (NEAR + ROW * (i + 1) - 6);
      const at = (s: number): P => (flat ? [start + s * k, across] : [across, start + s * k]);
      const near = (s: number): P => (flat ? [start + s * k, edge + sign * 3] : [edge + sign * 3, start + s * k]);
      out.rules.push({ id: r.id, a: at(r.stops[0]), b: at(r.stops.at(-1)!), ticks: r.stops.map(at), from: r.stops.map((s) => [near(s), at(s)]) });
      // Each number sits over its own stretch, and moves along when the one before it needs the space.
      let end = -Infinity;
      for (let j = 1; j < r.stops.length; j++) {
        const text = size.format(r.stops[j] - r.stops[j - 1]);
        const mid = Math.max(start + ((r.stops[j] + r.stops[j - 1]) / 2) * k, end + GAP + wide(text) / 2);
        end = mid + wide(text) / 2;
        out.labels.push(flat ? { id: r.id, text, x: mid, y: across - 8 } : { id: r.id, text, x: across - 8, y: mid, turned: true });
      }
      if (!r.id) return;
      const first = start + r.stops[0] * k - 16;
      const last = Math.max(end, start + r.stops.at(-1)! * k) + 14;
      out.dots.push(flat ? { id: r.id, n: r.n, x: first, y: across } : { id: r.id, n: r.n, x: across, y: last });
      if (!flat) low = Math.max(low, last + DOT + 4);
    });
  }

  // Words along the edges.
  const taken: Rect[] = [];
  const word = (l: Label) => {
    out.labels.push(l);
    taken.push(boxOfLabel(l));
  };
  for (const j of g.joins) {
    const mid = ((j.from + j.to) / 2) * k;
    word(j.side === "bottom" ? { id: null, text: j.text, x: Math.max(x + wide(j.text) / 2, Math.min(x + W - wide(j.text) / 2, x + mid)), y: y + H + 12 } : { id: null, text: j.text, x: j.side === "left" ? x - 12 : x + W + 12, y: y + mid, turned: true });
  }
  const free = g.joins.filter((j) => j.side === "bottom").sort((a, b) => a.from - b.from);
  const from = free.find((j) => j.from < L * 0.2)?.to ?? 0;
  const to = free.find((j) => j.to > L * 0.8)?.from ?? L;
  const front: Label = { id: null, text: "Front", x: x + ((from + to) / 2) * k, y: y + H + 12 };
  if (!taken.some((b) => hits(b, boxOfLabel(front), GAP))) word(front);
  word({ id: null, text: "Back", x: x + W / 2, y: y - 12 });

  // Numbers and names on the worktop: in the middle of what they name if there is room, or beside it.
  const px = (b: Rect): Rect => ({ x: x + b.x * k, y: y + b.y * k, w: b.w * k, h: b.h * k });
  const solid = g.marks.filter((m) => !m.id || !["edge", "bevel", "angled"].includes(m.id)).map((m) => ({ m, b: px(m.box) }));
  const placed: Rect[] = [];
  const whole: Rect = { x: x + 1, y: y + 1, w: W - 2, h: H - 2 };
  const within = (r: Rect) => r.x >= whole.x && r.y >= whole.y && r.x + r.w <= whole.x + whole.w && r.y + r.h <= whole.y + whole.h;
  for (const m of [...g.marks].sort((a, b) => Number(!!a.beside) - Number(!!b.beside))) {
    const b = px(m.box);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    let done: { r: Rect; text: string } | null = null;
    for (const text of m.text && m.n ? [m.text, ""] : [m.text ?? ""]) {
      const dot = m.n ? DOT * 2 : 0;
      const w = dot + (text ? (dot ? 4 : 0) + wide(text) : 0);
      const h = Math.max(dot, FONT + 2);
      const r = (rx: number, ry: number): Rect => ({ x: rx - w / 2, y: ry - h / 2, w, h });
      if (!m.beside && w + 4 <= b.w && h + 4 <= b.h) {
        const mid = r(cx, cy);
        if (!placed.some((q) => hits(q, mid, GAP))) {
          done = { r: mid, text };
          break;
        }
      }
      const tries: Rect[] = [];
      for (let ring = 0; ring < 9; ring++) {
        const dx = b.w / 2 + w / 2 + 6 + ring * 14;
        const dy = b.h / 2 + h / 2 + 6 + ring * 12;
        tries.push(r(cx + dx, cy), r(cx - dx, cy), r(cx, cy + dy), r(cx, cy - dy), r(cx + dx, cy + dy), r(cx - dx, cy + dy), r(cx + dx, cy - dy), r(cx - dx, cy - dy));
      }
      const ok = tries.find((q) => within(q) && !placed.some((p) => hits(p, q, GAP)) && !solid.some((s) => s.m !== m && hits(s.b, q)));
      if (ok) {
        done = { r: ok, text };
        break;
      }
    }
    if (m.text && !done?.text) out.missed.push(`${m.n} ${m.text}`.trim());
    if (!done) continue;
    placed.push(done.r);
    const { r, text } = done;
    const my = r.y + r.h / 2;
    if (m.n) out.dots.push({ id: m.id!, n: m.n, x: r.x + DOT, y: my, later: m.later });
    if (text) out.labels.push({ id: m.id, text, x: r.x + r.w - wide(text), y: my, start: true, later: m.later });
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    const to: P = [clamp(r.x + r.w / 2, b.x, b.x + b.w), clamp(my, b.y, b.y + b.h)];
    const at: P = [clamp(to[0], r.x, r.x + r.w), clamp(to[1], r.y, r.y + r.h)];
    // A shaped edge is marked along its whole length, so it needs no pointer.
    if (m.id !== "edge" && m.id !== "bevel" && Math.hypot(to[0] - at[0], to[1] - at[1]) > 12) out.leads.push({ id: m.id, a: at, b: to });
  }
  out.h = low;
  return out;
}
