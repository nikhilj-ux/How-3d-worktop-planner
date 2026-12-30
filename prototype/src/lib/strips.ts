// Upstands and splashbacks: which ones there are for each wall, how much each wall needs, and the fewest lengths to buy.
// Only what the shop has in stock is ever offered. Both are bought by the length, and only the length is cut.
import { FEES, productOf, worktopName, type Strip } from "./catalogue";
import { stuffOf, topName, type Cover, type Design, type TopId } from "./design";
import { layout, type Top } from "./layout";
import { BLADE } from "./offcuts";

export const COVER_NAME: Record<Cover, string> = { upstand: "Upstand", splashback: "Splashback" };
/** A shorter piece than this would look like a mistake, so a join never leaves one. */
const SHORTEST = 300;

/** Every length in stock for this worktop. */
export const stripsOf = (product: string, cover: Cover): Strip[] => productOf(product)[cover === "upstand" ? "upstands" : "splashbacks"];
/** The heights it comes in, the usual one first: closest to the 600mm most are. */
export const heightsOf = (product: string, cover: Cover) => [...new Set(stripsOf(product, cover).map((s) => s.height))].sort((a, b) => Math.abs(a - 600) - Math.abs(b - 600));
/** What can go on a wall behind this worktop. Empty when nothing is in stock. */
export const coversOf = (product: string): Cover[] => (["upstand", "splashback"] as const).filter((c) => stripsOf(product, c).length);

export interface Wall {
  id: TopId;
  name: string;
  /** How much wall there is to cover. */
  length: number;
  product: string;
  covers: Cover[];
  /** What was chosen for it. */
  cover: Cover | null;
  height: number;
  thickness: number;
}

/** The walls behind the worktops, from corner to end. One worktop on its own has its back edge. */
export function wallsOf(d: Design): Wall[] {
  const { tops } = layout(d);
  const on = (t: Top) => {
    const { product } = stuffOf(d, t.id);
    const pick = d.walls[t.id];
    const strip = pick && stripsOf(product, pick.cover).find((s) => s.height === pick.height);
    return { product, cover: strip ? pick.cover : null, height: strip?.height ?? 0, thickness: strip?.thickness ?? 0 };
  };
  const a = tops.find((t) => t.id === "A");
  return tops
    .filter((t) => t.id !== "I")
    .map((t) => {
      const mine = on(t);
      const corner = t.leftEnd === "stops" || t.rightEnd === "stops";
      // It carries on behind Worktop A to the corner, and stops at whatever is on that wall.
      const length = corner && a ? t.length + a.depth - on(a).thickness : t.length;
      return { id: t.id, name: d.shape === "single" ? "Back of your worktop" : `Wall behind ${topName(d, t.id)}`, length, covers: coversOf(mine.product), ...mine };
    });
}

export interface Part {
  wall: TopId;
  length: number;
}
export interface Length {
  strip: Strip;
  parts: Part[];
  /** Left over at the end. */
  rest: number;
}
export interface StripPlan {
  lengths: Length[];
  cuts: number;
  /** How many places two pieces meet on one wall. */
  joins: number;
}

/** What the saw charges on live for any cutting: £17.95 for the first cut, then £12.50 each. */
export const cutFee = (cuts: number) => (cuts ? FEES.firstCut + (cuts - 1) * FEES.nextCut : 0);

/** The ways to make one wall from these lengths: in one piece if any is long enough, or whole lengths and the rest. */
function ways(length: number, strips: Strip[]): number[][] {
  const longest = Math.max(...strips.map((s) => s.length));
  if (length <= longest) return [[length]];
  const out = new Map<string, number[]>();
  for (const s of strips) {
    const parts: number[] = [];
    let left = length;
    while (left > longest) {
      parts.push(s.length);
      left -= s.length;
    }
    // Move the join along rather than finish with a sliver.
    if (left < SHORTEST) {
      const short = SHORTEST - left;
      parts[parts.length - 1] -= short;
      left = SHORTEST;
    }
    parts.push(left);
    out.set(parts.join(), parts);
  }
  const all = [...out.values()];
  const fewest = Math.min(...all.map((p) => p.length));
  return all.filter((p) => p.length === fewest);
}

