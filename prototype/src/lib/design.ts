import { FIRST_PRODUCT, isProduct, productOf, thicknesses, USUAL_DEPTH, usualThickness, type Board, type Thickness } from "./catalogue";
import { CORNERS, EDGE, FIT_SERIES, modelOf, SERIES, SIDES, SPOTS } from "./features";

/** "single" is one worktop on its own, with no kitchen round it. */
export type Shape = "straight" | "l-left" | "l-right" | "u" | "galley" | "single";
export type TopId = "A" | "B" | "C" | "I";

export interface Size {
  /** Wall length for worktops on a wall, finished length for the island. */
  length: number;
  depth: number;
}

// ---------- features, one set for each worktop, as on the live builder ----------
export type FeatureId = "cut" | "edge" | "bevel" | "oil" | "bar" | "ellipse" | "radius" | "hob" | "sink" | "holes" | "joints" | "irregular" | "angled";
export type Side = "back" | "face" | "left" | "right";
export type Corner = "back-left" | "back-right" | "face-left" | "face-right";
export type Spot = "top-left" | "top-center" | "top-right" | "middle-left" | "middle-right" | "bottom-left" | "bottom-center" | "bottom-right";
export type EdgeId = "pencil-top" | "round-top" | "chamfer-6" | "chamfer-12" | "pencil-both" | "round-both";
export type SinkFit = "under" | "over" | "belfast";
/** Low along the back of a worktop, or tall enough to protect the wall. */
export type Cover = "upstand" | "splashback";
export type JointType = "standard" | "cookie" | "combo";

interface Noted {
  note: string;
}
/** A rectangle, measured from the left end and the back edge. */
export interface Box {
  left: number;
  back: number;
  w: number;
  d: number;
}
export interface Hob extends Box, Noted {
  /** "I'll confirm my measurements later." */
  later: boolean;
}
export interface SinkTap {
  center: boolean;
  later: boolean;
  left: number;
  back: number;
  dia: number;
}
export interface Sink extends Box, Noted {
  later: boolean;
  own: boolean;
  fit: SinkFit | null;
  series: string | null;
  model: string | null;
  radius: number;
  tap: SinkTap | null;
  grooveRight: 350 | 400 | null;
  grooveLeft: 350 | 400 | null;
}
export interface Hole {
  id: number;
  /** To the middle of the hole. */
  left: number;
  back: number;
  dia: number;
  later: boolean;
}
export interface Irregular extends Box {
  id: number;
  shape: "rectangle" | "circle";
  /** For a circle, left and back are to its middle. */
  r: number;
  later: boolean;
}
export interface Angle {
  id: number;
  edge: Side | null;
  /** The corner that stays where it is. */
  corner: Corner | null;
  depth: number;
  later: boolean;
}
/** An offcut kept in a custom size. It is a piece of its own, and can have any feature except Cut to size. */
export interface OffcutPiece {
  id: number;
  length: number;
  width: number;
  /** None yet, when missing. */
  features?: Features;
}
/** The most offcuts live lets a customer keep from one board. */
export const MOST_OFFCUTS = 10;
export interface Features {
  cut: ({ keep: boolean; custom: OffcutPiece[] | null } & Noted) | null;
  edge: ({ profile: EdgeId | null; sides: Side[] } & Noted) | null;
  bevel: ({ sides: Side[] } & Noted) | null;
  oil: ({ coats: 3 | 5 | null } & Noted) | null;
  bar: ({ brackets: 1 | 2 | 3 | null } & Noted) | null;
  ellipse: ({ ends: ("left" | "right")[]; depth: number; later: boolean } & Noted) | null;
  radius: ({ corners: Corner[]; same: boolean; r: Partial<Record<Corner, number>>; later: boolean } & Noted) | null;
  hob: Hob | null;
  sink: Sink | null;
  holes: ({ items: Hole[] } & Noted) | null;
  joints: ({ type: JointType | null; spots: Spot[] } & Noted) | null;
  irregular: ({ items: Irregular[] } & Noted) | null;
  angled: ({ items: Angle[] } & Noted) | null;
}

