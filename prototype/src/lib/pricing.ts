import { FEES, productOf, sizeName, worktopName, type Board } from "./catalogue";
import { isHeld, joinType, offcutDesign, offcutsOf, pickedBoard, stuffOf, topName, withBoard, withFeature, withShare, type Design, type FeatureId, type OffcutPiece, type Stuff, type TopId } from "./design";
import { CORNER_NAME, CORNERS, EDGE, FIT_NAME, JOINT_NAME, modelOf, OIL_NAME, SIDE_NAME, SIDES, SPOT_NAME, SPOTS, TOOL } from "./features";
import { allowance, layout, type Top } from "./layout";
import { asTheyAre, fit, type Cut } from "./offcuts";
import { COVER_NAME, stripGroups } from "./strips";

const MIN_PIECE = 300;

export interface Piece {
  length: number;
  board: Board;
  /** How many cuts it takes: none, one, or two when both sides are cut. */
  cuts: number;
}
export interface Offcut {
  length: number;
  width: number;
}
/** Worktops that come from one board, because that costs less than a board each. The first is cut from the corner of it. */
export interface Share {
  tops: { id: TopId; length: number; width: number }[];
  /** Against a board each. */
  saves: number;
}
export type TopPlan =
  | { ok: true; pieces: Piece[]; boards: number; offcuts: Offcut[]; /** Set when one board makes several worktops. */ share?: Share }
  | { ok: false; why: "too-long" | "too-deep"; longest: number; deepest: number };

export const stock = (m: Stuff) => productOf(m.product).boards.filter((b) => b.inStock && b.thickness === m.thickness);
/** Laminate is sold as whole boards. The customer's fitter cuts it, so we charge for no cutting. */
export const wholeBoards = (m: Stuff) => productOf(m.product).kind === "laminate";

const cutsFor = (b: Board, length: number, depth: number) => (b.length !== length ? 1 : 0) + (b.width !== depth ? 1 : 0);

/** What cutting costs on live: £17.95 for the first cut on a board, then £12.50 for each one after. */
const cutCost = (cuts: number) => (cuts ? FEES.firstCut + (cuts - 1) * FEES.nextCut : 0);

function bestBoard(length: number, depth: number, m: Stuff): Board | null {
  const cost = (b: Board) => b.price + (wholeBoards(m) ? 0 : cutCost(cutsFor(b, length, depth)));
  const fits = stock(m).filter((b) => b.length >= length && b.width >= depth);
  return fits.sort((a, b) => cost(a) - cost(b) || a.length * a.width - b.length * b.width)[0] ?? null;
}

export function longestBoard(depth: number, m: Stuff): number {
  return Math.max(0, ...stock(m).filter((b) => b.width >= depth).map((b) => b.length));
}

/** Every way to make a worktop from two boards, cheapest first. The whole board comes first, then what is left. */
export function joinWays(length: number, depth: number, m: Stuff): { pieces: [Piece, Piece]; cost: number }[] {
  const all: { pieces: [Piece, Piece]; cost: number }[] = [];
  const cost = (p: Piece) => p.board.price + (wholeBoards(m) ? 0 : cutCost(p.cuts));
  for (const first of new Set(stock(m).filter((b) => b.width >= depth).map((b) => b.length))) {
    if (length - first < MIN_PIECE) continue;
    const [a, b] = [first, length - first].map((len) => {
      const board = bestBoard(len, depth, m);
      return board && { length: len, board, cuts: cutsFor(board, len, depth) };
    });
    if (!a || !b) continue;
    all.push({ pieces: [a, b], cost: cost(a) + cost(b) });
  }
  all.sort((a, b) => a.cost - b.cost || b.pieces[0].length - a.pieces[0].length);
  // 4M and 2M is the same pair of boards as 2M and 4M, so it is offered once.
  const boards = (w: (typeof all)[number]) => w.pieces.map((p) => p.board.length * 10000 + p.board.width).sort().join();
  return all.filter((w, i) => all.findIndex((x) => boards(x) === boards(w)) === i);
}

/**
 * The boards for one size. With a board the customer picked, it is cut from that one, whether or not another is cheaper.
 * `at` is where they want two boards to join, from the left.
 */
