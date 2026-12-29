// What can and cannot be cut. The numbers are the cut-list calculator's.
import { mm } from "./catalogue";
import { SINK_FIT, HOB, TOP_NAME, type Cutout, type Design, type Hole, type TopId } from "./design";
import { allowance, corners, islandClearance, layout, topIds, type Top } from "./layout";
import { longestBoard, planTop, type TopPlan } from "./pricing";

export const FRONT_MIN = 40;
export const BACK_MIN = 40;
export const END_GAP = 50;
export const JOIN_GAP = 50;
export const HOLE_EDGE = 40;
const HOLE_TO_CUTOUT = 20;
const MAX_WALL = 6000;
const TAP_SPACE = 75;
/** Room to stand between the two sides of a U. */
export const WALKWAY = 600;
/** A worktop must carry on this far past the one it meets. */
const PAST_CORNER = 300;
/** The smallest cut-out the workshop makes. */
const CUTOUT_MIN = 200;

export type Target = "sink" | "hob" | `hole-${number}`;
export type Field = "length" | "depth" | "left" | "front" | "back" | "w" | "d";

export interface Issue {
  step: "measure" | "features";
  top: TopId;
  target?: Target;
  field?: Field;
  title: string;
  detail: string;
  /** No board in stock is big enough, so a different thickness may help. */
  noBoard?: boolean;
  fix?: { label: string; design: Design };
}

export const topOf = (d: Design, id: TopId): Top | undefined => layout(d).tops.find((t) => t.id === id);

/** Where along the worktop the in-line joint falls, if it is made in two pieces. */
export function jointAt(plan: TopPlan | undefined): number | null {
  return plan?.ok && plan.pieces.length > 1 ? plan.pieces[0].length : null;
}

const endGap = (end: Top["leftEnd"], met: number) => (met ? met + JOIN_GAP : end === "stops" ? JOIN_GAP : END_GAP);

export interface Room {
  min: number;
  max: number;
  /** Stretches along the worktop that must stay solid. */
  blocks: [number, number][];
}