/** What a worktop is made of. */
export interface Stuff {
  /** The shop's name for it in links, such as walnut-worktop. */
  product: string;
  thickness: Thickness;
}

export interface Design {
  shape: Shape;
  island: boolean;
  /** What every worktop is made of, unless `other` says different. */
  product: string;
  thickness: Thickness;
  /**
   * A different worktop for the one piece that stands apart: the island, or the second wall of a galley. Worktops that
   * join always share one, because two thicknesses would not sit level. Null when everything is the same.
   */
  other: Stuff | null;
  sizes: Record<TopId, Size>;
  /** The stock board each worktop is cut from, when the customer picked it. Without one, we choose the cheapest that fits. */
  boards: Partial<Record<TopId, { length: number; width: number }>>;
  /**
   * Worktops that stay on another one's board, by the one the board belongs to. We share boards without this. It is set
   * once offcuts are kept in a custom size, so that keeping them never changes which board anything comes from.
   */
  shared: Partial<Record<TopId, TopId[]>>;
  /** Only when this is one offcut, seen as a worktop of its own: its name. It is already cut, so it needs no board. */
  offcut?: string;
  /** True once a size has been typed, so changing shape keeps it. */
  sized: boolean;
  /** Back left corner of the island in the room, or null for our usual place. */
  islandAt: { x: number; z: number } | null;
  /** Worktops the customer agreed to have in two pieces. */
  joinOk: TopId[];
  /** For a worktop made from two boards: how they are joined, and how far along from the left when the customer chose. */
  joins: Partial<Record<TopId, { at: number | null; type: JointType }>>;
  /** Only while drawing: how far apart to show two boards that are joined. */
  gap?: number;
  features: Record<TopId, Features>;
  /** What goes on the wall behind each worktop. Not on the live builder. */
  walls: Partial<Record<TopId, { cover: Cover; height: number }>>;
  /** Whether we cut those to size, or send full lengths for the fitter to trim. */
  trim: boolean;
}

export const TOP_NAME: Record<TopId, string> = { A: "Worktop A", B: "Worktop B", C: "Worktop C", I: "Island" };

/** What to call a worktop. One on its own needs no letter. */
export const topName = (d: Pick<Design, "shape" | "offcut">, id: TopId) => d.offcut ?? (d.shape === "single" ? "Your worktop" : TOP_NAME[id]);

/** The worktop that joins no other, so it can be made of something else. */
export const apart = (d: Pick<Design, "shape" | "island">): TopId | null => (d.shape === "single" ? null : d.shape === "galley" ? "B" : d.island ? "I" : null);
/** What one worktop is made of. */
export const stuffOf = (d: Design, id: TopId): Stuff => (d.other && apart(d) === id ? d.other : { product: d.product, thickness: d.thickness });
export const isMixed = (d: Design) => !!d.other && !!apart(d);

export function defaultSizes(shape: Shape, product = FIRST_PRODUCT, other = product, thickness?: Thickness): Record<TopId, Size> {
  const wide = shape === "u";
  const { wall } = USUAL_DEPTH[productOf(product).kind];
  const second = USUAL_DEPTH[productOf(other).kind];
  const sizes = {
    A: { length: wide ? 4010 : 3005, depth: wall },
    B: { length: shape === "galley" ? 3005 : 2405, depth: shape === "galley" ? second.wall : wall },
    C: { length: 2405, depth: wall },
    I: wide ? { length: 1000, depth: second.wall } : { length: 1500, depth: second.island },
  };
  if (shape !== "single") return sizes;
  // One worktop starts as a whole board, about 2 metres long, so there is nothing to cut.
  const p = productOf(product);
  const far = (b: { length: number; width: number }) => Math.abs(b.length - 2000) + Math.abs(b.width - wall) * 3;
  const [b] = p.boards.filter((x) => x.inStock && x.thickness === (thickness ?? usualThickness(p))).sort((x, y) => far(x) - far(y));
  return b ? { ...sizes, A: { length: b.length, depth: b.width } } : sizes;
}

