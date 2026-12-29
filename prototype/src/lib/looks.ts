// How each worktop looks: its picture, its cut edges and how it catches the light. Pictures are made by the scripts
// in blender/textures. Cores and front edges are read from the shop's specification and photos.
import { productOf } from "./catalogue";

export interface Look {
  /** The picture in public/textures, without its ending. Null when the worktop is one plain colour. */
  picture: string | null;
  color?: string;
  /** The real size of the picture, in millimetres: along the worktop, then front to back. */
  tile: [number, number];
  /** What a cut edge shows. */
  edge: "end-grain" | "core" | "chipboard" | "through";
  /** The colour of a compact laminate's solid core. */
  core?: string;
  /** Laminate only: the shape of the front edge. */
  front?: "round" | "square";
  rough: number;
  /** For textured finishes: how much of the picture stands up from the surface. */
  bump?: number;
  /** Solid wood: where each row of staves starts, in millimetres from the top of the picture. */
  rows?: number[];
}

const BIG: [number, number] = [4000, 1300];
const MEDIUM: [number, number] = [2000, 1300];
const FINE: [number, number] = [1000, 1000];
const WHITE = "#d9d6cf";
const BLACK = "#131314";

const STAVES = Array.from({ length: 32 }, (_, i) => i * 40);
/** Full stave planks are 60 to 150mm wide. Printed by blender/textures/planks.py. */
const PLANKS: Record<string, number[]> = {
  "full-stave-deluxe-rustic-oak-worktop": [0.0, 74.7, 152.4, 235.4, 314.0, 398.5, 481.0, 556.7, 652.9, 739.4, 842.9, 943.5, 1021.2, 1110.0, 1199.9],
  "full-stave-deluxe-oak-worktop": [0.0, 103.0, 156.8, 253.0, 361.4, 438.1, 536.2, 651.0, 748.2, 839.0, 887.8, 997.2, 1072.4, 1164.3],
};
const wood = (id: string): Look => ({ picture: id, tile: [4000, 1280], edge: "end-grain", rough: 0.5, rows: PLANKS[id] ?? STAVES });

const compact = (core: string, tile = BIG, more: Partial<Look> = {}): Partial<Look> => ({ tile, edge: "core", core, rough: 0.46, ...more });
const laminate = (front: "round" | "square", tile = BIG, more: Partial<Look> = {}): Partial<Look> => ({ tile, edge: "chipboard", front, rough: 0.4, ...more });
const surface = (more: Partial<Look> = {}): Partial<Look> => ({ tile: BIG, edge: "through", rough: 0.42, ...more });

const LOOKS: Record<string, Partial<Look>> = {
  "gold-vein-compact": compact(WHITE),
  "athena-marble-compact": compact(WHITE),
  "beige-gold-compact": compact(WHITE),
  "bella-bianche-compact": compact(WHITE),
  "bella-bianche-compact-lightly-textured": compact(WHITE, BIG, { picture: "bella-bianche-compact", rough: 0.58, bump: 3 }),
  "calacatta-marble-compact": compact(WHITE),
  "lucida-white-compact": compact(WHITE, FINE),
  "magma-rodolit-compact": compact(BLACK),
  "black-gold-compact": compact(BLACK),
  "carrera-marble-compact-white-core": compact(WHITE),
  "carrera-marble-compact-dark-core": compact(BLACK, BIG, { picture: "carrera-marble-compact-white-core" }),
  "volcanic-gold-compact": compact(BLACK, BIG, { rough: 0.55, bump: 5 }),
  "copper-stone-compact": compact(BLACK),
  "crystal-spark-compact": compact(WHITE, MEDIUM),
  "lava-stone-compact": compact(BLACK, MEDIUM),
  // The shop gives no core for the next few. Their photos show black.
  "pure-black-compact": compact(BLACK, FINE, { rough: 0.5, bump: 9 }),
  "alpine-white-compact": compact(WHITE, FINE, { picture: null, color: "#eceae5" }),
  "cloudy-cement-compact-laminate": compact(BLACK, BIG, { rough: 0.55, bump: 3 }),
  "creamy-carrara-compact": compact(WHITE),
  "white-quartz-compact": compact(WHITE, FINE),
  "distressed-oak-compact-laminate": compact(BLACK, BIG, { rough: 0.52, bump: 2 }),
  "terra-concrete-compact-laminate": compact(BLACK),
  "terrazzo-worktop-compact-laminate": compact(BLACK, MEDIUM),
  "grey-crystal-compact": compact(BLACK, MEDIUM),
  "white-terrazzo-compact": compact(WHITE, FINE),
  "calacatta-veined-solid-surface": surface(),
  "carrara-solid-surface": surface(),
  "pure-white-laminate": laminate("round", FINE, { picture: null, color: "#eeeeec" }),
  "white-sparkle": laminate("square", FINE),
  "white-veilstone-laminate": laminate("square"),
  "bella-bianche-laminate": laminate("round"),
  "full-stave-rustic-oak-laminate": laminate("round", BIG, { rough: 0.5 }),
  "greek-marble-laminate": laminate("round"),
  "italian-marble-laminate": laminate("round"),
  "black-walnut-laminate-worktop": laminate("round", BIG, { rough: 0.5 }),
  "distressed-oak": laminate("round", BIG, { rough: 0.5 }),
  "black-granite-laminate": laminate("round", FINE, { rough: 0.34 }),
  "grey-slate-laminate-worktop": laminate("square", MEDIUM),
  "trebbia-stone-laminate-worktop": laminate("square", MEDIUM),
  "black-sparkle-laminate": laminate("round", FINE, { rough: 0.3 }),
};

const made = new Map<string, Look>();
/** The same object every time, so shapes are only worked out again when something changes. */
export function lookOf(product: string): Look {
  const p = productOf(product);
  const look = made.get(p.id) ?? (p.kind === "wood" ? wood(p.id) : { picture: p.id, tile: BIG, edge: "through" as const, rough: 0.5, ...LOOKS[p.id] });
  made.set(p.id, look);
  return look;
}

/** A drainage groove cuts through the surface, so it shows the wood or the core underneath, a little in shadow. */
export function grooveColor(product: string): string {
  const look = lookOf(product);
  if (look.edge === "end-grain") return GROOVE_WOOD[product] ?? "#8a5a33";
  if (look.edge === "core") return look.core === BLACK ? "#0b0b0c" : "#c3c0b9";
  return "#c6c5c1";
}
const GROOVE_WOOD: Record<string, string> = {
  "walnut-worktop": "#4a3123",
  "iroko-worktop": "#5a321b",
  "black-oak-worktop": "#17110e",
  "black-ash-worktop": "#24100b",
  "ash-worktop": "#a98a66",
  "beech-worktop": "#a5744a",
  "prime-beech-worktop": "#a5744a",
};