/**
 * The cheapest lengths to buy. A wall is never joined when one length would do. After that, whatever costs least, counting
 * the cutting when we do it. One length can do several walls, with 4mm between them for the saw.
 */
export function planStrips(needs: Part[], strips: Strip[], cutting: boolean): StripPlan {
  const kinds = [...strips].sort((a, b) => a.price - b.price || a.length - b.length);
  const cutsIn = (n: number, rest: number) => n - 1 + (rest > 0 ? 1 : 0);
  let best: { cost: number; lengths: Length[]; cuts: number } | null = null;
  let tries = 60000;

  const pack = (todo: Part[]) => {
    const go = (i: number, open: { strip: Strip; parts: Part[]; rest: number }[], paid: number) => {
      if (tries-- <= 0 || (best && paid >= best.cost)) return;
      if (i === todo.length) {
        const cuts = open.reduce((a, o) => a + cutsIn(o.parts.length, o.rest), 0);
        const cost = paid + (cutting ? cutFee(cuts) : 0);
        if (!best || cost < best.cost) best = { cost, cuts, lengths: open.map((o) => ({ ...o, parts: [...o.parts] })) };
        return;
      }
      const p = todo[i];
      open.forEach((o, k) => {
        const rest = o.rest - BLADE - p.length;
        if (rest < 0) return;
        go(i + 1, open.map((x, j) => (j === k ? { ...x, parts: [...x.parts, p], rest } : x)), paid);
      });
      for (const strip of kinds) if (strip.length >= p.length) go(i + 1, [...open, { strip, parts: [p], rest: strip.length - p.length }], paid + strip.price);
    };
    go(0, [], 0);
  };
  // Every mix of ways to join the long walls. There are at most three walls, and few are that long.
  const mixes = needs.reduce<Part[][]>((all, n) => all.flatMap((m) => ways(n.length, strips).map((w) => [...m, ...w.map((length) => ({ wall: n.wall, length }))])), [[]]);
  for (const m of mixes) pack([...m].sort((a, b) => b.length - a.length));
  const { lengths, cuts } = best ?? { lengths: [], cuts: 0 };
  const pieces = (lengths as Length[]).reduce((a, l) => a + l.parts.length, 0);
  return { lengths, cuts, joins: pieces - needs.length };
}

export interface StripGroup {
  cover: Cover;
  product: string;
  worktop: string;
  height: number;
  thickness: number;
  walls: Wall[];
  plan: StripPlan;
  /** The lengths to buy, without cutting. */
  price: number;
  /** What cutting them all to size would add. */
  cutting: number;
}
const known = new WeakMap<Design, StripGroup[]>();

/** Everything chosen for the walls, one group for each kind to buy. */
export function stripGroups(d: Design): StripGroup[] {
  const done = known.get(d);
  if (done) return done;
  const groups = new Map<string, Wall[]>();
  for (const w of wallsOf(d)) {
    if (!w.cover) continue;
    const key = [w.product, w.cover, w.height].join();
    groups.set(key, [...(groups.get(key) ?? []), w]);
  }
  const out = [...groups.values()].map((walls): StripGroup => {
    const { product, cover, height, thickness } = walls[0];
    const strips = stripsOf(product, cover!).filter((s) => s.height === height);
    const plan = planStrips(walls.map((w) => ({ wall: w.id, length: w.length })), strips, d.trim);
    return { cover: cover!, product, worktop: worktopName(productOf(product).name), height, thickness, walls, plan, price: plan.lengths.reduce((a, l) => a + l.strip.price, 0), cutting: cutFee(plan.cuts) };
  });
  known.set(d, out);
  return out;
}

/** The pieces on one wall, from the left end of its worktop, so the 3D shows where they join. */
export function piecesOn(d: Design, id: TopId): number[] {
  return stripGroups(d)
    .flatMap((g) => g.plan.lengths.flatMap((l) => l.parts))
    .filter((p) => p.wall === id)
    .map((p) => p.length)
    .sort((a, b) => b - a);
}