export function planTop(length: number, depth: number, m: Stuff, picked: Board | null = null, at: number | null = null): TopPlan {
  const longest = longestBoard(depth, m);
  const deepest = Math.max(0, ...stock(m).map((b) => b.width));
  if (!longest) return { ok: false, why: "too-deep", longest, deepest };
  const piece = (len: number): Piece | null => {
    const board = bestBoard(len, depth, m);
    return board && { length: len, board, cuts: cutsFor(board, len, depth) };
  };
  const done = (pieces: Piece[]): TopPlan => ({
    ok: true,
    pieces,
    boards: pieces.reduce((a, p) => a + p.board.price, 0),
    offcuts: asTheyAre(pieces.map((p) => ({ board: p.board, main: { length: p.length, width: depth } }))),
  });
  if (picked && picked.length >= length && picked.width >= depth) return done([{ length, board: picked, cuts: cutsFor(picked, length, depth) }]);
  if (length <= longest) return done([piece(length)!]);

  const ways = joinWays(length, depth, m).map((w) => w.pieces);
  const asked = ways.find((w) => w[0].length === at) ?? ways.map(([a, b]) => [b, a]).find((w) => w[0].length === at);
  const best = asked ?? ways[0];
  return best ? done(best) : { ok: false, why: "too-long", longest, deepest };
}

/** The boards for one worktop of a design. */
export const planOf = (d: Design, t: Top): TopPlan => {
  const m = stuffOf(d, t.id);
  // An offcut is cut already.
  if (d.offcut) return { ok: true, pieces: [{ length: t.length, board: { length: t.length, width: t.depth, thickness: m.thickness, price: 0, inStock: true }, cuts: 0 }], boards: 0, offcuts: [] };
  return shares(d).get(t.id) ?? planTop(t.length, t.depth, m, pickedBoard(d, t.id), d.joins[t.id]?.at);
};
/** True when it takes two boards, joined end to end. */
export const isJoined = (plan: TopPlan | undefined) => !!plan?.ok && plan.pieces.length > 1;

// ---------- one board for several worktops, as the cut-list calculator works it out ----------

/** Cutting for each board, added up. */
export const cutPrice = (pieces: Piece[]) => pieces.reduce((a, p) => a + cutCost(p.cuts), 0);
type Want = { length: number; width: number };
interface Bundle {
  board: Board;
  /** Which piece is cut from the corner. */
  main: number;
  cost: number;
}
const bundles = new Map<string, Bundle | null>();

/** The cheapest single board that makes all of these, when it costs less than `most`. */
function bundle(m: Stuff, want: Want[], most: number): Bundle | null {
  const key = JSON.stringify([m, want.map((w) => [w.length, w.width]), most]);
  const known = bundles.get(key);
  if (known !== undefined) return known;
  const whole = wholeBoards(m);
  const area = want.reduce((a, w) => a + w.length * w.width, 0);
  let best: Bundle | null = null;
  for (const board of stock(m).sort((a, b) => a.price - b.price)) {
    if (board.price >= (best?.cost ?? most)) break;
    if (board.length * board.width < area) continue;
    for (const [main, w] of want.entries()) {
      if (w.length > board.length || w.width > board.width) continue;
      // Live sells the others as extra cuts from the same board, £12.50 each.
      const cost = board.price + (whole ? 0 : cutCost(cutsFor(board, w.length, w.width)) + (want.length - 1) * FEES.nextCut);
      if (cost >= (best?.cost ?? most)) continue;
      const others = want.flatMap((x, i) => (i === main ? [] : [{ id: i, ...x }]));
      if (fit([{ board, main: w }], others).spots) best = { board, main, cost };
    }
  }
  if (bundles.size > 2000) bundles.clear();
  bundles.set(key, best);
  return best;
}