/** The stretch of worktop a cut-out may use, from its left edge to its right edge. */
export function roomFor(d: Design, top: Top, skip: Target): Room {
  const blocks: [number, number][] = [];
  const j = jointAt(planTop(top.length, top.depth, d.thickness));
  if (j !== null) blocks.push([j - JOIN_GAP, j + JOIN_GAP]);
  const add = (c: Cutout | null, name: Target) => {
    if (c && name !== skip && c.top === top.id) blocks.push([c.left - JOIN_GAP, c.left + c.w + JOIN_GAP]);
  };
  add(d.sink, "sink");
  add(d.hob, "hob");
  return {
    min: endGap(top.leftEnd, top.metLeft),
    max: top.length - endGap(top.rightEnd, top.metRight),
    blocks,
  };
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

export const usualFront = (d: Design, target: "sink" | "hob") =>
  target === "hob" ? HOB.front : d.sink ? SINK_FIT[d.sink.fit].front : 85;

/** Our usual place for a new cut-out: the first worktop with room, in the middle of it. */
export function place(d: Design, target: "sink" | "hob", size: { w: number; d: number; front: number }): Cutout | null {
  const ids = topIds(d);
  const order: TopId[] = target === "sink" ? ["A", "B", "C", "I"] : ["B", "A", "C", "I"];
  for (const id of order.filter((x) => ids.includes(x))) {
    const top = topOf(d, id)!;
    const room = roomFor(d, top, target);
    const left = nearestLeft(room, size.w, (room.min + room.max - size.w) / 2);
    if (left !== null && size.front + size.d + BACK_MIN <= top.depth) return { top: id, w: size.w, d: size.d, left, front: size.front };
  }
  return null;
}

export const tapPoint = (top: Top, s: Cutout) => ({
  u: s.left + s.w / 2,
  v: s.front + s.d + (top.depth - s.front - s.d) / 2,
});

function cutoutIssues(d: Design, target: "sink" | "hob"): Issue[] {
  const c = d[target];
  if (!c) return [];
  const top = topOf(d, c.top);
  const name = target;
  const base = { step: "features" as const, top: c.top, target };
  if (!top)
    return [{ ...base, title: `Your ${name} is on a worktop you removed`, detail: "Choose another worktop for it." }];
  if (c.w < CUTOUT_MIN || c.d < CUTOUT_MIN)
    return [
      { ...base, field: c.w < CUTOUT_MIN ? "w" : "d", title: "That cut-out is too small", detail: `The smallest we make is ${CUTOUT_MIN} × ${CUTOUT_MIN} mm.` },
    ];
  const move = (patch: Partial<Cutout>): Design => ({ ...d, [target]: { ...c, ...patch } });
  const out: Issue[] = [];
  const belfast = target === "sink" && d.sink!.fit === "belfast";
  const usual = usualFront(d, target);
  const back = top.depth - c.front - c.d;
  const roomBehind = (front: number) => top.depth - front - c.d;

  if (!belfast && c.front < FRONT_MIN) {
    const to = roomBehind(usual) >= BACK_MIN ? usual : FRONT_MIN;
    out.push({
      ...base,
      field: "front",
      title: `The ${name} is too close to the front edge`,
      detail: `Leave at least ${FRONT_MIN} mm of wood in front of it.`,
      fix:
        roomBehind(to) >= BACK_MIN
          ? { label: `Move it to ${to} mm${to === usual ? ", our usual distance" : ""}`, design: move({ front: to }) }
          : undefined,
    });
  } else if (back < BACK_MIN) {
    const to = belfast ? 0 : Math.min(usual, top.depth - c.d - BACK_MIN);
    const fits = belfast ? false : to >= FRONT_MIN;
    out.push({
      ...base,
      field: fits ? "front" : "d",
      title: fits ? `The ${name} is too close to the back` : `The ${name} is too deep for this worktop`,
      detail: `Leave at least ${BACK_MIN} mm of wood behind it.`,
      fix: fits ? { label: `Move it to ${mm(to)} mm from the front`, design: move({ front: to }) } : undefined,
    });
  }

  const room = roomFor(d, top, target);
  const right = c.left + c.w;
  const to = nearestLeft(room, c.w, c.left);
  if (to !== c.left) {
    const other = target === "sink" ? "hob" : "sink";
    const o = d[other];
    const nearOther = o && o.top === c.top && c.left < o.left + o.w + JOIN_GAP && right > o.left - JOIN_GAP;
    const nearCorner =
      (c.left < room.min && (top.metLeft || top.leftEnd === "stops")) ||
      (right > room.max && (top.metRight || top.rightEnd === "stops"));
    const nearEnd = c.left < room.min || right > room.max;
    out.push({
      ...base,
      field: to === null ? "w" : "left",
      title:
        to === null
          ? `The ${name} does not fit on ${TOP_NAME[c.top]}`
          : nearOther
            ? `The ${name} is too close to the ${other}`
            : nearCorner
              ? `The ${name} is too close to the corner joint`
              : nearEnd
                ? `The ${name} is too close to the end`
                : `The ${name} is too close to the joint`,
      detail:
        to === null ? "Try another worktop, or a smaller size." : `Leave at least ${JOIN_GAP} mm of wood ${nearCorner || !nearEnd ? "between them" : "at the end"}.`,
      fix: to === null ? undefined : { label: `Move it to ${mm(to)} mm from the left`, design: move({ left: to }) },
    });
  }
  if (target === "sink" && d.sink!.tap && back >= BACK_MIN && back < TAP_SPACE)
    out.push({
      ...base,
      field: "back",
      title: "There is no room for a tap behind the sink",
      detail: `A tap hole needs ${TAP_SPACE} mm behind the sink. You have ${mm(back)} mm.`,
      fix: { label: "Take the tap hole off", design: { ...d, sink: { ...d.sink!, tap: false } } },
    });
  return out;
}

export function holeIssue(d: Design, h: Hole): Issue | null {
  const top = topOf(d, h.top);
  const base = { step: "features" as const, top: h.top, target: `hole-${h.id}` as Target };
  const name = `${h.use === "tap" ? "tap" : "cable"} hole`;
  if (!top) return { ...base, title: `Your ${name} is on a worktop you removed`, detail: "Choose another worktop for it." };
  const r = h.dia / 2;
  const v = top.depth - h.back;
  const clampU = Math.round(Math.min(top.length - r - HOLE_EDGE, Math.max(r + HOLE_EDGE, h.left)));
  const clampB = Math.round(Math.min(top.depth - r - HOLE_EDGE, Math.max(r + HOLE_EDGE, h.back)));
  const move = (p: Partial<Hole>): Design => ({ ...d, holes: d.holes.map((x) => (x.id === h.id ? { ...x, ...p } : x)) });
  if (clampU !== h.left || clampB !== h.back)
    return {
      ...base,
      field: clampU !== h.left ? "left" : "back",
      title: `The ${name} is too close to the edge`,
      detail: `Leave at least ${HOLE_EDGE} mm of wood around it.`,
      fix: { label: "Move it in", design: move({ left: clampU, back: clampB }) },
    };
  for (const name2 of ["sink", "hob"] as const) {
    const c = d[name2];
    if (!c || c.top !== h.top) continue;
    const du = Math.max(c.left - h.left, 0, h.left - c.left - c.w);
    const dv = Math.max(c.front - v, 0, v - c.front - c.d);
    if (Math.hypot(du, dv) < r + HOLE_TO_CUTOUT)
      return { ...base, field: "left", title: `The ${name} is too close to the ${name2}`, detail: `Leave at least ${HOLE_TO_CUTOUT} mm of wood between them.` };
  }
  const j = jointAt(planTop(top.length, top.depth, d.thickness));
  if (j !== null && Math.abs(h.left - j) < r + JOIN_GAP)
    return { ...base, field: "left", title: `The ${name} is too close to the joint`, detail: `Leave at least ${JOIN_GAP} mm of wood between them.` };
  return null;
}

function sizeIssues(d: Design): Issue[] {
  const out: Issue[] = [];
  for (const t of layout(d).tops) {
    const size = d.sizes[t.id];
    const base = { step: "measure" as const, top: t.id };
    const off = allowance(d, t.id);
    const set = (p: Partial<typeof size>): Design => ({ ...d, sizes: { ...d.sizes, [t.id]: { ...size, ...p } } });
    if (size.length > MAX_WALL) {
      out.push({ ...base, field: "length", title: "That is over 6 metres", detail: "Please check this number, or call us on 01727 260688." });
      continue;
    }
    if (size.length - off < 300) {
      out.push({ ...base, field: "length", title: "That is too short", detail: `The shortest worktop we cut is 300 mm, so type at least ${mm(300 + off)} mm.` });
      continue;
    }
    if (size.depth < 200) {
      out.push({ ...base, field: "depth", title: "That is too narrow", detail: "Type at least 200 mm." });
      continue;
    }
    const plan = planTop(t.length, t.depth, d.thickness);
    if (!plan.ok && plan.why === "too-deep")
      out.push({
        ...base,
        field: "depth",
        noBoard: true,
        title: `No ${d.thickness} mm board is this deep`,
        detail: `The deepest ${d.thickness} mm board in stock is ${mm(plan.deepest)} mm. ${d.thickness === 40 ? "" : "Go thicker, or make it narrower."}`.trim(),
        fix: { label: `Make it ${mm(plan.deepest)} mm`, design: set({ depth: plan.deepest }) },
      });
    else if (!plan.ok)
      out.push({
        ...base,
        field: "length",
        noBoard: true,
        title: "This is too long, even in two pieces",
        detail: `The longest board in stock at this depth is ${mm(plan.longest)} mm.`,
        fix: { label: `Shorten it to ${mm(plan.longest)} mm`, design: set({ length: plan.longest + off }) },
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
              ? `Leave at least ${WALKWAY} mm between Worktops B and C, so this wall must be ${mm(need)} mm or more.`
              : `It has to carry on past Worktop B, so this wall must be ${mm(need)} mm or more.`,
          fix: { label: `Make it ${mm(need)} mm`, design: { ...d, sizes: { ...d.sizes, A: { ...A, length: need } } } },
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

/** Worktops longer than one board that still need the customer's yes to a joint. */
export function needsJoin(d: Design): { top: TopId; plan: Extract<TopPlan, { ok: true }>; over: number; longest: number }[] {
  return layout(d).tops.flatMap((t) => {
    const plan = planTop(t.length, t.depth, d.thickness);
    if (!plan.ok || plan.pieces.length < 2 || d.joinOk.includes(t.id)) return [];
    const longest = longestBoard(t.depth, d.thickness);
    return [{ top: t.id, plan, over: t.length - longest, longest }];
  });
}
export function issues(d: Design): Issue[] {
  const holes = d.holes.map((h) => holeIssue(d, h)).filter((x): x is Issue => !!x);
  const sizes = sizeIssues(d);
  return [...sizes, ...(sizes.length ? [] : clashes(d)), ...cutoutIssues(d, "sink"), ...cutoutIssues(d, "hob"), ...holes];
}