export const noFeatures = (): Features => ({
  cut: null,
  edge: null,
  bevel: null,
  oil: null,
  bar: null,
  ellipse: null,
  radius: null,
  hob: null,
  sink: null,
  holes: null,
  joints: null,
  irregular: null,
  angled: null,
});
export const plain = (): Design["features"] => ({ A: noFeatures(), B: noFeatures(), C: noFeatures(), I: noFeatures() });

export const newDesign = (): Design => ({
  shape: "l-left",
  island: true,
  product: FIRST_PRODUCT,
  thickness: 40,
  other: null,
  sizes: defaultSizes("l-left"),
  boards: {},
  shared: {},
  sized: false,
  islandAt: null,
  joinOk: [],
  joins: {},
  features: plain(),
  walls: {},
  trim: false,
});

export const withFeature = <K extends FeatureId>(d: Design, top: TopId, id: K, value: Features[K]): Design => ({
  ...d,
  features: { ...d.features, [top]: { ...d.features[top], [id]: value } },
});

const NOT_FOR: Record<string, FeatureId[]> = {
  wood: ["bevel"],
  compact: ["edge", "oil", "bar"],
  surface: ["edge", "oil", "bar"],
  // Sold as whole boards, so only a guide to where the fitter cuts.
  laminate: ["cut", "edge", "bevel", "oil", "bar", "ellipse", "radius", "joints", "irregular", "angled"],
};
/** Whether this worktop can have this feature. */
export const allows = (product: string, id: FeatureId) => !NOT_FOR[productOf(product).kind].includes(id);

/** Keep only what this worktop can have. */
const suited = (product: string, f: Features): Features => {
  const next = { ...f };
  for (const id of Object.keys(f) as FeatureId[]) if (!allows(product, id)) next[id] = null as never;
  if (next.cut?.custom) next.cut = { ...next.cut, custom: next.cut.custom.map((o) => (o.features ? { ...o, features: suited(product, o.features) } : o)) };
  return next;
};

// ---------- the board a worktop is cut from ----------

/** The board the customer picked, while the shop still has it. */
export function pickedBoard(d: Design, id: TopId): Board | null {
  const b = d.boards[id];
  if (!b) return null;
  const { product, thickness } = stuffOf(d, id);
  return productOf(product).boards.find((x) => x.inStock && x.thickness === thickness && x.length === b.length && x.width === b.width) ?? null;
}
/** How two boards that make one worktop are joined. Connector bolts, unless they chose something else. */
export const joinType = (d: Design, id: TopId): JointType => d.joins[id]?.type ?? "standard";
export const withJoin = (d: Design, id: TopId, p: Partial<{ at: number | null; type: JointType }>): Design => ({ ...d, joins: { ...d.joins, [id]: { at: d.joins[id]?.at ?? null, type: joinType(d, id), ...p } } });
export const withBoard = (d: Design, id: TopId, b: { length: number; width: number } | null): Design => {
  const boards = { ...d.boards };
  if (b) boards[id] = { length: b.length, width: b.width };
  else delete boards[id];
  // With a board of its own, or a new choice, it no longer shares the old one.
  const shared: Design["shared"] = {};
  for (const [owner, others] of Object.entries(d.shared) as [TopId, TopId[]][]) {
    const left = others.filter((x) => x !== id);
    if (owner !== id && left.length) shared[owner] = left;
  }
  return { ...d, boards, shared };
};
/** Keeps several worktops on one board, whatever is cheaper later. */
export const withShare = (d: Design, id: TopId, b: { length: number; width: number }, others: TopId[]): Design => {
  const next = withBoard(others.reduce((x, o) => withBoard(x, o, null), d), id, b);
  return { ...next, shared: { ...next.shared, [id]: others } };
};
/** True when this worktop is held on a board with others. */
export const isHeld = (d: Design, id: TopId) => !!d.shared[id] || Object.values(d.shared).some((x) => x.includes(id));
/** Drops any picked board that does not come in the new material or thickness. */
function keepBoards(d: Design): Design {
  // One worktop starts as a whole board, and stays that board when it is cut.
  if (d.shape === "single" && !d.sized) return { ...d, boards: { A: { length: d.sizes.A.length, width: d.sizes.A.depth } } };
  return { ...d, boards: Object.fromEntries((Object.keys(d.boards) as TopId[]).filter((id) => pickedBoard(d, id)).map((id) => [id, d.boards[id]])) };
}