const known = new WeakMap<Design, Map<TopId, TopPlan>>();
/** Worktops that share a board: those held together by the offcuts kept from it, then any where the choice was left to us. */
function shares(d: Design): Map<TopId, TopPlan> {
  const done = known.get(d);
  if (done) return done;
  const out = new Map<TopId, TopPlan>();
  known.set(d, out);
  if (d.shape === "single") return out;
  const { tops } = layout(d);
  /** One board, the worktop it is counted with, and the others cut from it. */
  const put = (board: Board, main: Want & { id: TopId }, others: (Want & { id: TopId })[], saves: number) => {
    const share: Share = { tops: [main, ...others].map(({ id, length, width }) => ({ id, length, width })), saves };
    const { rest } = fit([{ board, main, also: others }], []);
    out.set(main.id, { ok: true, pieces: [{ length: main.length, board, cuts: cutsFor(board, main.length, main.width) }], boards: board.price, offcuts: rest, share });
    for (const t of others) out.set(t.id, { ok: true, pieces: [{ length: t.length, board, cuts: 1 }], boards: 0, offcuts: [], share });
  };
  const alone = (t: Top) => {
    const stuff = stuffOf(d, t.id);
    const p = planTop(t.length, t.depth, stuff);
    return p.ok ? p.boards + (wholeBoards(stuff) ? 0 : cutPrice(p.pieces)) : 0;
  };
  const same = (a: TopId, b: TopId) => stuffOf(d, a).product === stuffOf(d, b).product && stuffOf(d, a).thickness === stuffOf(d, b).thickness;
  for (const t of tops) {
    const board = pickedBoard(d, t.id);
    const others = tops.filter((x) => d.shared[t.id]?.includes(x.id) && !out.has(x.id) && !pickedBoard(d, x.id) && !offcutsOf(d, x.id).length && same(x.id, t.id));
    if (!board || !others.length || t.length > board.length || t.depth > board.width) continue;
    const want = others.map((x) => ({ id: x.id, length: x.length, width: x.depth }));
    // Sizes that no longer fit together go back to a board each.
    if (!fit([{ board, main: { length: t.length, width: t.depth }, also: want }], []).spots) continue;
    const cost = board.price + cutCost(cutsFor(board, t.length, t.depth)) + others.length * FEES.nextCut;
    put(board, { id: t.id, length: t.length, width: t.depth }, want, [t, ...others].reduce((a, x) => a + alone(x), 0) - cost);
  }
  const free = tops.flatMap((t) => {
    const stuff = stuffOf(d, t.id);
    if (out.has(t.id) || pickedBoard(d, t.id) || offcutsOf(d, t.id).length) return [];
    const own = planTop(t.length, t.depth, stuff);
    if (!own.ok || own.pieces.length > 1) return [];
    return [{ id: t.id, length: t.length, width: t.depth, stuff, alone: own.boards + (wholeBoards(stuff) ? 0 : cutCost(own.pieces[0].cuts)) }];
  });
  // Every group of two or more in the same material, and what one board for it saves.
  const groups = Array.from({ length: 1 << free.length }, (_, bits) => ({ bits, all: free.filter((_, i) => bits & (1 << i)) }))
    .filter(({ all }) => all.length > 1 && all.every((t) => t.stuff.product === all[0].stuff.product && t.stuff.thickness === all[0].stuff.thickness))
    .flatMap(({ bits, all }) => {
      const alone = all.reduce((a, t) => a + t.alone, 0);
      const b = bundle(all[0].stuff, all, alone);
      return b ? [{ bits, all, b, saves: alone - b.cost }] : [];
    });
  // At most four worktops, so there are at most two groups that do not share one.
  let best: typeof groups = [];
  const worth = (g: typeof groups) => g.reduce((a, x) => a + x.saves, 0);
  groups.forEach((g, i) => {
    for (const set of [[g], ...groups.slice(i + 1).filter((h) => !(h.bits & g.bits)).map((h) => [g, h])]) if (worth(set) > worth(best)) best = set;
  });
  for (const { all, b, saves } of best) {
    put(b.board, all[b.main], all.filter((_, i) => i !== b.main), saves);
  }
  return out;
}
/** The other worktops from the same board, by name: "Worktop B" or "Worktops B and C". */
export function sharedWith(d: Design, plan: TopPlan | undefined, id: TopId): string | null {
  if (!plan?.ok || !plan.share) return null;
  const names = plan.share.tops.filter((t) => t.id !== id).map((t) => topName(d, t.id));
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
}
/** True when its board is already counted with another worktop. */
export const isExtra = (plan: TopPlan | undefined, id: TopId) => !!plan?.ok && !!plan.share && plan.share.tops[0].id !== id;
/** The boards of a plan, and what is cut from each first. */
export const cutsOf = (plan: TopPlan, t: Top): Cut[] => {
  if (!plan.ok) return [];
  if (plan.share) return [{ board: plan.pieces[0].board, main: plan.share.tops[0], also: plan.share.tops.slice(1) }];
  return plan.pieces.map((p) => ({ board: p.board, main: { length: p.length, width: t.depth } }));
};
/** The worktop its board, and so any offcut, is counted with. */
export const ownerOf = (plan: TopPlan | undefined, id: TopId): TopId => (plan?.ok && plan.share ? plan.share.tops[0].id : id);
/** Whether the customer wants what is left of the board. One answer for every worktop that shares it. */
export const keepsOffcut = (d: Design, plan: TopPlan | undefined, id: TopId) => (plan?.ok && plan.share ? plan.share.tops.map((x) => x.id) : [id]).some((x) => !!d.features[x].cut?.keep);
/** Changes what happens to what is left of the board, wherever it was asked from. */
export function withOffcuts(d: Design, t: Top, keep: boolean, custom: OffcutPiece[] | null): Design {
  const plan = planOf(d, t);
  if (!plan.ok) return d;
  const owner = ownerOf(plan, t.id);
  const others = plan.share?.tops.slice(1).map((x) => x.id) ?? [];
  const cut = (x: Design, id: TopId, to: { keep: boolean; custom: OffcutPiece[] | null }) => withFeature(x, id, "cut", { note: "", ...x.features[id].cut, ...to });
  const next = others.reduce((x, id) => (x.features[id].cut?.keep ? cut(x, id, { keep: false, custom: null }) : x), cut(d, owner, { keep, custom }));
  // From the board we are looking at, so keeping an offcut never changes it.
  if (custom && !d.features[owner].cut?.custom) {
    if (others.length) return withShare(next, owner, plan.pieces[0].board, others);
    return withBoard(next, owner, plan.pieces.length === 1 ? plan.pieces[0].board : null);
  }
  // Nothing holds them together any more, so the board is our choice again.
  return !custom && isHeld(d, owner) ? withBoard(next, owner, null) : next;
}
/** True when every worktop is laminate, so we cut nothing. */
export const allWhole = (d: Design) => layout(d).tops.every((t) => wholeBoards(stuffOf(d, t.id)));

