// What can and cannot be cut. Cut-out rules and their wording are the live builder's.
import { mm, productOf, thicknesses } from "./catalogue";
import { offcutDesign, offcutsOf, pickedBoard, stuffOf, topName, USUAL_FRONT, HOB_SIZE, withBoard, withFeature, withOffcut, type Box, type Design, type FeatureId, type Features, type Hole, type SinkTap, type TopId } from "./design";
import { allowance, corners, islandClearance, layout, type Top } from "./layout";
import { MOST_ANGLES } from "./features";
import { biggest, fit, mostLeft, OFFCUT_MIN } from "./offcuts";
import { cutsOf, longestBoard, planOf, type TopPlan } from "./pricing";

/** The live builder's least distances from a cut-out to the edge of the worktop. */
export const END_GAP = 100;
export const EDGE_GAP = 50;
export const CUTOUT_MIN = 50;
export const HOLE_EDGE = 10;
export const HOLE_MIN = 20;
export const HOLE_MAX = 100;
export const IRREGULAR_MIN = 22;
export const ELLIPSE_MIN = 100;
export const RADIUS_MIN = 5;
export const SINK_RADIUS_MIN = 5;
/** Live does not know about these: from the calculator. */
export const JOIN_GAP = 50;
const MAX_WALL = 6000;
/** The smallest worktop. In a kitchen it has to be worth fitting. On its own, live cuts them down to 20mm. */
export const least = (d: Pick<Design, "shape">) => (d.shape === "single" ? { length: OFFCUT_MIN, depth: OFFCUT_MIN } : { length: 300, depth: 200 });
/** Room to stand between the two sides of a U. */
export const WALKWAY = 600;
/** A worktop must carry on this far past the one it meets. */
const PAST_CORNER = 300;

export type Field = "length" | "depth" | "left" | "back" | "w" | "d" | "dia" | "radius" | "groove" | "tap-left" | "tap-back" | "tap-dia";

export interface Issue {
  step: "measure" | "features";
  top: TopId;
  /** The offcut it is about, when it is not about the worktop itself. */
  offcut?: number;
  target?: FeatureId;
  /** Which hole or cut, when there can be several. */
  item?: number;
  field?: Field;
  title: string;
  detail?: string;
  /** No board in stock is big enough, so a different thickness may help. */
  noBoard?: boolean;
  fix?: { label: string; design: Design };
}

export const topOf = (d: Design, id: TopId): Top | undefined => layout(d).tops.find((t) => t.id === id);

/** Where along the worktop the in-line joint falls, if it is made in two pieces. */
export function jointAt(plan: TopPlan | undefined): number | null {
  return plan?.ok && plan.pieces.length > 1 ? plan.pieces[0].length : null;
}

const endGap = (met: number) => (met ? met + JOIN_GAP : END_GAP);

/** The sink or hob on a worktop, or null when there is nothing to draw yet. */
export function boxOf(d: Design, top: Top, what: "sink" | "hob"): Box | null {
  const f = d.features[top.id];
  if (what === "hob") return f.hob;
  const s = f.sink;
  if (!s || !s.fit || !(s.own || s.model)) return null;
  return s.fit === "belfast" ? { ...s, back: top.depth - s.d } : s;
}

export interface Room {
  min: number;
  max: number;
  /** Stretches along the worktop that must stay solid. */
  blocks: [number, number][];
}

/** The stretch of worktop a cut-out may use, from its left edge to its right edge. */
export function roomFor(d: Design, top: Top, skip: "sink" | "hob"): Room {
  const blocks: [number, number][] = [];
  const j = jointAt(planOf(d, top));
  if (j !== null) blocks.push([j - JOIN_GAP, j + JOIN_GAP]);
  const other = boxOf(d, top, skip === "sink" ? "hob" : "sink");
  if (other) blocks.push([other.left - JOIN_GAP, other.left + other.w + JOIN_GAP]);
  return { min: endGap(top.metLeft), max: top.length - endGap(top.metRight), blocks };
}

/** The nearest left edge that works, or null when it cannot fit. */
export function nearestLeft(room: Room, w: number, want: number): number | null {
  const lo = Math.ceil(room.min);
  const hi = Math.floor(room.max - w);
  if (hi < lo) return null;
  const ok = (x: number) => x >= lo && x <= hi && room.blocks.every(([a, b]) => x + w <= a || x >= b);
  const tries = [Math.min(hi, Math.max(lo, Math.round(want))), lo, hi];
  for (const [a, b] of room.blocks) tries.push(Math.floor(a - w), Math.ceil(b));
  return tries.filter(ok).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0] ?? null;
}

