import { BOARDS, FEES, mm, type Board, type Thickness } from "./catalogue";
import { TOP_NAME, SINK_FIT, type Design, type TopId } from "./design";
import { allowance, corners, layout, type Top } from "./layout";

const BLADE = 4;
const MIN_PIECE = 300;

export interface Piece {
  length: number;
  board: Board;
  cut: boolean;
}
export interface Offcut {
  length: number;
  width: number;
}
export type TopPlan =
  | { ok: true; pieces: Piece[]; boards: number; offcuts: Offcut[] }
  | { ok: false; why: "too-long" | "too-deep"; longest: number; deepest: number };

export const stock = (t: Thickness) => BOARDS.filter((b) => b.inStock && b.thickness === t);

function bestBoard(length: number, depth: number, t: Thickness): Board | null {
  const cost = (b: Board) => b.price + (b.length === length && b.width === depth ? 0 : FEES.nextCut);
  const fits = stock(t).filter((b) => b.length >= length && b.width >= depth);
  return fits.sort((a, b) => cost(a) - cost(b) || a.length * a.width - b.length * b.width)[0] ?? null;
}

export function longestBoard(depth: number, t: Thickness): number {
  return Math.max(0, ...stock(t).filter((b) => b.width >= depth).map((b) => b.length));
}

export function planTop(length: number, depth: number, t: Thickness): TopPlan {
  const longest = longestBoard(depth, t);
  const deepest = Math.max(0, ...stock(t).map((b) => b.width));
  if (!longest) return { ok: false, why: "too-deep", longest, deepest };
  const piece = (len: number): Piece | null => {
    const board = bestBoard(len, depth, t);
    return board && { length: len, board, cut: board.length !== len || board.width !== depth };
  };
  const done = (pieces: Piece[]): TopPlan => ({
    ok: true,
    pieces,
    boards: pieces.reduce((a, p) => a + p.board.price, 0),
    offcuts: pieces.flatMap((p) => {
      const end = p.board.length - p.length - BLADE;
      const side = p.board.width - depth - BLADE;
      const all: Offcut[] = [];
      if (end >= 100) all.push({ length: end, width: p.board.width });
      if (side >= 100) all.push({ length: p.length, width: side });
      return all;
    }),
  });
  if (length <= longest) return done([piece(length)!]);

  // Two pieces: the first is a whole board, the second is what is left. Cheapest pair wins.
  let best: { pieces: Piece[]; cost: number } | null = null;
  const firsts = new Set(stock(t).filter((b) => b.width >= depth).map((b) => b.length));
  for (const first of firsts) {
    const rest = length - first;
    if (rest < MIN_PIECE || rest > longest) continue;
    const pieces = [piece(first)!, piece(rest)!];
    const cost = pieces.reduce((a, p) => a + p.board.price + (p.cut ? FEES.nextCut : 0), 0);
    if (!best || cost < best.cost) best = { pieces, cost };
  }
  return best ? done(best.pieces) : { ok: false, why: "too-long", longest, deepest };
}

export interface Line {
  label: string;
  price: number;
}
export interface Group {
  id: TopId | "finish";
  title: string;
  /** The boards, shown beside the title. */
  price: number | null;
  size?: string;
  lines: Line[];
}
export interface Quote {
  groups: Group[];
  total: number;
  boards: number;
  offcuts: Offcut[];
  plans: Partial<Record<TopId, TopPlan>>;
}

/** Edges you can see and touch, in millimetres. */
export function openEdge(t: Top): number {
  const front = t.length - t.metLeft - t.metRight;
  if (t.id === "I") return 2 * (t.length + t.depth);
  return front + (t.leftEnd === "open" ? t.depth : 0) + (t.rightEnd === "open" ? t.depth : 0);
}

/** Front corners that can be rounded. */
export const openCorners = (t: Top) =>
  t.id === "I" ? 4 : (t.leftEnd === "open" ? 1 : 0) + (t.rightEnd === "open" ? 1 : 0);

export function upstandLengths(d: Design): number {
  const runs = layout(d)
    .tops.filter((t) => t.id !== "I")
    .map((t) => (t.leftEnd === "stops" || t.rightEnd === "stops" ? t.length + d.sizes.A.depth : t.length));
  return runs.reduce((a, r) => a + Math.ceil(r / 3000), 0);
}