export interface Line {
  /** The feature it came from, so it can be edited. */
  id?: FeatureId;
  /** The panel that changes it, when it comes with the worktop and cannot be taken off. */
  edit?: FeatureId;
  label: string;
  detail?: string;
  price: number;
}
export interface Group {
  id: TopId | "finish";
  /** An offcut kept from this worktop, as a piece of its own. */
  offcut?: number;
  title: string;
  /** The boards, or cutting an offcut to size. Shown beside the title. */
  price: number | null;
  size?: string;
  /** Each board and its price, when it takes two. */
  pair?: { board: Board; length: number }[];
  /** Instead of a size, when it comes from another worktop's board. */
  from?: string;
  /** What it is made of. */
  worktop?: string;
  /** Laminate: whole boards, for a fitter to cut. */
  whole?: boolean;
  lines: Line[];
}
export interface Quote {
  groups: Group[];
  total: number;
  boards: number;
  offcuts: (Offcut & { top: TopId })[];
  plans: Partial<Record<TopId, TopPlan>>;
}

/** T-bars cost more on a wider worktop. Live goes by the width after it is cut, not the board's. */
export const barPrice = (brackets: 1 | 2 | 3, t: Top): number => FEES.bars.find((b) => t.depth >= b.from)![brackets];

/** What Cut to size adds in all, as its panel says on live: the cuts, the offcuts, and everything added to those. */
export function cutTotal(d: Design, t: Top): number {
  // Offcuts from a shared board are listed with the worktop it is counted with, and chosen from any of them.
  const owner = ownerOf(planOf(d, t), t.id);
  const all = quote(d).groups.filter((g) => g.id === (g.offcut === undefined ? t.id : owner));
  return all.reduce((a, g) => a + (g.offcut === undefined ? g.lines.filter((l) => l.id === "cut") : g.lines).reduce((b, l) => b + l.price, 0) + (g.offcut === undefined ? 0 : (g.price ?? 0)), 0);
}

