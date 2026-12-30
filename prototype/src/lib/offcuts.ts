// What is left of a board after the main cut, and whether the offcuts a customer wants to keep fit on it.
// Millimetres, from the left and from the back, with the main cut in the back left corner, as live draws it.
import type { OffcutPiece } from "./design";

/** What the saw takes with every cut. */
export const BLADE = 4;
/** The smallest offcut live offers or lets a customer ask for. */
export const OFFCUT_MIN = 20;

interface Size {
  length: number;
  width: number;
}
/** A board, and what is cut from it first. */
export interface Cut {
  board: Size;
  main: Size;
  /** Other worktops that come from the same board. */
  also?: Size[];
}
export interface Spot {
  /** The offcut's, or below zero for another worktop on the board: -2 for the first, then -3. */
  id: number;
  /** Which board it comes from. */
  board: number;
  x: number;
  y: number;
}
type Box = { board: number; x: number; y: number; w: number; h: number };

const left = (of: number, used: number) => Math.max(0, of - used - BLADE);

/** The biggest offcut across the full width, and the biggest along the full length. Zero when there is none. */
export const mostLeft = (cuts: Cut[]) => ({
  length: Math.max(0, ...cuts.map((c) => left(c.board.length, c.main.length))),
  width: Math.max(0, ...cuts.map((c) => left(c.board.width, c.main.width))),
});

/** What the customer gets when they take the offcuts as they are: the end piece, then the strip beside the main cut. */
export const asTheyAre = (cuts: Cut[]): Size[] =>
  cuts.flatMap((c) => {
    const end = left(c.board.length, c.main.length);
    const side = left(c.board.width, c.main.width);
    return [...(end >= OFFCUT_MIN ? [{ length: end, width: c.board.width }] : []), ...(side >= OFFCUT_MIN ? [{ length: c.main.length, width: side }] : [])];
  });

/** Where a first custom offcut starts: the end piece, or the whole strip when only the width is cut. */
export function firstOffcut(cuts: Cut[]): Size | null {
  if (cuts.some((x) => x.also?.length)) return fit(cuts, []).rest[0] ?? null;
  const c = cuts.find((x) => left(x.board.length, x.main.length) >= OFFCUT_MIN);
  if (c) return { length: left(c.board.length, c.main.length), width: c.board.width };
  const s = cuts.find((x) => left(x.board.width, x.main.width) >= OFFCUT_MIN);
  return s ? { length: s.board.length, width: left(s.board.width, s.main.width) } : null;
}

/** The two ways to saw off the main cut: across the board first, or along it first. */
const starts = (c: Cut, board: number): Box[][] => {
  const { length: L, width: W } = c.board;
  const { length: l, width: w } = c.main;
  const x = l + BLADE;
  const y = w + BLADE;
  const across = [{ board, x, y: 0, w: L - x, h: W }, { board, x: 0, y, w: l, h: W - y }];
  const along = [{ board, x: 0, y, w: L, h: W - y }, { board, x, y: 0, w: L - x, h: w }];
  return [across, along].map((all) => all.filter((b) => b.w > 0 && b.h > 0));
};

/** The two ways to saw one piece out of the corner of a bigger one, and what each leaves. */
function halves(b: Box, o: Size): Box[][] {
  const rx = o.length + BLADE;
  const ry = o.width + BLADE;
  const ways: Box[][] = [
    [{ ...b, x: b.x + rx, w: b.w - rx }, { ...b, y: b.y + ry, w: o.length, h: b.h - ry }],
    [{ ...b, y: b.y + ry, h: b.h - ry }, { ...b, x: b.x + rx, w: b.w - rx, h: o.width }],
  ];
  return ways.map((way) => way.filter((x) => x.w > 0 && x.h > 0));
}

/**
 * Finds a place for every offcut, sawing straight across a piece each time, as a panel saw does. The grain always runs
 * along the length, so nothing is turned round. Null when they do not all fit.
 */