/** Our usual place for a new cut-out on this worktop, or null when it does not fit. */
export function place(d: Design, id: TopId, what: "sink" | "hob", size: { w: number; d: number; front: number }): Box | null {
  const top = topOf(d, id);
  if (!top) return null;
  const room = roomFor(d, top, what);
  const left = nearestLeft(room, size.w, (room.min + room.max - size.w) / 2);
  const back = size.front ? Math.max(EDGE_GAP, top.depth - size.front - size.d) : top.depth - size.d;
  if (left === null || back < EDGE_GAP || (size.front && top.depth - back - size.d < EDGE_GAP)) return null;
  return { left, back, w: size.w, d: size.d };
}

/** Where the sink's tap goes: halfway between the sink and the back when it is centred. */
export const tapPoint = (sink: Box, tap: SinkTap) => (tap.center || tap.later ? { left: sink.left + sink.w / 2, back: sink.back / 2 } : { left: tap.left, back: tap.back });

function cutoutIssues(d: Design, top: Top, what: "sink" | "hob"): Issue[] {
  const f = d.features[top.id];
  const c = boxOf(d, top, what);
  if (!c || f[what]!.later) return [];
  const Name = what === "sink" ? "Sink cutout" : "Hob cutout";
  const base = { step: "features" as const, top: top.id, target: what as FeatureId };
  const move = (patch: Partial<Box>): Design => withFeature(d, top.id, what, { ...f[what]!, ...patch } as never);
  if (c.w < CUTOUT_MIN || c.d < CUTOUT_MIN) {
    const field = c.w < CUTOUT_MIN ? "w" : "d";
    return [{ ...base, field, title: `${Name}: ${field === "w" ? "length" : "width"} must be at least ${CUTOUT_MIN}mm` }];
  }
  const out: Issue[] = [];
  const belfast = what === "sink" && f.sink!.fit === "belfast";
  const usualFront = what === "hob" ? HOB_SIZE.front : USUAL_FRONT[f.sink!.fit!];
  const front = top.depth - c.back - c.d;
  const most = top.depth - c.d - EDGE_GAP;
  const usual = Math.max(EDGE_GAP, Math.min(most, top.depth - usualFront - c.d));
  if (belfast ? c.back < EDGE_GAP : most < EDGE_GAP)
    out.push({ ...base, field: "d", title: `${Name}: reduce its width to keep ${EDGE_GAP}mm clearance from the ${belfast ? "top edge" : "top and bottom edges"}` });
  else if (!belfast && c.back < EDGE_GAP)
    out.push({ ...base, field: "back", title: `${Name}: must sit at least ${EDGE_GAP}mm from the top edge`, fix: { label: `Move it to ${mm(usual)}mm from the back`, design: move({ back: usual }) } });
  else if (!belfast && front < EDGE_GAP)
    out.push({
      ...base,
      field: "back",
      title: `${Name}: move it up or reduce its width to keep ${EDGE_GAP}mm clearance from the bottom edge`,
      fix: { label: `Move it to ${mm(usual)}mm from the back`, design: move({ back: usual }) },
    });

  const room = roomFor(d, top, what);
  const right = c.left + c.w;
  const to = nearestLeft(room, c.w, c.left);
  if (to !== c.left) {
    const other = what === "sink" ? "hob" : "sink";
    const o = boxOf(d, top, other);
    const gap = (met: number, side: string) => (met ? `${JOIN_GAP}mm from the corner joint` : `${END_GAP}mm from the ${side} edge`);
    const title =
      o && c.left < o.left + o.w && right > o.left
        ? `${Name} overlaps ${other} cutout, move them further apart`
        : o && c.left < o.left + o.w + JOIN_GAP && right > o.left - JOIN_GAP
          ? `${Name}: must sit at least ${JOIN_GAP}mm from the ${other} cutout`
          : c.left < room.min
            ? `${Name}: must sit at least ${gap(top.metLeft, "left")}`
            : right > room.max
              ? top.metRight
                ? `${Name}: must sit at least ${gap(top.metRight, "right")}`
                : `${Name}: move it left or reduce its length to keep ${END_GAP}mm clearance from the right edge`
              : `${Name}: must sit at least ${JOIN_GAP}mm from the joint`;
    out.push({
      ...base,
      field: to === null ? "w" : "left",
      title,
      detail: to === null ? d.shape === "single" ? "It does not fit on this worktop. Try a smaller size." : `It does not fit on ${topName(d, top.id)}. Try another worktop, or a smaller size.` : undefined,
      fix: to === null ? undefined : { label: `Move it to ${mm(to)}mm from the left`, design: move({ left: to }) },
    });
  }

  if (what === "sink") {
    const s = f.sink!;
    if (s.own && s.fit !== "over" && s.radius < SINK_RADIUS_MIN) out.push({ ...base, field: "radius", title: `Sink cutout: corner radius must be at least ${SINK_RADIUS_MIN}mm` });
    const groove = (side: "left" | "right", long: number | null) => {
      if (!long || (side === "left" ? c.left - long : top.length - right - long) >= END_GAP) return;
      out.push({ ...base, field: "groove", title: `Sink drainage groove (${side}): reposition the sink or shorten the groove to keep ${END_GAP}mm clearance from the ${side} edge` });
    };
    groove("left", s.grooveLeft);
    groove("right", s.grooveRight);
    if (s.tap && !s.tap.later) {
      const p = tapPoint(c, s.tap);
      const r = s.tap.dia / 2;
      if (s.tap.dia < HOLE_MIN || s.tap.dia > HOLE_MAX) out.push({ ...base, field: "tap-dia", title: `Sink tap hole: diameter must be between ${HOLE_MIN}mm and ${HOLE_MAX}mm` });
      else if (p.left < HOLE_EDGE || p.left > top.length - HOLE_EDGE || p.back < Math.max(HOLE_EDGE, r) || p.back > top.depth - Math.max(HOLE_EDGE, r))
        out.push({ ...base, field: "tap-back", title: `Sink tap hole: must sit at least ${HOLE_EDGE}mm from the edge` });
      else if (p.left + r > c.left && p.left - r < right && p.back + r > c.back && p.back - r < c.back + c.d)
        out.push({ ...base, field: "tap-back", title: "Sink tap hole overlaps sink cutout, move them further apart" });
    }
  }
  return out;
}

