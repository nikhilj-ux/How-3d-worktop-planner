// Where every worktop sits in the room. Millimetres, no 3D code in here.
// Room: x to the right along the back wall, z towards you. The back wall is z = 0.
import { apart, isMixed, topName, type Design, type Shape, type TopId } from "./design";

export const WALL_GAP = 5; // solid wood, from the calculator
export const AISLE = 1200; // between the two sides of a galley

export type End = "wall" | "open" | "stops"; // "stops": it meets the front of worktop A

export interface Top {
  id: TopId;
  /** Finished size. */
  length: number;
  depth: number;
  /** Left front corner in the room, standing in front of the worktop. */
  origin: { x: number; z: number };
  /** Direction from left to right, and from front to back. */
  u: { x: number; z: number };
  v: { x: number; z: number };
  leftEnd: End;
  rightEnd: End;
  /** How much of the front, from each end, another worktop meets. */
  metLeft: number;
  metRight: number;
  /** Stands on its own, away from every wall. */
  free: boolean;
}

export interface Layout {
  tops: Top[];
  room: { x0: number; x1: number; z1: number; left: boolean; right: boolean; front: boolean; back: boolean };
}

export const wallTops = (shape: Shape): TopId[] => (shape === "straight" || shape === "single" ? ["A"] : shape === "u" ? ["A", "B", "C"] : ["A", "B"]);
export const topIds = (d: Pick<Design, "shape" | "island">): TopId[] => [
  ...wallTops(d.shape),
  ...(d.island && d.shape !== "galley" && d.shape !== "single" ? (["I"] as TopId[]) : []),
];

export const corners = (shape: Shape) => (shape === "u" ? 2 : shape === "l-left" || shape === "l-right" ? 1 : 0);

/** What comes off the wall length to give the finished length. */
export function allowance(d: Pick<Design, "shape" | "sizes">, id: TopId): number {
  if (id === "I" || d.shape === "single") return 0;
  if (id === "A") return d.shape === "u" ? WALL_GAP * 2 : WALL_GAP;
  return d.shape === "galley" ? WALL_GAP : WALL_GAP + d.sizes.A.depth;
}

export const finishedLength = (d: Pick<Design, "shape" | "sizes">, id: TopId) => d.sizes[id].length - allowance(d, id);

export function islandHome(d: Design): { x: number; z: number } {
  const { A, B, C, I } = d.sizes;
  const z = A.depth + 1080;
  if (d.shape === "l-left") return { x: B.depth + 1000, z };
  if (d.shape === "l-right") return { x: A.length - B.depth - 1000 - I.length, z };
  if (d.shape === "u") return { x: (B.depth + A.length - C.depth - I.length) / 2, z };
  return { x: Math.max(300, (A.length - I.length) / 2), z };
}

