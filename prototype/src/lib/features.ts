// The live builder's features: names, options and sinks, copied from
// builder.houseofworktops.co.uk on 29 Dec 2026. Keep the wording the same as live.
import type { Corner, EdgeId, FeatureId, JointType, Side, SinkFit, Spot } from "./design";

export interface Tool {
  id: FeatureId;
  icon: string;
  /** In the list of tools. */
  name: string;
  /** In the customer's selection. */
  title: string;
  text: string;
  star?: boolean;
}

export const TOOLS: Tool[] = [
  { id: "cut", icon: "cut_to_size", name: "Cut to size", title: "Cut to Size", star: true, text: "Please enter the sizes below to cut the worktop. All sizes are in millimetres." },
  { id: "edge", icon: "edge_profile", name: "Edge profile", title: "Edge Profile", star: true, text: "Choose an edge profile and the sides it should be applied to." },
  { id: "bevel", icon: "edge_profile", name: "Bevel edge", title: "Bevel Edge", star: true, text: "Select the edges to apply Bevel edge" },
  { id: "oil", icon: "oiling", name: "Oiling", title: "Oiling", star: true, text: "Please select the type of oiling that you would like to add to your worktop." },
  {
    id: "bar",
    icon: "steel_reinforcement",
    name: "Steel reinforcement (T-bar)",
    title: "T-Bar Steel Reinforcement",
    star: true,
    text: "We engrave a 6mm thick steel bar flush within the underside of your worktop. The bars prevent bowing or other deformations over the years. We recommend it for all wood worktops, but especially for kitchen islands, breakfast bars, tables, or desks of any kind.",
  },
  {
    id: "ellipse",
    icon: "ellipse_end",
    name: "Ellipse ends",
    title: "Ellipse Ends",
    text: "A curved ellipse end is an ideal way to minimise sharp edges on worktops, breakfast bars, islands, tables etc. and can also optimise available room in smaller spaces. You can add a curve to one or both ends.",
  },
  { id: "radius", icon: "radius_corner", name: "Radius corners", title: "Radius Corners", text: "Round off one or more corners to your chosen radius." },
  { id: "hob", icon: "hob_cut", name: "Hob cutout", title: "Hob Cutout", text: "Please select the length and the position of the hob cut." },
  { id: "sink", icon: "sink_cut", name: "Sink cutout", title: "Sink Cutout", text: "Please select the type, length and placement of the sink cut." },
  { id: "holes", icon: "tap_holes", name: "Tap/cable holes", title: "Tap/Cable Holes", text: "Please add the position and the diameter of the tap hole / cable hole." },
  { id: "joints", icon: "butt_joints", name: "Butt joints", title: "Butt Joints", text: "Butt joint cut-outs will be made to the underside of the worktop." },
  { id: "irregular", icon: "irregular_cut", name: "Irregular/scribe cuts", title: "Irregular/Scribe Cut", text: "Please enter the size and position of the cut. All sizes are in millimetres." },
  { id: "angled", icon: "angled_cut", name: "Angled cuts", title: "Angled Cuts", text: "Please enter the size and position of the cut." },
];
export const TOOL = Object.fromEntries(TOOLS.map((t) => [t.id, t])) as Record<FeatureId, Tool>;

export const SIDES: Side[] = ["back", "face", "left", "right"];
export const SIDE_NAME: Record<Side, string> = { back: "Back", face: "Face", left: "Left", right: "Right" };
export const CORNERS: Corner[] = ["back-left", "back-right", "face-left", "face-right"];
export const CORNER_NAME: Record<Corner, string> = { "back-left": "Back Left", "back-right": "Back Right", "face-left": "Face Left", "face-right": "Face Right" };
export const SPOTS: Spot[] = ["top-left", "top-center", "top-right", "middle-left", "middle-right", "bottom-left", "bottom-center", "bottom-right"];
export const SPOT_NAME: Record<Spot, string> = {
  "top-left": "Top Left",
  "top-center": "Top Centre",
  "top-right": "Top Right",
  "middle-left": "Middle Left",
  "middle-right": "Middle Right",
  "bottom-left": "Bottom Left",
  "bottom-center": "Bottom Centre",
  "bottom-right": "Bottom Right",
};