const boxHitsHole = (b: Box, h: { left: number; back: number }, r: number) =>
  Math.hypot(Math.max(b.left - h.left, 0, h.left - b.left - b.w), Math.max(b.back - h.back, 0, h.back - b.back - b.d)) < r;

function holeIssue(d: Design, top: Top, h: Hole, n: number): Issue | null {
  if (h.later) return null;
  const base = { step: "features" as const, top: top.id, target: "holes" as FeatureId, item: h.id };
  const r = h.dia / 2;
  if (h.dia < HOLE_MIN || h.dia > HOLE_MAX) return { ...base, field: "dia", title: `Hole ${n}: diameter must be between ${HOLE_MIN}mm and ${HOLE_MAX}mm` };
  const badLeft = h.left < HOLE_EDGE || h.left > top.length - HOLE_EDGE;
  if (badLeft || h.back < HOLE_EDGE || h.back > top.depth - HOLE_EDGE) return { ...base, field: badLeft ? "left" : "back", title: `Hole ${n}: must sit at least ${HOLE_EDGE}mm from the edge` };
  if (h.left < r || h.left > top.length - r) return { ...base, field: "left", title: `Hole ${n}: move it or reduce the diameter so it stays within the piece's length` };
  if (h.back < r || h.back > top.depth - r) return { ...base, field: "back", title: `Hole ${n}: move it or reduce the diameter so it stays within the piece's width` };
  for (const what of ["sink", "hob"] as const) {
    const b = boxOf(d, top, what);
    if (b && boxHitsHole(b, h, r)) return { ...base, field: "left", title: `Hole ${n} overlaps ${what} cutout, move them further apart` };
  }
  // Said once for each pair, with the later hole.
  const all = d.features[top.id].holes!.items;
  const under = all.slice(0, n - 1).findIndex((x) => !x.later && Math.hypot(x.left - h.left, x.back - h.back) < r + x.dia / 2);
  if (under >= 0) return { ...base, field: "left", title: `Hole ${under + 1} and Hole ${n}: these two holes overlap, move them further apart` };
  const j = jointAt(planOf(d, top));
  if (j !== null && Math.abs(h.left - j) < r + JOIN_GAP) return { ...base, field: "left", title: `Hole ${n}: must sit at least ${JOIN_GAP}mm from the joint` };
  return null;
}