export function quote(d: Design): Quote {
  const { tops } = layout(d);
  const groups: Group[] = [];
  const plans: Quote["plans"] = {};
  const offcuts: Offcut[] = [];
  let cuts = 0;
  let boards = 0;

  for (const t of tops) {
    const plan = planTop(t.length, t.depth, d.thickness);
    plans[t.id] = plan;
    const lines: Line[] = [];
    if (plan.ok) {
      boards += plan.boards;
      offcuts.push(...plan.offcuts);
      let fee = 0;
      for (const p of plan.pieces) if (p.cut) fee += cuts++ === 0 ? FEES.firstCut : FEES.nextCut;
      if (fee) lines.push({ label: "Cut to size", price: fee });
      if (plan.pieces.length > 1) lines.push({ label: "Joint, to make one long worktop", price: FEES.joint });
    }
    if (d.sink?.top === t.id) {
      lines.push({ label: `Sink cut-out, ${SINK_FIT[d.sink.fit].label.toLowerCase()}`, price: FEES.sinkCutout });
      if (d.sink.tap) lines.push({ label: "Tap hole, 35 mm", price: FEES.hole });
    }
    if (d.hob?.top === t.id) lines.push({ label: "Hob cut-out", price: FEES.hobCutout });
    for (const h of d.holes)
      if (h.top === t.id) lines.push({ label: `${h.use === "tap" ? "Tap" : "Cable"} hole, ${h.dia} mm`, price: FEES.hole });
    if (d.rounded.tops.includes(t.id) && openCorners(t)) {
      const n = openCorners(t);
      lines.push({ label: `${n} rounded ${n === 1 ? "corner" : "corners"}, ${d.rounded.radius} mm`, price: n * FEES.roundedCorner });
    }
    groups.push({
      id: t.id,
      title: TOP_NAME[t.id],
      price: plan.ok ? plan.boards : null,
      size: `${mm(t.length)} × ${mm(t.depth)} mm`,
      lines,
    });
  }

  const finish: Line[] = [];
  const n = corners(d.shape);
  if (d.cornerJoint && n) finish.push({ label: n === 1 ? "Corner joint, A to B" : "2 corner joints", price: n * FEES.joint });
  if (d.upstands) {
    const k = upstandLengths(d);
    finish.push({ label: `Upstands, ${k} × 3 m`, price: k * FEES.upstand3m });
  }
  if (d.edge !== "square") {
    const m = tops.reduce((a, t) => a + openEdge(t), 0) / 1000;
    finish.push({ label: `Edge profile, ${EDGE_LABEL[d.edge].toLowerCase()}, ${m.toFixed(1)} m`, price: Math.round(m * FEES.edgePerMetre) });
  }
  if (d.oil) {
    const m = tops.reduce((a, t) => a + t.length, 0) / 1000;
    finish.push({ label: "3-coat oiling", price: Math.round(m * FEES.oilPerMetre) });
  }
  if (d.offcutPieces && offcuts.length) finish.push({ label: "Chopping boards from your offcut", price: FEES.offcutPiece });
  if (finish.length) groups.push({ id: "finish", title: "Finishing", price: null, lines: finish });

  const total = groups.reduce((a, g) => a + (g.price ?? 0) + g.lines.reduce((b, l) => b + l.price, 0), 0);
  offcuts.sort((a, b) => b.length * b.width - a.length * a.width);
  return { groups, total, boards, offcuts, plans };
}

export const EDGE_LABEL = { square: "Square", pencil: "Pencil round, 3 mm", round: "Rounded, 6 mm" } as const;

export interface Saving {
  top: TopId;
  saves: number;
  length: number;
  depth: number;
  design: Design;
}

/** A slightly smaller worktop that matches a cheaper stock board. */
export function bestSaving(d: Design): Saving | null {
  const now = quote(d);
  let best: Saving | null = null;
  for (const t of layout(d).tops) {
    for (const b of stock(d.thickness)) {
      const length = b.length <= t.length && t.length - b.length <= 100 ? b.length : t.length;
      const depth = b.width <= t.depth && t.depth - b.width <= 30 ? b.width : t.depth;
      if (length === t.length && depth === t.depth) continue;
      const sizes = { ...d.sizes, [t.id]: { length: length + allowance(d, t.id), depth } };
      const design = { ...d, sizes };
      const q = quote(design);
      if (Object.values(q.plans).some((p) => !p.ok)) continue;
      const saves = now.total - q.total;
      if (saves >= 1000 && (!best || saves > best.saves)) best = { top: t.id, saves, length, depth, design };
    }
  }
  return best;
}
