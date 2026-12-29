// Where butt joints go, and what is cut for them. Millimetres, no 3D code in here.
import type { JointType, Spot, TopId } from "./design";
import { at, toLocal, type Top } from "./layout";

type P = [number, number];
/** The stretch of edge a joint is on, in the worktop's own measurements: along, then front to back. */
export interface Seam {
  a: P;
  b: P;
  /** From the edge into the worktop. */
  into: P;
}

/** Where this worktop meets another one: the corners of an L or a U. */
export function meets(t: Top): { spot: Spot; other: TopId }[] {
  if (t.rightEnd === "stops") return [{ spot: "middle-right", other: "A" }];
  if (t.leftEnd === "stops") return [{ spot: "middle-left", other: "A" }];
  const out: { spot: Spot; other: TopId }[] = [];
  if (t.metLeft) out.push({ spot: "bottom-left", other: "B" });
  if (t.metRight) out.push({ spot: "bottom-right", other: t.metLeft ? "C" : "B" });
  return out;
}

/** The edge one place covers. Where two worktops meet, both give the same stretch in the same order, so their cuts line up. */
export function seamOf(tops: Top[], t: Top, spot: Spot): Seam {
  const [row, col] = spot.split("-");
  if (row === "middle") {
    const u = col === "left" ? 0 : t.length;
    return ordered(t, [u, 0], [u, t.depth], [col === "left" ? 1 : -1, 0]);
  }
  const v = row === "top" ? t.depth : 0;
  const into: P = [0, row === "top" ? -1 : 1];
  const other = tops.find((o) => o.id === meets(t).find((m) => m.spot === spot)?.other);
  if (other) {
    const end = other.leftEnd === "stops" ? 0 : other.length;
    const [p, q] = [0, other.depth].map((d) => at(other, end, d)).map((w) => toLocal(t, w.x, w.z).u);
    return ordered(t, [p, v], [q, v], into);
  }
  // No worktop there, so about as long as on the live builder's drawing.
  const wide = Math.min(585, t.length / 3 - 60);
  const from = col === "left" ? 40 : col === "right" ? t.length - 40 - wide : (t.length - wide) / 2;
  return ordered(t, [from, v], [from + wide, v], into);
}

/** Where a worktop longer than one board is joined end to end: the seam from each side. */
export const boardSeams = (t: Top, u: number): Seam[] => [ordered(t, [u, 0], [u, t.depth], [-1, 0]), ordered(t, [u, 0], [u, t.depth], [1, 0])];

function ordered(t: Top, a: P, b: P, into: P): Seam {
  const [p, q] = [at(t, ...a), at(t, ...b)];
  return p.x + p.z <= q.x + q.z ? { a, b, into } : { a: b, b: a, into };
}

/**
 * How far along the seam each bolt and dowel sits, from 0 to 1. Three dowels a side, as on the live builder, and three
 * bolts, the usual number for a kitchen worktop. A guide only: the workshop sets the real places.
 */
export function fixings(type: JointType): { bolts: number[]; dowels: number[] } {
  const three = [1 / 6, 1 / 2, 5 / 6];
  if (type === "combo") return { bolts: [1 / 12, 5 / 12, 9 / 12], dowels: [3 / 12, 7 / 12, 11 / 12] };
  return type === "cookie" ? { bolts: [], dowels: three } : { bolts: three, dowels: [] };
}