/** Live does not say how deep its bevel is. 2mm matches its photos. */
export const BEVEL = 2;

export type Cut = { kind: "round" | "chamfer"; size: number };
export const EDGES: { id: EdgeId; name: string; top: Cut; bottom: Cut | null }[] = [
  { id: "pencil-top", name: "Single Pencil Top R3mm", top: { kind: "round", size: 3 }, bottom: null },
  { id: "round-top", name: "Rounded Edge Top R6mm", top: { kind: "round", size: 6 }, bottom: null },
  { id: "chamfer-6", name: "6mm Chamfered Edge Profile", top: { kind: "chamfer", size: 6 }, bottom: null },
  { id: "chamfer-12", name: "12mm Chamfered Edge Profile", top: { kind: "chamfer", size: 12 }, bottom: null },
  { id: "pencil-both", name: "Single Pencil Top and Bottom R3mm", top: { kind: "round", size: 3 }, bottom: { kind: "round", size: 3 } },
  { id: "round-both", name: "Rounded Edge Top and Bottom R6mm", top: { kind: "round", size: 6 }, bottom: { kind: "round", size: 6 } },
];
export const EDGE = Object.fromEntries(EDGES.map((e) => [e.id, e])) as Record<EdgeId, (typeof EDGES)[number]>;

export const OIL_NAME = { 3: "3-Coat Oiling", 5: "SmoothGuard 5X Oiling System" } as const;
export const JOINT_NAME: Record<JointType, string> = { standard: "Butt joint", cookie: "Cookie dowels", combo: "Butt joints + Cookie dowels" };
export const RADII = [20, 30, 40, 60, 70, 80, 100, 120, 140];

export const FIT_NAME: Record<SinkFit, string> = { under: "Undermount", over: "Overmount", belfast: "Belfast" };
export interface SinkModel {
  id: string;
  name: string;
  /** Length, width and height of the sink. */
  w: number;
  d: number;
  h: number;
  price: number;
  /** The corners of its cut-out, set by the sink. The Line Series sits on top, so it has none. */
  radius: number | null;
}
const m = (id: string, name: string, w: number, d: number, h: number, pounds: number, radius: number | null = null): SinkModel => ({ id, name, w, d, h, price: pounds * 100, radius });
export const SERIES: Record<string, { name: string; models: SinkModel[] }> = {
  micro: {
    name: "Micro Series",
    models: [m("me400", "Sink ME400", 400, 400, 215, 100, 20), m("me450", "Sink ME450", 400, 450, 215, 110, 20), m("me500", "Sink ME500", 500, 400, 215, 125, 15)],
  },
  undermount: {
    name: "Undermount Series",
    models: [m("d400", "D400", 400, 400, 190, 80, 50), m("d450", "D450", 450, 400, 190, 90, 50), m("d500", "D500", 500, 400, 190, 100, 50)],
  },
  line: {
    name: "Line Series",
    models: [
      m("ln1000-500-15-left", "Sink LN1000.500.15 (Left)", 982, 482, 185, 130),
      m("ln1000-500-15-right", "Sink LN1000.500.15 (Right)", 982, 482, 185, 130),
      m("ln1000-500-left", "Sink LN1000.500 (Left)", 982, 482, 185, 120),
      m("ln1000-500-right", "Sink LN1000.500 (Right)", 982, 482, 185, 120),
      m("ln860-500-left", "Sink LN860.500 (Left)", 842, 482, 185, 95),
      m("ln860-500-right", "Sink LN860.500 (Right)", 842, 482, 185, 95),
    ],
  },
};
export const FIT_SERIES: Record<SinkFit, string[]> = { under: ["micro", "undermount"], over: ["micro", "line"], belfast: ["micro", "undermount"] };
export const modelOf = (series: string | null, id: string | null) => SERIES[series ?? ""]?.models.find((x) => x.id === id) ?? null;
/** Live allows this many angled cuts on one piece. */
export const MOST_ANGLES = 2;
export const GROOVES = [350, 400] as const;