function shapeIssues(d: Design, top: Top): Issue[] {
  const f = d.features[top.id];
  const out: Issue[] = [];
  const base = { step: "features" as const, top: top.id };
  const half = Math.floor(top.depth / 2);
  // Live lets two deep ends run past each other on a short piece. Nobody could cut that.
  const along = (ends: number) => (top.length / ends < half ? { most: Math.floor(top.length / ends), why: ends > 1 ? "half the length" : "the length" } : { most: half, why: "half the width" });
  if (f.ellipse?.ends.length) {
    for (const end of f.ellipse.ends)
      if (f.radius?.corners.some((c) => c.endsWith(end)))
        out.push({ ...base, target: "ellipse", title: `Ellipse end and radius corner can't both be applied to the ${end} end` });
    const { most, why } = along(f.ellipse.ends.length);
    if (!f.ellipse.later && most < ELLIPSE_MIN) out.push({ ...base, target: "ellipse", field: "depth", title: `Ellipse end: this piece is too small. The depth must be at least ${ELLIPSE_MIN}mm, and no more than ${why}` });
    else if (!f.ellipse.later && (f.ellipse.depth < ELLIPSE_MIN || f.ellipse.depth > most))
      out.push({ ...base, target: "ellipse", field: "depth", title: `Ellipse end: depth must be ${most > ELLIPSE_MIN ? `between ${ELLIPSE_MIN}mm and ` : ""}${most}mm (${why})` });
  }
  if (f.radius && !f.radius.later)
    for (const c of f.radius.corners) {
      const r = f.radius.r[c];
      const { most, why } = along(f.radius.corners.some((x) => x !== c && x.split("-")[0] === c.split("-")[0]) ? 2 : 1);
      if (r !== undefined && (r < RADIUS_MIN || r > most)) {
        out.push({ ...base, target: "radius", field: "radius", title: `Radius corner: radius must be between ${RADIUS_MIN}mm and ${most}mm (${why})` });
        break;
      }
    }
  const seam = f.irregular ? jointAt(planOf(d, top)) : null;
  f.irregular?.items.forEach((c, i) => {
    if (c.later) return;
    const it = { ...base, target: "irregular" as FeatureId, item: c.id };
    const n = i + 1;
    if (c.shape === "circle" ? c.r < IRREGULAR_MIN : c.w < IRREGULAR_MIN || c.d < IRREGULAR_MIN) {
      out.push({ ...it, field: c.shape === "circle" ? "radius" : c.w < IRREGULAR_MIN ? "w" : "d", title: `Cut-out ${n}: ${c.shape === "circle" ? "radius" : "length and width"} must be at least ${IRREGULAR_MIN}mm` });
      return;
    }
    const b: Box = c.shape === "circle" ? { left: c.left - c.r, back: c.back - c.r, w: c.r * 2, d: c.r * 2 } : c;
    const wide = c.shape === "circle" ? c.left > top.length : c.left + c.w > top.length;
    const deep = c.shape === "circle" ? c.back > top.depth : c.back + c.d > top.depth;
    if (wide || deep) out.push({ ...it, field: wide ? "left" : "back", title: `Cut-out ${n}: move it or reduce its size so it stays within the piece's ${wide ? "length" : "width"}` });
    if (seam !== null && b.left < seam + JOIN_GAP && b.left + b.w > seam - JOIN_GAP) out.push({ ...it, field: "left", title: `Cut-out ${n}: must sit at least ${JOIN_GAP}mm from the joint` });
    for (const what of ["sink", "hob"] as const) {
      const o = boxOf(d, top, what);
      if (o && b.left < o.left + o.w && b.left + b.w > o.left && b.back < o.back + o.d && b.back + b.d > o.back)
        out.push({ ...it, field: "left", title: `${what === "sink" ? "Sink" : "Hob"} cutout overlaps irregular cut ${n}, move them further apart` });
    }
  });
  if ((f.angled?.items.length ?? 0) > MOST_ANGLES) out.push({ ...base, target: "angled", title: `Angled cut: only ${MOST_ANGLES} cuts are allowed` });
  f.angled?.items.forEach((a, i) => {
    if (a.later || !a.edge) return;
    const most = (a.edge === "left" || a.edge === "right" ? top.length : top.depth) - 1;
    if (a.depth > most) out.push({ ...base, target: "angled", item: a.id, field: "depth", title: `Angle cut ${i + 1}: depth must be between 1mm and ${mm(most)}mm` });
  });
  return out;
}

