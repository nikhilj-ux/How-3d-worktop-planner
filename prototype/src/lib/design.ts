import type { Thickness } from "./catalogue";

export type Shape = "straight" | "l-left" | "l-right" | "u" | "galley";
export type TopId = "A" | "B" | "C" | "I";
export type SinkFit = "under" | "over" | "belfast";
export type EdgeProfile = "square" | "pencil" | "round";

export interface Size {
  /** Wall length for worktops on a wall, finished length for the island. */
  length: number;
  depth: number;
}

export interface Cutout {
  top: TopId;
  w: number;
  d: number;
  /** From the left end of the worktop, standing in front of it. */
  left: number;
  front: number;
}

export interface Sink extends Cutout {
  fit: SinkFit;
  own: boolean;
  radius: number;
  tap: boolean;
}

export interface Hole {
  id: number;
  top: TopId;
  use: "tap" | "cable";
  dia: number;
  /** To the middle of the hole. */
  left: number;
  back: number;
}

export interface Design {
  shape: Shape;
  island: boolean;
  thickness: Thickness;
  sizes: Record<TopId, Size>;
  /** True once a size has been typed, so changing shape keeps it. */
  sized: boolean;
  /** Back left corner of the island in the room, or null for our usual place. */
  islandAt: { x: number; z: number } | null;
  /** Worktops the customer agreed to have in two pieces. */
  joinOk: TopId[];
  sink: Sink | null;
  hob: Cutout | null;
  holes: Hole[];
  cornerJoint: boolean;
  upstands: boolean;
  edge: EdgeProfile;
  oil: boolean;
  rounded: { tops: TopId[]; radius: number };
  offcutPieces: boolean;
}

export const TOP_NAME: Record<TopId, string> = { A: "Worktop A", B: "Worktop B", C: "Worktop C", I: "Island" };

export function defaultSizes(shape: Shape): Record<TopId, Size> {
  const wide = shape === "u";
  return {
    A: { length: wide ? 4010 : 3005, depth: 620 },
    B: { length: shape === "galley" ? 3005 : 2405, depth: 620 },
    C: { length: 2405, depth: 620 },
    I: wide ? { length: 1000, depth: 620 } : { length: 1500, depth: 930 },
  };
}

export const newDesign = (): Design => ({
  shape: "l-left",
  island: true,
  thickness: 40,
  sizes: defaultSizes("l-left"),
  sized: false,
  islandAt: null,
  joinOk: [],
  sink: null,
  hob: null,
  holes: [],
  cornerJoint: false,
  upstands: false,
  edge: "square",
  oil: false,
  rounded: { tops: [], radius: 80 },
  offcutPieces: false,
});

export const SINK_FIT: Record<SinkFit, { label: string; front: number; w: number; d: number; radius: number }> = {
  under: { label: "Undermount", front: 85, w: 500, d: 400, radius: 20 },
  over: { label: "Overmount", front: 60, w: 500, d: 400, radius: 20 },
  belfast: { label: "Belfast", front: 0, w: 540, d: 440, radius: 15 },
};
export const HOB = { front: 60, w: 560, d: 490 };

// ---------- reading a design from a link or from storage: never trust it ----------
const SHAPES: Shape[] = ["straight", "l-left", "l-right", "u", "galley"];
const TOPS: TopId[] = ["A", "B", "C", "I"];
type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const num = (v: unknown, lo: number, hi: number, or: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : or;
const one = <T,>(v: unknown, all: readonly T[], or: T): T => (all.includes(v as T) ? (v as T) : or);
const tops = (v: unknown): TopId[] => (Array.isArray(v) ? TOPS.filter((t) => v.includes(t)) : []);

function readCutout(v: unknown, or: { w: number; d: number; front: number }): Cutout | null {
  if (!v || typeof v !== "object") return null;
  const o = obj(v);
  return {
    top: one(o.top, TOPS, "A"),
    w: num(o.w, 100, 2000, or.w),
    d: num(o.d, 100, 1200, or.d),
    left: num(o.left, 0, 9000, 0),
    front: num(o.front, 0, 1200, or.front),
  };
}

export function readDesign(raw: unknown): Design | null {
  const o = obj(raw);
  if (!SHAPES.includes(o.shape as Shape)) return null;
  const base = newDesign();
  const shape = o.shape as Shape;
  const dflt = defaultSizes(shape);
  const sizes = { ...dflt };
  for (const t of TOPS) {
    const s = obj(obj(o.sizes)[t]);
    sizes[t] = { length: num(s.length, 1, 9999, dflt[t].length), depth: num(s.depth, 1, 9999, dflt[t].depth) };
  }
  const at = o.islandAt ? obj(o.islandAt) : null;
  const sinkRaw = obj(o.sink);
  const fit = one(sinkRaw.fit, ["under", "over", "belfast"] as const, "under");
  const cut = readCutout(o.sink, SINK_FIT[fit]);
  const holes = Array.isArray(o.holes) ? o.holes.slice(0, 8) : [];
  const rounded = obj(o.rounded);
  return {
    ...base,
    shape,
    sizes,
    island: o.island === true && shape !== "galley",
    thickness: one(o.thickness, [20, 27, 40] as const, 40),
    sized: o.sized === true,
    islandAt: at ? { x: num(at.x, -9999, 9999, 0), z: num(at.z, -9999, 9999, 0) } : null,
    joinOk: tops(o.joinOk),
    sink: cut && {
      ...cut,
      fit,
      own: sinkRaw.own === true,
      radius: num(sinkRaw.radius, 1, 50, 20),
      tap: sinkRaw.tap === true,
    },
    hob: readCutout(o.hob, HOB),
    holes: holes.map((h, i) => {
      const x = obj(h);
      return {
        id: i + 1,
        top: one(x.top, TOPS, "A"),
        use: one(x.use, ["tap", "cable"] as const, "tap"),
        dia: num(x.dia, 10, 100, 35),
        left: num(x.left, 0, 9000, 0),
        back: num(x.back, 0, 1200, 60),
      };
    }),
    cornerJoint: o.cornerJoint === true,
    upstands: o.upstands === true,
    edge: one(o.edge, ["square", "pencil", "round"] as const, "square"),
    oil: o.oil === true,
    rounded: { tops: tops(rounded.tops), radius: num(rounded.radius, 10, 300, 80) },
    offcutPieces: o.offcutPieces === true,
  };
}