// ---------- offcuts kept in a custom size ----------

export const offcutsOf = (d: Design, id: TopId): OffcutPiece[] => (d.features[id].cut?.keep && d.features[id].cut?.custom) || [];
/** Names one piece: a worktop is "A", an offcut from it "A.1". */
export const pieceKey = (id: TopId, offcut?: number | null) => (offcut == null ? id : `${id}.${offcut}`);
export const offcutFeatures = (o: OffcutPiece) => o.features ?? noFeatures();

/** One offcut as a worktop of its own, so every rule, price and drawing for a worktop works for it too. Null once it is gone. */
export function offcutDesign(d: Design, id: TopId, offcut: number): Design | null {
  const all = offcutsOf(d, id);
  const at = all.findIndex((o) => o.id === offcut);
  if (at < 0) return null;
  const o = all[at];
  return {
    ...d,
    ...stuffOf(d, id),
    other: null,
    shape: "single",
    island: false,
    islandAt: null,
    joinOk: [],
    joins: {},
    walls: {},
    trim: false,
    boards: {},
    shared: {},
    sizes: { ...d.sizes, A: { length: Math.max(1, o.length), depth: Math.max(1, o.width) } },
    features: { ...plain(), A: { ...offcutFeatures(o), cut: null } },
    offcut: `Offcut ${at + 1}`,
  };
}
/** Puts an offcut's features back into the design it came from. */
export function withOffcut(d: Design, id: TopId, offcut: number, features: Features): Design {
  const cut = d.features[id].cut;
  if (!cut?.custom) return d;
  return withFeature(d, id, "cut", { ...cut, custom: cut.custom.map((o) => (o.id === offcut ? { ...o, features } : o)) });
}
/** Back to the whole board, without the offcuts kept from it, as deleting Cut to size does on live. */
export function withoutCut(d: Design, id: TopId): Design {
  const next = withFeature(d, id, "cut", null);
  // We chose this board, for several worktops. Their sizes are the customer's, so only the offcuts go.
  if (d.shared[id]) return withBoard(next, id, null);
  const b = d.boards[id];
  return b ? { ...next, sizes: { ...d.sizes, [id]: { length: b.length, depth: b.width } } } : next;
}

const thick = (product: string, was: Thickness): Thickness => (thicknesses(productOf(product)).includes(was) ? was : usualThickness(productOf(product)));

/** After a change of material: usual sizes unless some were typed, and only the features each worktop can have. */
function refit(d: Design): Design {
  const f = d.features;
  const fit = (id: TopId) => suited(stuffOf(d, id).product, f[id]);
  const next = keepBoards({ ...d, sizes: d.sized ? d.sizes : defaultSizes(d.shape, d.product, d.other?.product, d.thickness), joinOk: [], features: { A: fit("A"), B: fit("B"), C: fit("C"), I: fit("I") } });
  return keepWalls(next);
}
/** Drops what does not come for the new worktop. The same kind in another height takes its place. */
function keepWalls(d: Design): Design {
  const walls: Design["walls"] = {};
  for (const id of ["A", "B", "C"] as const) {
    const w = d.walls[id];
    if (!w) continue;
    const all = productOf(stuffOf(d, id).product)[w.cover === "upstand" ? "upstands" : "splashbacks"];
    const near = [...all].sort((a, b) => Math.abs(a.height - w.height) - Math.abs(b.height - w.height))[0];
    if (near) walls[id] = { cover: w.cover, height: near.height };
  }
  return { ...d, walls };
}