export function layout(d: Design): Layout {
  const s = d.sizes;
  const len = (id: TopId) => Math.max(1, finishedLength(d, id));
  const right = { x: 1, z: 0 };
  const left = { x: -1, z: 0 };
  const toYou = { x: 0, z: 1 };
  const away = { x: 0, z: -1 };
  const tops: Top[] = [];
  const push = (t: Partial<Top> & Pick<Top, "id" | "origin" | "u" | "v">) =>
    tops.push({
      length: len(t.id),
      depth: s[t.id].depth,
      leftEnd: "open",
      rightEnd: "open",
      metLeft: 0,
      metRight: 0,
      free: false,
      ...t,
    });

  if (d.shape === "single") {
    push({ id: "A", origin: { x: 0, z: s.A.depth }, u: right, v: away, free: true });
    return { tops, room: { x0: -450, x1: tops[0].length + 450, z1: s.A.depth, left: false, right: false, front: false, back: false } };
  }
  const W = s.A.length;
  const DA = s.A.depth;
  const cornerRight = d.shape === "l-right";
  push({
    id: "A",
    origin: { x: cornerRight ? 0 : WALL_GAP, z: DA },
    u: right,
    v: away,
    leftEnd: cornerRight ? "open" : "wall",
    rightEnd: cornerRight || d.shape === "u" ? "wall" : "open",
    metLeft: d.shape === "l-left" || d.shape === "u" ? s.B.depth : 0,
    metRight: cornerRight ? s.B.depth : d.shape === "u" ? s.C.depth : 0,
  });
  const onLeftWall = (id: TopId) =>
    push({ id, origin: { x: s[id].depth, z: DA + len(id) }, u: away, v: left, rightEnd: "stops" });
  const onRightWall = (id: TopId) =>
    push({ id, origin: { x: W - s[id].depth, z: DA }, u: toYou, v: right, leftEnd: "stops" });
  if (d.shape === "l-left" || d.shape === "u") onLeftWall("B");
  if (d.shape === "l-right") onRightWall("B");
  if (d.shape === "u") onRightWall("C");
  const galleyFront = DA + AISLE;
  if (d.shape === "galley")
    push({ id: "B", origin: { x: WALL_GAP + len("B"), z: galleyFront }, u: left, v: toYou, rightEnd: "wall" });
  if (d.island && d.shape !== "galley") {
    const at = d.islandAt ?? islandHome(d);
    push({ id: "I", origin: { x: at.x, z: at.z + s.I.depth }, u: right, v: away, free: true });
  }

  const pts = tops.flatMap(cornersOf);
  const maxX = Math.max(...pts.map((p) => p.x));
  const minX = Math.min(...pts.map((p) => p.x));
  const maxZ = Math.max(...pts.map((p) => p.z));
  const hasRight = cornerRight || d.shape === "u";
  return {
    tops,
    room: {
      x0: cornerRight ? Math.min(0, minX) - 450 : 0,
      x1: hasRight ? Math.max(W, maxX) : maxX + 450,
      z1: d.shape === "galley" ? galleyFront + s.B.depth : maxZ + 400,
      left: !cornerRight,
      right: hasRight,
      front: d.shape === "galley",
      back: true,
    },
  };
}

export const at = (t: Top, u: number, v: number) => ({
  x: t.origin.x + t.u.x * u + t.v.x * v,
  z: t.origin.z + t.u.z * u + t.v.z * v,
});
export const toLocal = (t: Top, x: number, z: number) => {
  const dx = x - t.origin.x;
  const dz = z - t.origin.z;
  return { u: dx * t.u.x + dz * t.u.z, v: dx * t.v.x + dz * t.v.z };
};
export const cornersOf = (t: Top) => [at(t, 0, 0), at(t, t.length, 0), at(t, t.length, t.depth), at(t, 0, t.depth)];

/** Smallest walkway around the island, or null when there is no island. */
export function islandClearance(l: Layout): number | null {
  const i = l.tops.find((t) => t.id === "I");
  if (!i) return null;
  const box = (t: Top) => {
    const c = cornersOf(t);
    return {
      x0: Math.min(...c.map((p) => p.x)),
      x1: Math.max(...c.map((p) => p.x)),
      z0: Math.min(...c.map((p) => p.z)),
      z1: Math.max(...c.map((p) => p.z)),
    };
  };
  const a = box(i);
  let least = Infinity;
  for (const t of l.tops) {
    if (t === i) continue;
    const b = box(t);
    const dx = Math.max(b.x0 - a.x1, a.x0 - b.x1);
    const dz = Math.max(b.z0 - a.z1, a.z0 - b.z1);
    least = Math.min(least, dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz));
  }
  return Math.round(least);
}

const listed = (n: string[]) => (n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : n[0]);
/** The worktops made of the same stuff as this one, named together: "Worktops A and B", or "Island". */
export function nameTogether(d: Design, id: TopId): string {
  const second = isMixed(d) ? apart(d) : null;
  if (id === second) return topName(d, id);
  const ids = topIds(d).filter((x) => x !== second);
  if (ids.length === 1 || !ids.every((x) => x !== "I")) return ids.length === 1 ? topName(d, ids[0]) : "Every worktop";
  return `Worktops ${listed(ids)}`;
}