/** True when every choice this feature needs has been made. Live turns its button on then. */
export function ready(f: Features, id: FeatureId, joined = false): boolean {
  switch (id) {
    case "cut":
      return true;
    case "bevel":
      return !!f.bevel?.sides.length;
    case "edge":
      return !!f.edge?.profile && f.edge.sides.length > 0;
    case "oil":
      return !!f.oil?.coats;
    case "bar":
      return !!f.bar?.brackets;
    case "ellipse":
      return !!f.ellipse?.ends.length;
    case "radius":
      return !!f.radius?.corners.length && (f.radius.later || f.radius.corners.every((c) => f.radius!.r[c] !== undefined));
    case "hob":
      return !!f.hob;
    case "sink":
      return !!f.sink?.fit && (f.sink.own || !!f.sink.model);
    case "holes":
      return !!f.holes?.items.length;
    case "joints":
      // Two boards that make one worktop are joined already. Joining it to another worktop is extra.
      return (joined && !f.joints?.type) || (!!f.joints?.type && f.joints.spots.length > 0);
    case "irregular":
      return !!f.irregular?.items.length;
    case "angled":
      return !!f.angled?.items.length && f.angled.items.every((a) => a.later || (!!a.edge && !!a.corner && a.depth >= 1));
  }
}

function sizeIssues(d: Design): Issue[] {
  const out: Issue[] = [];
  // An offcut's size is checked with the board it comes from.
  if (d.offcut) return out;
  const min = least(d);
  for (const t of layout(d).tops) {
    const size = d.sizes[t.id];
    const base = { step: "measure" as const, top: t.id };
    const off = allowance(d, t.id);
    const set = (p: Partial<typeof size>): Design => ({ ...d, sizes: { ...d.sizes, [t.id]: { ...size, ...p } } });
    if (size.length > MAX_WALL) {
      out.push({ ...base, field: "length", title: "That is over 6 metres", detail: "Please check this number, or call us on 01727 260688." });
      continue;
    }
    if (size.length - off < min.length) {
      out.push({ ...base, field: "length", title: "That is too short", detail: `The shortest worktop we cut is ${min.length}mm, so type at least ${mm(min.length + off)}mm.` });
      continue;
    }
    if (size.depth < min.depth) {
      out.push({ ...base, field: "depth", title: "That is too narrow", detail: `Type at least ${min.depth}mm.` });
      continue;
    }
    const picked = pickedBoard(d, t.id);
    if (picked && (t.length > picked.length || t.depth > picked.width)) {
      const long = t.length > picked.length;
      const other = planOf(withBoard(d, t.id, null), t);
      out.push({
        ...base,
        field: long ? "length" : "depth",
        title: long
          ? `Cut to size: length (${t.length}mm) exceeds the stock board's length (${picked.length}mm)`
          : `Cut to size: width (${t.depth}mm) exceeds the stock board's width (${picked.width}mm)`,
        fix: other.ok && !offcutsOf(d, t.id).length ? { label: other.pieces.length > 1 ? "Make it from two boards" : "Use a bigger board", design: withBoard(d, t.id, null) } : undefined,
      });
      continue;
    }
    const plan = planOf(d, t);
    const { product, thickness } = stuffOf(d, t.id);
    if (!plan.ok && plan.why === "too-deep")
      out.push({
        ...base,
        field: "depth",
        noBoard: true,
        title: `No ${thickness}mm board is this wide`,
        detail: `The widest ${thickness}mm board in stock is ${mm(plan.deepest)}mm. ${thicknesses(productOf(product)).some((x) => x > thickness) ? "Go thicker, or make it narrower." : ""}`.trim(),
        fix: { label: `Make it ${mm(plan.deepest)}mm`, design: set({ depth: plan.deepest }) },
      });
    else if (!plan.ok)
      out.push({
        ...base,
        field: "length",
        noBoard: true,
        title: "This is too long, even in two pieces",
        detail: `The longest board in stock at this width is ${mm(plan.longest)}mm.`,
        fix: { label: `Shorten it to ${mm(plan.longest)}mm`, design: set({ length: plan.longest + off }) },
      });
  }
  return out;
}