function pack(cuts: Cut[], want: OffcutPiece[]): { spots: Spot[]; rest: Box[] } | null {
  // The biggest first finds a way sooner.
  const todo = [...want].sort((a, b) => b.length * b.width - a.length * a.width);
  let tries = 20000;
  const seen = new Set<string>();
  const go = (free: Box[], n: number): { spots: Spot[]; rest: Box[] } | null => {
    if (n === todo.length) return { spots: [], rest: free };
    if (tries-- <= 0) return null;
    const key = n + free.map((b) => `${b.board},${b.x},${b.y},${b.w},${b.h}`).sort().join(";");
    if (seen.has(key)) return null;
    seen.add(key);
    const o = todo[n];
    // Snuggest places first.
    const fits = free.filter((b) => o.length <= b.w && o.width <= b.h).sort((a, b) => a.w * a.h - b.w * b.h);
    for (const b of fits) {
      const rest = free.filter((x) => x !== b);
      for (const way of halves(b, o)) {
        const found = go([...rest, ...way], n + 1);
        if (found) return { spots: [{ id: o.id, board: b.board, x: b.x, y: b.y }, ...found.spots], rest: found.rest };
      }
    }
    return null;
  };
  // Every mix of first cuts, one way for each board.
  const mixes = cuts.map(starts).reduce<Box[][]>((all, ways) => all.flatMap((a) => ways.map((w) => [...a, ...w])), [[]]);
  for (const free of mixes) {
    const found = go(free, 0);
    if (found) return found;
  }
  return null;
}

export interface Fit {
  /** Where each one goes, or null when they do not all fit. */
  spots: Spot[] | null;
  /** The first that does not fit: its place in the list, and whether it is too big even on its own. */
  bad: { at: number; alone: boolean } | null;
  /** Whether one more could be cut. */
  more: boolean;
  /** What is left over after all of them, biggest first. */
  rest: Size[];
}
/** Other worktops on the board, as pieces that have to fit too. */
const alsoOf = (cuts: Cut[]): OffcutPiece[] => cuts.flatMap((c) => c.also ?? []).map((a, i) => ({ id: -2 - i, length: a.length, width: a.width }));

/** The biggest pieces left when several worktops share a board, over every way to lay them out. The biggest is first. */
export function biggest(cuts: Cut[]): Size[] {
  const out: Size[] = [];
  const go = (free: Box[], todo: OffcutPiece[]) => {
    const [o, ...next] = todo;
    if (!o) {
      for (const b of free) if (b.w >= OFFCUT_MIN && b.h >= OFFCUT_MIN) out.push({ length: b.w, width: b.h });
      return;
    }
    for (const b of free)
      if (o.length <= b.w && o.width <= b.h) for (const way of halves(b, o)) go([...free.filter((x) => x !== b), ...way], next);
  };
  const also = alsoOf(cuts).sort((a, b) => b.length * b.width - a.length * a.width);
  for (const free of cuts.map(starts).reduce<Box[][]>((all, ways) => all.flatMap((a) => ways.map((w) => [...a, ...w])), [[]])) go(free, also);
  return out
    .filter((a, i) => !out.some((b, j) => b.length >= a.length && b.width >= a.width && (b.length > a.length || b.width > a.width || j < i)))
    .sort((a, b) => b.length * b.width - a.length * a.width);
}
const done = new Map<string, Fit>();

/** Checks every offcut big enough to cut. Smaller ones are a mistake of their own. */
export function fit(cuts: Cut[], all: OffcutPiece[]): Fit {
  const key = JSON.stringify([cuts.map((c) => [c.board.length, c.board.width, c.main.length, c.main.width, ...(c.also ?? []).flatMap((a) => [a.length, a.width])]), all.map((o) => [o.id, o.length, o.width])]);
  const known = done.get(key);
  if (known) return known;
  const real = all.filter((o) => o.length >= OFFCUT_MIN && o.width >= OFFCUT_MIN);
  const also = alsoOf(cuts);
  const packed = pack(cuts, [...also, ...real]);
  const spots = packed?.spots ?? null;
  let bad: Fit["bad"] = null;
  if (!spots)
    for (let n = 1; n <= real.length && !bad; n++) {
      const o = real[n - 1];
      const alone = !pack(cuts, [...also, o]);
      if (alone || !pack(cuts, [...also, ...real.slice(0, n)])) bad = { at: all.indexOf(o), alone };
    }
  const more = !!spots && !!pack(cuts, [...also, ...real, { id: -1, length: OFFCUT_MIN, width: OFFCUT_MIN }]);
  const rest = (packed?.rest ?? [])
    .filter((b) => b.w >= OFFCUT_MIN && b.h >= OFFCUT_MIN)
    .map((b) => ({ length: b.w, width: b.h }))
    .sort((a, b) => b.length * b.width - a.length * a.width);
  const out = { spots, bad, more, rest };
  if (done.size > 300) done.clear();
  done.set(key, out);
  return out;
}