/** Another worktop, keeping the kitchen as it is. It changes the worktops made of the same stuff as `id`. */
export function withProduct(d: Design, product: string, id: TopId = "A"): Design {
  const was = stuffOf(d, id);
  if (product === was.product) return d;
  const next = { product, thickness: thick(product, was.thickness) };
  return refit(d.other && apart(d) === id ? { ...d, other: next } : { ...d, ...next });
}
/** Lets the worktop that stands apart have its own material, or makes everything match again. */
export const withOther = (d: Design, on: boolean): Design =>
  on === !!d.other ? d : refit({ ...d, other: on ? { product: d.product, thickness: d.thickness } : null });
/** One thickness for every worktop that shares a material with this one. */
export const withThickness = (d: Design, thickness: Thickness, id: TopId): Design =>
  keepBoards(d.other && apart(d) === id ? { ...d, other: { ...d.other, thickness }, joinOk: d.joinOk.filter((x) => x !== id) } : { ...d, thickness, joinOk: [] });
export function withShape(d: Design, shape: Shape): Design {
  if (shape === d.shape) return d;
  const next = { ...d, shape, island: d.island && shape !== "galley" && shape !== "single", islandAt: null, joinOk: [], joins: {}, boards: {}, shared: {}, walls: shape === "single" || d.shape === "single" ? {} : d.walls };
  // The island's material is not the second wall's.
  return refit(apart(next) && apart(next) !== apart(d) ? { ...next, other: null } : next);
}
/** One worktop on its own. */
export const singleDesign = (product = FIRST_PRODUCT): Design => {
  const thickness = usualThickness(productOf(product));
  return keepBoards({ ...newDesign(), shape: "single", island: false, product, thickness, sizes: defaultSizes("single", product, product, thickness) });
};

/** Our usual distance from the front edge. The customer sees it as a distance from the back. */
export const USUAL_FRONT: Record<SinkFit, number> = { under: 85, over: 60, belfast: 0 };
export const HOB_SIZE = { w: 560, d: 490, front: 60 };
export const OWN_SINK = { w: 500, d: 400, radius: 15 };

// ---------- reading a design from a link or from storage: never trust it ----------
const SHAPES: Shape[] = ["straight", "l-left", "l-right", "u", "galley", "single"];
const TOPS: TopId[] = ["A", "B", "C", "I"];
type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const num = (v: unknown, lo: number, hi: number, or: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : or;
const one = <T,>(v: unknown, all: readonly T[], or: T): T => (all.includes(v as T) ? (v as T) : or);
const some = <T,>(v: unknown, all: readonly T[]): T[] => (Array.isArray(v) ? all.filter((t) => v.includes(t)) : []);
const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 500) : "");
const list = (v: unknown) => (Array.isArray(v) ? v.slice(0, 12).map(obj) : []);
const size = (v: unknown, or = 0) => num(v, 0, 9999, or);
const box = (o: Raw): Box => ({ left: size(o.left), back: size(o.back), w: size(o.w), d: size(o.d) });

