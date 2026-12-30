// Every worktop that is in stock, with its sizes and prices. products.json is a copy of the shop, made by
// scripts/read_shop.py. The live builder must read prices and stock from the shop itself.
// All money is in pence, all sizes in millimetres.
import data from "./products.json";

export type Thickness = number;
export type Kind = "wood" | "compact" | "laminate" | "surface";

export interface Board {
  length: number;
  width: number;
  thickness: Thickness;
  price: number;
  /** The crossed-out price, when it is on offer. */
  was?: number;
  inStock: boolean;
}
/** An upstand or a splashback, sold by the length. */
export interface Strip {
  length: number;
  height: number;
  thickness: number;
  price: number;
}
export interface Product {
  id: string;
  kind: Kind;
  /** As the shop writes it. */
  name: string;
  boards: Board[];
  /** The matching upstands the shop has in stock, and the splashbacks. Often there are none. */
  upstands: Strip[];
  splashbacks: Strip[];
}

const KINDS: Kind[] = ["wood", "compact", "laminate", "surface"];
export const KIND_NAME: Record<Kind, string> = { wood: "Solid Wood", compact: "Compact Laminate", laminate: "Laminate", surface: "Solid Surface" };

const strips = (all: number[][]): Strip[] => all.map(([length, height, thickness, price]) => ({ length, height, thickness, price }));

export const PRODUCTS: Product[] = data.products.map((p) => ({
  id: p.id,
  kind: KINDS.find((k) => k === p.kind)!,
  name: p.name,
  boards: (p.boards as [number, number, number, number, number | null, boolean][]).map(([length, width, thickness, price, was, inStock]) => ({ length, width, thickness, price, ...(was ? { was } : {}), inStock })),
  upstands: strips(p.upstands),
  splashbacks: strips(p.splashbacks),
}));
const BY_ID = new Map(PRODUCTS.map((p) => [p.id, p]));
export const FIRST_PRODUCT = "prime-oak-worktop";
export const productOf = (id: string): Product => BY_ID.get(id) ?? BY_ID.get(FIRST_PRODUCT)!;
export const isProduct = (id: unknown): id is string => typeof id === "string" && BY_ID.has(id);

/** The thicknesses we can supply today, thinnest first. */
export const thicknesses = (p: Product): Thickness[] => [...new Set(p.boards.filter((b) => b.inStock).map((b) => b.thickness))].sort((a, b) => a - b);
/** The thickness with the most boards in stock. */
export const usualThickness = (p: Product): Thickness => {
  const count = (t: Thickness) => p.boards.filter((b) => b.inStock && b.thickness === t).length;
  return thicknesses(p).sort((a, b) => count(b) - count(a) || b - a)[0];
};
/** The live builder adds "Worktop" when the name has none, as in Gold Vein Compact Worktop. */
export const worktopName = (name: string) => (/worktop/i.test(name) ? name : `${name} Worktop`);
export const fromPrice = (p: Product) => Math.min(...p.boards.filter((b) => b.inStock).map((b) => b.price));

/** The usual depth of a worktop on a wall, and of an island, so the first estimate fits a normal board. */
export const USUAL_DEPTH: Record<Kind, { wall: number; island: number }> = {
  wood: { wall: 620, island: 930 },
  compact: { wall: 645, island: 950 },
  laminate: { wall: 600, island: 900 },
  surface: { wall: 650, island: 900 },
};

export const CHECKED_ON = new Date(`${data.checked}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** The live builder's own price list, checked line by line on 30 Dec 2026. */
export const FEES = {
  /** The first cut on each worktop, then every further cut on the same one. */
  firstCut: 1795,
  nextCut: 1250,
  edgePerMetre: 950,
  /** Compact laminate and solid surface have a bevel in place of an edge profile. */
  bevelPerMetre: 1200,
  oil: { 3: 2520, 5: 3600 },
  oilWas: { 3: 2800, 5: 4000 },
  /** By the width after cutting, widest first: each price starts at its width. */
  bars: [
    { from: 1240, 1: 6500, 2: 9500, 3: 11500 },
    { from: 930, 1: 5500, 2: 7500, 3: 9500 },
    { from: 720, 1: 4500, 2: 6800, 3: 7800 },
    { from: 0, 1: 4000, 2: 6500, 3: 7600 },
  ],
  ellipseEnd: 5950,
  radiusCorner: 2500,
  hobCutout: 6500,
  sinkCutout: 6500,
  sinkTap: 1350,
  sinkTapWas: 1500,
  groove: 3150,
  grooveWas: 3500,
  hole: 1600,
  /** For one side. A joint has two. */
  joint: { standard: 3700, cookie: 3000, combo: 5800 },
  irregular: 4800,
  angled: 4500,
} as const;

export const pounds = (pence: number) =>
  "£" + (pence / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const mm = (n: number) => Math.round(n).toLocaleString("en-GB");

/** A size the way the shop writes it: 3M x 620 x 40mm */
export const sizeName = (length: number, width: number, thickness: number) => `${length / 1000}M x ${width} x ${thickness}mm`;
