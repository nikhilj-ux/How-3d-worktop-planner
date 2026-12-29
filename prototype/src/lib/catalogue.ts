// Prime Oak boards, copied from the cut-list calculator's catalogue on 29 Dec 2026.
// A snapshot for the prototype: the live builder must read prices and stock from the shop.
// All money is in pence, all sizes in millimetres.

export type Thickness = 20 | 27 | 40;

export interface Board {
  length: number;
  width: number;
  thickness: Thickness;
  price: number;
  /** The crossed-out price, when it is on offer. */
  was?: number;
  inStock: boolean;
}

const row = (length: number, width: number, thickness: Thickness, pounds: number, inStock = true): Board => ({
  length,
  width,
  thickness,
  price: Math.round(pounds * 100),
  inStock,
});

export const CHECKED_ON = "29 December 2026";

export const BOARDS: Board[] = [
  row(4000, 620, 20, 310, false),
  row(3000, 620, 20, 230),
  row(2000, 620, 20, 160),
  row(4000, 720, 27, 430, false),
  row(4000, 620, 27, 295),
  row(3000, 1240, 27, 530),
  row(3000, 930, 27, 350, false),
  row(3000, 720, 27, 290, false),
  row(3000, 620, 27, 220, false),
  row(2000, 1240, 27, 410),
  row(2000, 930, 27, 240, false),
  row(2000, 720, 27, 215),
  row(2000, 620, 27, 165),
  row(1500, 1240, 27, 360),
  row(1500, 930, 27, 210, false),
  row(1500, 720, 27, 190, false),
  row(1500, 620, 27, 150, false),
  row(4000, 720, 40, 540),
  { ...row(4000, 620, 40, 394.25), was: 41500 },
  row(3000, 1240, 40, 750),
  row(3000, 930, 40, 460.4),
  row(3000, 720, 40, 340),
  { ...row(3000, 620, 40, 261.25), was: 27500 },
  row(2000, 1240, 40, 500),
  row(2000, 930, 40, 316.2),
  row(2000, 720, 40, 245),
  row(2000, 620, 40, 215),
  row(1500, 1240, 40, 400),
  row(1500, 930, 40, 298),
  row(1500, 720, 40, 220),
  row(1500, 620, 40, 190),
  row(1000, 620, 40, 130),
];

/** Read from the live builder on 29 Dec 2026. */
export const FEES = {
  /** The first cut on each worktop, then every further cut on the same one. */
  firstCut: 1795,
  nextCut: 1250,
  edgePerMetre: 950,
  oil: { 3: 2520, 5: 3600 },
  oilWas: { 3: 2800, 5: 4000 },
  bars: { 1: 6500, 2: 9500, 3: 11500 },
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
  /** Not on the live builder. */
  upstand3m: 4500,
} as const;

export const pounds = (pence: number) =>
  "£" + (pence / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const mm = (n: number) => Math.round(n).toLocaleString("en-GB");

/** A size the way the shop writes it: 3M x 620 x 40mm */
export const sizeName = (length: number, width: number, thickness: number) => `${length / 1000}M x ${width} x ${thickness}mm`;