function readFeatures(raw: unknown): Features {
  const o = obj(raw);
  const f = noFeatures();
  const get = (k: FeatureId) => (o[k] && typeof o[k] === "object" ? { ...obj(o[k]), note: text(obj(o[k]).note) } : null);
  const later = (x: Raw) => x.later === true;
  const cut = get("cut") as Raw | null;
  if (cut)
    f.cut = {
      note: text(cut.note),
      keep: cut.keep === true,
      custom: Array.isArray(cut.custom)
        ? list(cut.custom).slice(0, MOST_OFFCUTS).map((x, i) => ({ id: i + 1, length: size(x.length), width: size(x.width), ...(x.features ? { features: readFeatures({ ...obj(x.features), cut: null }) } : {}) }))
        : null,
    };
  const edge = get("edge") as Raw | null;
  if (edge) f.edge = { note: text(edge.note), profile: one(edge.profile, Object.keys(EDGE) as EdgeId[], "pencil-top"), sides: some(edge.sides, SIDES) };
  const bevel = get("bevel") as Raw | null;
  if (bevel) f.bevel = { note: text(bevel.note), sides: some(bevel.sides, SIDES) };
  const oil = get("oil") as Raw | null;
  if (oil) f.oil = { note: text(oil.note), coats: one(oil.coats, [3, 5] as const, 3) };
  const bar = get("bar") as Raw | null;
  if (bar) f.bar = { note: text(bar.note), brackets: one(bar.brackets, [1, 2, 3] as const, 2) };
  const ell = get("ellipse") as Raw | null;
  if (ell) f.ellipse = { note: text(ell.note), ends: some(ell.ends, ["left", "right"] as const), depth: size(ell.depth, 100), later: later(ell) };
  const rad = get("radius") as Raw | null;
  if (rad) {
    const r: Partial<Record<Corner, number>> = {};
    for (const c of CORNERS) if (typeof obj(rad.r)[c] === "number") r[c] = size(obj(rad.r)[c]);
    f.radius = { note: text(rad.note), corners: some(rad.corners, CORNERS), same: rad.same !== false, r, later: later(rad) };
  }
  const hob = get("hob") as Raw | null;
  if (hob) f.hob = { ...box(hob), later: later(hob), note: text(hob.note) };
  const sink = get("sink") as Raw | null;
  if (sink) {
    const own = sink.own === true;
    const fit = one(sink.fit, ["under", "over", "belfast"] as const, "under");
    const series = own ? null : one(sink.series, FIT_SERIES[fit], FIT_SERIES[fit][0]);
    const model = own ? null : (modelOf(series, String(sink.model)) ?? SERIES[series!].models[0]);
    const tap = sink.tap ? obj(sink.tap) : null;
    const groove = (v: unknown) => (v ? one(v, [350, 400] as const, 400) : null);
    f.sink = {
      ...box(sink),
      ...(model ? { w: model.w, d: model.d } : {}),
      later: later(sink),
      note: text(sink.note),
      own,
      fit,
      series,
      model: model?.id ?? null,
      radius: model ? (model.radius ?? 15) : num(sink.radius, 0, 500, 15),
      tap: tap && { center: tap.center === true, later: later(tap), left: size(tap.left), back: size(tap.back), dia: size(tap.dia, 35) },
      grooveRight: groove(sink.grooveRight),
      grooveLeft: groove(sink.grooveLeft),
    };
  }
  const holes = get("holes") as Raw | null;
  if (holes) f.holes = { note: text(holes.note), items: list(holes.items).map((x, i) => ({ id: i + 1, left: size(x.left), back: size(x.back), dia: size(x.dia, 35), later: later(x) })) };
  const joints = get("joints") as Raw | null;
  if (joints) f.joints = { note: text(joints.note), type: joints.type ? one(joints.type, ["standard", "cookie", "combo"] as const, "standard") : null, spots: some(joints.spots, SPOTS) };
  const irr = get("irregular") as Raw | null;
  if (irr)
    f.irregular = {
      note: text(irr.note),
      items: list(irr.items).map((x, i) => ({ id: i + 1, ...box(x), shape: one(x.shape, ["rectangle", "circle"] as const, "rectangle"), r: size(x.r, 50), later: later(x) })),
    };
  const ang = get("angled") as Raw | null;
  if (ang)
    f.angled = {
      note: text(ang.note),
      items: list(ang.items).map((x, i) => ({ id: i + 1, edge: one(x.edge, SIDES, "right"), corner: one(x.corner, CORNERS, "back-right"), depth: size(x.depth), later: later(x) })),
    };
  return f;
}