/** What the customer sees for one feature, worded as on the live builder. Null when it is not chosen. */
export function featureLine(d: Design, t: Top, id: FeatureId, plan = planOf(d, t)): Line | null {
  const f = d.features[t.id];
  const guide = wholeBoards(stuffOf(d, t.id));
  const line = (price: number, detail: string, note = ""): Line => ({ id, label: TOOL[id].title, price, detail: note.trim() ? `${detail} | Comment: ${note.trim()}` : detail });
  const at = (x: { left: number; back: number }) => `Position: ${x.left}mm from left, ${x.back}mm from back`;
  switch (id) {
    case "cut": {
      if (guide) return null;
      const cuts = plan.ok ? plan.pieces.reduce((a, p) => a + p.cuts, 0) : 0;
      if (!plan.ok || !cuts) return null;
      if (isExtra(plan, t.id)) return line(FEES.nextCut, `${t.length} × ${t.depth}mm | From the same board as ${topName(d, plan.share!.tops[0].id)}`, f.cut?.note);
      const kept = offcutsOf(d, t.id).length;
      // Offcuts in a custom size are priced as pieces of their own.
      const offcut = !keepsOffcut(d, plan, t.id) ? "" : kept ? ` · Offcuts kept: ${kept}` : plan.offcuts.length ? " | Offcut: Receive as it is" : "";
      return line(cutPrice(plan.pieces), plan.pieces.filter((p) => p.cuts).map((p) => `${p.length} × ${t.depth}mm`).join(", ") + offcut, f.cut?.note);
    }
    case "edge": {
      if (!f.edge?.profile || !f.edge.sides.length) return null;
      const run = f.edge.sides.reduce((a, s) => a + (s === "back" || s === "face" ? t.length : t.depth), 0);
      const sides = SIDES.filter((s) => f.edge!.sides.includes(s)).map((s) => SIDE_NAME[s]);
      return line(Math.round((run / 1000) * FEES.edgePerMetre), `${EDGE[f.edge.profile].name} · Sides: ${sides.join(", ")}`, f.edge.note);
    }
    case "bevel": {
      if (!f.bevel?.sides.length) return null;
      const run = f.bevel.sides.reduce((a, s) => a + (s === "back" || s === "face" ? t.length : t.depth), 0);
      return line(Math.round((run / 1000) * FEES.bevelPerMetre), `Sides: ${SIDES.filter((s) => f.bevel!.sides.includes(s)).map((s) => SIDE_NAME[s]).join(", ")}`, f.bevel.note);
    }
    case "oil":
      return f.oil?.coats ? line(Math.round((t.length / 1000) * FEES.oil[f.oil.coats]), OIL_NAME[f.oil.coats], f.oil.note) : null;
    case "bar":
      return f.bar?.brackets ? line(barPrice(f.bar.brackets, t), `No. of brackets: ${f.bar.brackets}`, f.bar.note) : null;
    case "ellipse": {
      const e = f.ellipse;
      if (!e?.ends.length) return null;
      const ends = (["left", "right"] as const).filter((x) => e.ends.includes(x)).map((x) => SIDE_NAME[x]).join(", ");
      return line(e.ends.length * FEES.ellipseEnd, `${e.later ? "Measurements to be confirmed before fabrication" : `Size: ${e.depth}mm depth`} | Position: ${ends}`, e.note);
    }
    case "radius": {
      const r = f.radius;
      if (!r?.corners.length) return null;
      const each = CORNERS.filter((c) => r.corners.includes(c)).map((c) =>
        r.later ? `Position: ${CORNER_NAME[c]}` : `Size: ${r.r[c] === undefined ? "to choose" : `R${r.r[c]}mm`} | Position: ${CORNER_NAME[c]}`,
      );
      return line(r.corners.length * FEES.radiusCorner, (r.later ? "Measurements to be confirmed before fabrication\n" : "") + each.join("\n"), r.note);
    }
    case "hob":
      if (!f.hob) return null;
      return line(guide ? 0 : FEES.hobCutout, f.hob.later ? "Hob cut measurements to be confirmed before fabrication" : `Size: ${f.hob.w} × ${f.hob.d}mm | ${at(f.hob)}`, f.hob.note);
    case "sink": {
      const s = f.sink;
      if (!s) return null;
      const model = s.own ? null : modelOf(s.series, s.model);
      const extras: string[] = [];
      let price: number = (guide ? 0 : FEES.sinkCutout) + (model?.price ?? 0);
      if (s.fit && (s.own || model)) {
        if (s.tap) {
          if (!guide) price += FEES.sinkTap;
          extras.push(s.tap.later ? "Tap hole (to be confirmed)" : `Tap hole (${s.tap.dia}mm, ${s.tap.center ? "centred on sink" : `${s.tap.left}mm from left, ${s.tap.back}mm from back`})`);
        }
        if (s.grooveLeft) extras.push(`Drainage groove left: ${s.grooveLeft}mm`);
        if (s.grooveRight) extras.push(`Drainage groove right: ${s.grooveRight}mm`);
        price += ((s.grooveLeft ? 1 : 0) + (s.grooveRight ? 1 : 0)) * FEES.groove;
      }
      const parts = [
        s.fit && `Type: ${FIT_NAME[s.fit]}`,
        model && `Model: ${model.name}`,
        ...(s.later
          ? ["Sink cut measurements to be confirmed before fabrication"]
          : [
              `Size: ${s.w} × ${s.d}${model ? ` × ${model.h}` : ""}mm`,
              at(s.fit === "belfast" ? { left: s.left, back: t.depth - s.d } : s),
              s.fit !== "over" && `Corner radius: R${s.radius}mm`,
            ]),
        extras.length && `Addons: ${extras.join(", ")}`,
      ];
      return line(price, parts.filter(Boolean).join(" | "), s.note);
    }
    case "holes":
      if (!f.holes?.items.length) return null;
      return line(
        guide ? 0 : f.holes.items.length * FEES.hole,
        f.holes.items.map((h, i) => `Type: Hole ${i + 1} | ${h.later ? "Measurements to be confirmed before fabrication" : `Diameter: ${h.dia}mm | ${at(h)}`}`).join("\n"),
        f.holes.note,
      );
    case "joints":
      if (!f.joints?.type || !f.joints.spots.length) return null;
      return line(
        f.joints.spots.length * FEES.joint[f.joints.type],
        `Type: ${JOINT_NAME[f.joints.type]} | Position: ${SPOTS.filter((x) => f.joints!.spots.includes(x)).map((x) => SPOT_NAME[x]).join(", ")}`,
        f.joints.note,
      );
    case "irregular":
      if (!f.irregular?.items.length) return null;
      return line(
        f.irregular.items.length * FEES.irregular,
        f.irregular.items
          .map((c) => (c.later ? "Measurements to be confirmed before fabrication" : c.shape === "circle" ? `Type: Circle | Radius: ${c.r}mm | ${at(c)}` : `Type: Rectangle | Size: ${c.w} × ${c.d}mm | ${at(c)}`))
          .join("\n"),
        f.irregular.note,
      );
    case "angled":
      if (!f.angled?.items.length) return null;
      return line(
        f.angled.items.length * FEES.angled,
        f.angled.items.map((a) => (a.later ? "Measurements to be confirmed before fabrication" : `Size: ${a.depth}mm taper | Position: ${a.corner ? CORNER_NAME[a.corner] : "to choose"}`)).join("\n"),
        f.angled.note,
      );
  }
}