/** Worktops that run into each other. */
function clashes(d: Design): Issue[] {
  const { A, B, C } = d.sizes;
  if (corners(d.shape)) {
    const need = d.shape === "u" ? B.depth + C.depth + WALKWAY : B.depth + PAST_CORNER;
    if (A.length < need)
      return [
        {
          step: "measure",
          top: "A",
          field: "length",
          title: d.shape === "u" ? "There is no room to stand in this U" : "Worktop A is too short for a corner",
          detail:
            d.shape === "u"
              ? `Leave at least ${WALKWAY}mm between Worktops B and C, so this wall must be ${mm(need)}mm or more.`
              : `It has to carry on past Worktop B, so this wall must be ${mm(need)}mm or more.`,
          fix: { label: `Make it ${mm(need)}mm`, design: { ...d, sizes: { ...d.sizes, A: { ...A, length: need } } } },
        },
      ];
  }
  const gap = islandClearance(layout(d));
  if (gap === null || gap > 0) return [];
  const home = { ...d, islandAt: null };
  const moves = (islandClearance(layout(home)) ?? 0) >= WALKWAY;
  return [
    {
      step: "measure",
      top: "I",
      title: "The island runs into another worktop",
      detail: moves ? "Drag it clear, or move it back to the middle." : "This kitchen is too small for an island this size.",
      fix: moves ? { label: "Move it to the middle", design: home } : { label: "Take the island off", design: { ...d, island: false } },
    },
  ];
}

/** The offcuts kept from one worktop: whether they fit on the board together, in live's words. */
function offcutIssues(d: Design, t: Top): Issue[] {
  const all = offcutsOf(d, t.id);
  if (!all.length) return [];
  const base = { step: "features" as const, top: t.id, target: "cut" as FeatureId };
  const small = all.findIndex((o) => o.length < OFFCUT_MIN || o.width < OFFCUT_MIN);
  const cuts = cutsOf(planOf(d, t), t);
  const { bad } = fit(cuts, all);
  if (bad) {
    const most = mostLeft(cuts);
    const shared = cuts.some((c) => c.also?.length);
    const each = shared ? biggest(cuts).slice(0, 1).map((b) => `the biggest left is ${b.length} × ${b.width}mm`).join("") : [most.length >= OFFCUT_MIN && `max ${most.length}mm long at full width`, most.width >= OFFCUT_MIN && `max ${most.width}mm wide at full length`].filter(Boolean).join(", or ");
    return [
      {
        ...base,
        item: all[bad.at].id,
        title: bad.alone
          ? `Offcut ${bad.at + 1}: doesn't fit in the material remaining from the stock board after this cut${each ? ` (${each})` : ""}`
          : `Offcut ${bad.at + 1}: doesn't fit in the material left after the main cut and the earlier kept offcuts. Make it smaller, remove it, or decline an earlier offcut`,
      },
    ];
  }
  if (small >= 0) return [{ ...base, item: all[small].id, title: `Offcut ${small + 1}: length and width must be at least ${OFFCUT_MIN}mm` }];
  // Anything wrong with a feature on an offcut, named the way live does.
  return all.flatMap((o, i) =>
    issues(offcutDesign(d, t.id, o.id)!).map((x) => ({
      ...x,
      top: t.id,
      offcut: o.id,
      title: `Offcut ${i + 1}: ${x.title}`,
      fix: x.fix && { label: x.fix.label, design: withOffcut(d, t.id, o.id, x.fix.design.features.A) },
    })),
  );
}

/** Worktops longer than one board that still need the customer's yes to a joint. */
export function needsJoin(d: Design): { top: TopId; plan: Extract<TopPlan, { ok: true }>; over: number; longest: number }[] {
  return layout(d).tops.flatMap((t) => {
    const plan = planOf(d, t);
    if (!plan.ok || plan.pieces.length < 2 || d.joinOk.includes(t.id)) return [];
    const longest = longestBoard(t.depth, stuffOf(d, t.id));
    return [{ top: t.id, plan, over: t.length - longest, longest }];
  });
}

export function issues(d: Design): Issue[] {
  const sizes = sizeIssues(d);
  return [
    ...sizes,
    ...(sizes.length ? [] : clashes(d)),
    ...layout(d).tops.flatMap((t) => [
      ...cutoutIssues(d, t, "hob"),
      ...cutoutIssues(d, t, "sink"),
      ...(d.features[t.id].holes?.items ?? []).map((h, i) => holeIssue(d, t, h, i + 1)).filter((x): x is Issue => !!x),
      ...shapeIssues(d, t),
      ...(sizes.some((i) => i.top === t.id) ? [] : offcutIssues(d, t)),
    ]),
  ];
}