export function readDesign(raw: unknown): Design | null {
  const o = obj(raw);
  if (!SHAPES.includes(o.shape as Shape)) return null;
  const shape = o.shape as Shape;
  // Links made before there was a choice are Prime Oak.
  const product = isProduct(o.product) ? o.product : FIRST_PRODUCT;
  const known = (v: unknown, id: string) => one(v, [...new Set(productOf(id).boards.map((b) => b.thickness))], usualThickness(productOf(id)));
  const thickness = known(o.thickness, product);
  const own = obj(o.other).product;
  const other = isProduct(own) && shape !== "single" ? { product: own, thickness: known(obj(o.other).thickness, own) } : null;
  const dflt = defaultSizes(shape, product, other?.product, thickness);
  const sizes = { ...dflt };
  for (const t of TOPS) {
    const s = obj(obj(o.sizes)[t]);
    sizes[t] = { length: num(s.length, 1, 9999, dflt[t].length), depth: num(s.depth, 1, 9999, dflt[t].depth) };
  }
  const at = o.islandAt ? obj(o.islandAt) : null;
  const joins: Design["joins"] = {};
  for (const t of TOPS) {
    const j = obj(obj(o.joins)[t]);
    if (j.type) joins[t] = { at: typeof j.at === "number" ? size(j.at) : null, type: one(j.type, ["standard", "cookie", "combo"] as const, "standard") };
  }
  const walls: Design["walls"] = {};
  for (const t of TOPS) {
    const w = obj(obj(o.walls)[t]);
    if (w.cover === "upstand" || w.cover === "splashback") walls[t] = { cover: w.cover, height: size(w.height) };
    // Links made when it was upstands on every wall or none.
    else if (o.upstands === true && t !== "I") walls[t] = { cover: "upstand", height: 0 };
  }
  const boards: Design["boards"] = {};
  for (const t of TOPS) {
    const b = obj(obj(o.boards)[t]);
    if (typeof b.length === "number" && typeof b.width === "number") boards[t] = { length: b.length, width: b.width };
  }
  const shared: Design["shared"] = {};
  for (const t of TOPS) {
    const others = some(obj(o.shared)[t], TOPS).filter((x) => x !== t);
    if (others.length && boards[t]) shared[t] = others;
  }
  const f = obj(o.features);
  const d: Design = {
    shape,
    sizes,
    boards,
    shared,
    island: o.island === true && shape !== "galley" && shape !== "single",
    product,
    thickness,
    other,
    sized: o.sized === true,
    islandAt: at ? { x: num(at.x, -9999, 9999, 0), z: num(at.z, -9999, 9999, 0) } : null,
    joinOk: some(o.joinOk, TOPS),
    joins,
    features: { A: readFeatures(f.A), B: readFeatures(f.B), C: readFeatures(f.C), I: readFeatures(f.I) },
    walls,
    trim: o.trim === true,
  };
  for (const id of TOPS) d.features[id] = suited(stuffOf(d, id).product, d.features[id]);
  d.walls = keepWalls(d).walls;
  for (const id of TOPS) if (!pickedBoard(d, id)) {
      delete d.boards[id];
      delete d.shared[id];
    }
  return d;
}

const slimFeatures = (f: Features): Record<string, unknown> => ({
  ...Object.fromEntries(Object.entries(f).filter(([, v]) => v !== null)),
  ...(f.cut?.custom ? { cut: { ...f.cut, custom: f.cut.custom.map((o) => ({ ...o, features: o.features && slimFeatures(o.features) })) } } : {}),
});
/** The same design without its empty features, so links stay short. */
export const slim = (d: Design) => ({
  ...d,
  features: Object.fromEntries(TOPS.map((t) => [t, slimFeatures(d.features[t])] as const).filter(([, v]) => Object.keys(v).length)),
});