/** The order features are listed in, and numbered in on the cutting drawing. */
export const ORDER: FeatureId[] = ["cut", "edge", "bevel", "oil", "bar", "ellipse", "radius", "hob", "sink", "holes", "joints", "irregular", "angled"];

/** An offcut's name in a list of everything: with its worktop, when there are several. */
export const offcutName = (d: Design, id: TopId, own: Design) => (d.shape === "single" ? own.offcut! : `${topName(d, id)}, ${own.offcut}`);

export function quote(d: Design): Quote {
  const groups: Group[] = [];
  const plans: Quote["plans"] = {};
  const offcuts: Quote["offcuts"] = [];
  let boards = 0;

  for (const t of layout(d).tops) {
    const plan = planOf(d, t);
    const stuff = stuffOf(d, t.id);
    const whole = wholeBoards(stuff);
    plans[t.id] = plan;
    const lines: Line[] = [];
    // With no other joint, what they typed is about this one.
    const joints = d.features[t.id].joints;
    const note = joints && !joints.type ? joints.note.trim() : "";
    if (plan.ok) {
      boards += plan.boards;
      if (!whole) offcuts.push(...plan.offcuts.map((o) => ({ ...o, top: t.id })));
      if (plan.pieces.length > 1 && whole) lines.push({ label: "Joint", detail: "Your fitter joins the two boards", price: 0 });
      else if (plan.pieces.length > 1) lines.push({ edit: "joints", label: TOOL.joints.title, detail: `Type: ${JOINT_NAME[joinType(d, t.id)]} | Joins your two boards${note ? ` | Comment: ${note}` : ""}`, price: joinPrice(d, t.id) });
    }
    for (const id of ORDER) {
      const l = featureLine(d, t, id, plan);
      if (l) lines.push(l);
    }
    groups.push({
      id: t.id,
      title: topName(d, t.id),
      worktop: worktopName(productOf(stuff.product).name),
      whole,
      price: plan.ok && !isExtra(plan, t.id) ? plan.boards : null,
      pair: plan.ok && plan.pieces.length > 1 ? plan.pieces.map(({ board, length }) => ({ board, length })) : undefined,
      from: isExtra(plan, t.id) && plan.ok ? `Cut from the same board as ${topName(d, plan.share!.tops[0].id)}` : undefined,
      size: plan.ok && !isExtra(plan, t.id) ? plan.pieces.map((p) => sizeName(p.board.length, p.board.width, p.board.thickness)).join(" + ") : undefined,
      lines,
    });
    for (const o of offcutsOf(d, t.id)) {
      const own = offcutDesign(d, t.id, o.id)!;
      const [piece] = layout(own).tops;
      groups.push({
        id: t.id,
        offcut: o.id,
        title: offcutName(d, t.id, own),
        worktop: worktopName(productOf(stuff.product).name),
        price: FEES.nextCut,
        size: sizeName(o.length, o.width, stuff.thickness),
        lines: ORDER.filter((id) => id !== "cut").flatMap((id) => featureLine(own, piece, id) ?? []),
      });
    }
  }
  const strips = stripGroups(d);
  if (strips.length) {
    const several = new Set(strips.map((g) => g.product)).size > 1;
    groups.push({
      id: "finish",
      title: "Upstands and splashbacks",
      price: null,
      lines: strips.flatMap((g) => {
        const kinds = [...new Set(g.plan.lengths.map((l) => l.strip))];
        const lines: Line[] = kinds.map((k) => {
          const mine = g.plan.lengths.filter((l) => l.strip === k);
          return { label: COVER_NAME[g.cover], detail: `${several ? `${g.worktop} | ` : ""}${mine.length} × ${sizeName(k.length, k.height, k.thickness)}`, price: mine.length * k.price };
        });
        const need = `For ${g.walls.map((w) => `${topName(d, w.id)} ${w.length}mm`).join(", ")}`;
        lines[lines.length - 1].detail += ` | ${need}`;
        if (d.trim && g.plan.cuts) lines.push({ label: `Cut ${g.cover}s to size`, detail: `${g.plan.cuts} ${g.plan.cuts === 1 ? "cut" : "cuts"}`, price: g.cutting });
        return lines;
      }),
    });
  }

  const total = groups.reduce((a, g) => a + (g.price ?? 0) + g.lines.reduce((b, l) => b + l.price, 0), 0);
  offcuts.sort((a, b) => b.length * b.width - a.length * a.width);
  return { groups, total, boards, offcuts, plans };
}

/** Joining two boards end to end: the same joint cut into both. */
export const joinPrice = (d: Design, id: TopId) => FEES.joint[joinType(d, id)] * 2;

export interface Saving {
  top: TopId;
  saves: number;
  length: number;
  depth: number;
  design: Design;
  /** The same size, from this cheaper board. */
  from?: Board;
  /** The worktops it would share that board with. */
  shared?: string | null;
}

/** A slightly smaller worktop that matches a cheaper stock board. */
export function bestSaving(d: Design): Saving | null {
  const now = quote(d);
  let best: Saving | null = null;
  for (const t of layout(d).tops) {
    // The offcuts they kept come from this board, so it stays.
    if (offcutsOf(d, t.id).length) continue;
    const picked = pickedBoard(d, t.id);
    if (picked) {
      // The same size, without holding on to the board they picked.
      const design = withBoard(d, t.id, null);
      const plan = planOf(design, t);
      const saves = now.total - quote(design).total;
      if (plan.ok && plan.pieces.length === 1 && saves >= 1000 && (!best || saves > best.saves)) best = { top: t.id, saves, length: t.length, depth: t.depth, design, from: plan.pieces[0].board, shared: sharedWith(d, plan, t.id) };
      continue;
    }
    for (const b of stock(stuffOf(d, t.id))) {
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
