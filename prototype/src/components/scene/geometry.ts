import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Matrix4, Path, Shape, ShapeUtils, Vector2, Vector3 } from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Side } from "@/lib/design";
import type { Cut } from "@/lib/features";
import type { Top } from "@/lib/layout";
import type { Look } from "@/lib/looks";
import type { Loop, P, Piece } from "@/lib/outline";

/** Millimetres to metres. */
export const M = 0.001;
/** Top of the base units, in metres. */
export const UNIT_TOP = 0.87;

/** Puts a worktop's own axes (along, back, up) into the room. */
export function topMatrix(t: Top, y = UNIT_TOP): Matrix4 {
  return new Matrix4()
    .makeBasis(new Vector3(t.u.x, 0, t.u.z), new Vector3(t.v.x, 0, t.v.z), new Vector3(0, 1, 0))
    .setPosition(t.origin.x * M, y, t.origin.z * M);
}

export function roundedRect(path: Path, x: number, y: number, w: number, d: number, r: number) {
  const q = Math.max(0.0005, Math.min(r, w / 2 - 0.0005, d / 2 - 0.0005));
  path.moveTo(x + q, y);
  path.lineTo(x + w - q, y);
  path.absarc(x + w - q, y + q, q, -Math.PI / 2, 0, false);
  path.lineTo(x + w, y + d - q);
  path.absarc(x + w - q, y + d - q, q, 0, Math.PI / 2, false);
  path.lineTo(x + q, y + d);
  path.absarc(x + q, y + d - q, q, Math.PI / 2, Math.PI, false);
  path.lineTo(x, y + q);
  path.absarc(x + q, y + q, q, Math.PI, Math.PI * 1.5, false);
  return path;
}

/** Plain edges get a hair of a chamfer, as sanding leaves, so they catch the light. */
const PLAIN: Cut = { kind: "chamfer", size: 0.7 };

/** The shape of each side that is not plain. */
export type Edges = Partial<Record<Side, { top: Cut; bottom: Cut | null }>>;
/** Where a worktop starts on its picture, in millimetres. */
export interface Skin {
  look: Look;
  at: [number, number];
  /** An upstand stands on its edge, so its cut edges are the top and the ends. */
  standing?: boolean;
}

/** How far an edge shape steps back, this far in from the top or bottom face. */
const step = (c: Cut, from: number) =>
  from >= c.size ? 0 : c.kind === "chamfer" ? c.size - from : c.size - Math.sqrt(c.size ** 2 - (c.size - from) ** 2);

/** Moves every point of a loop into the wood by its own stretch's distance. */
function inset(loop: Loop, by: number[]): P[] {
  const n = loop.pts.length;
  const normal = (i: number): P => {
    const a = loop.pts[i];
    const b = loop.pts[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  };
  return loop.pts.map((p, i) => {
    const k = (i + n - 1) % n;
    const m = normal(k);
    const o = normal(i);
    const dot = m[0] * o[0] + m[1] * o[1];
    if (dot > 0.9) {
      const q = (by[k] + by[i]) / 2 / (1 + dot);
      return [p[0] + (m[0] + o[0]) * q, p[1] + (m[1] + o[1]) * q];
    }
    const d = Math.max(0.05, 1 - dot * dot);
    const x = (by[k] - by[i] * dot) / d;
    const y = (by[i] - by[k] * dot) / d;
    return [p[0] + m[0] * x + o[0] * y, p[1] + m[1] * x + o[1] * y];
  });
}

/** One piece of worktop, with each side's own edge profile. Millimetres in, metres out. */
export function solid(piece: Piece, thickness: number, edges: Edges, skin: Skin): BufferGeometry {
  const cuts = (side: Side | null) => {
    const e = side && edges[side];
    return { top: e ? e.top : PLAIN, bottom: (e && e.bottom) || PLAIN };
  };
  const loops = [piece.outer, ...piece.holes];
  // Every stretch uses the same heights, so neighbouring edge shapes meet exactly at the corners.
  const heights = new Set([0, thickness, PLAIN.size, thickness - PLAIN.size]);
  const add = (c: Cut, up: (n: number) => number) => {
    const n = c.kind === "round" ? 10 : 1;
    for (let i = 1; i <= n; i++) heights.add(up(c.size * (1 - Math.cos((Math.PI / 2) * (i / n)))));
  };
  for (const e of Object.values(edges)) {
    add(e.top, (n) => thickness - n);
    if (e.bottom) add(e.bottom, (n) => n);
  }
  const levels = [...heights].filter((z) => z >= 0 && z <= thickness).sort((a, b) => a - b);
  /** How far each stretch is cut back at each height. */
  const back = levels.map((z) =>
    loops.map((l) =>
      l.sides.map((s) => {
        const c = cuts(s);
        return Math.max(step(c.top, thickness - z), step(c.bottom, z));
      }),
    ),
  );
  const rings = back.map((level) => loops.map((l, h) => inset(l, level[h])));
  /** How far it is over the edge to each height, measured along the shape itself, starting where the edge would be. */
  const over = back.map((level) => level.map((side) => side.map(() => 0)));
  loops.forEach((l, h) =>
    l.sides.forEach((_, i) => {
      over[levels.length - 1][h][i] = back[levels.length - 1][h][i];
      for (let k = levels.length - 2; k >= 0; k--) over[k][h][i] = over[k + 1][h][i] + Math.hypot(back[k + 1][h][i] - back[k][h][i], levels[k + 1] - levels[k]);
    }),
  );

  const pos: number[] = [];
  /** For each triangle: 0 the top and bottom, 1 a side of the worktop, 2 the inside of a cut-out. */
  const part: number[] = [];
  /** For each point: how far it is cut back, how far over the edge it is, and how far that is in all. */
  const trail: number[] = [];
  const put = (p: P, z: number, cutBack = 0, along = 0, all = 0) => {
    pos.push(p[0] * M, p[1] * M, z * M);
    trail.push(cutBack, along, all);
  };
  for (let k = 0; k + 1 < levels.length; k++)
    loops.forEach((l, h) => {
      const lo = rings[k][h];
      const hi = rings[k + 1][h];
      l.pts.forEach((_, i) => {
        const n = (i + 1) % l.pts.length;
        const low = [levels[k], back[k][h][i], over[k][h][i], over[0][h][i]] as const;
        const high = [levels[k + 1], back[k + 1][h][i], over[k + 1][h][i], over[0][h][i]] as const;
        put(lo[i], ...low);
        put(lo[n], ...low);
        put(hi[n], ...high);
        put(lo[i], ...low);
        put(hi[n], ...high);
        put(hi[i], ...high);
        part.push(...(h || !l.sides[i] ? [2, 2] : [1, 1]));
      });
    });
  const cap = (k: number, flip: boolean) => {
    const [outer, ...holes] = rings[k];
    const all = [outer, ...holes].flat();
    const v = (l: P[]) => l.map((p) => new Vector2(p[0], p[1]));
    for (const [a, b, c] of ShapeUtils.triangulateShape(v(outer), holes.map(v))) {
      for (const i of flip ? [a, c, b] : [a, b, c]) put(all[i], levels[k]);
      part.push(0);
    }
  };
  cap(0, true);
  cap(levels.length - 1, false);

  const raw = new BufferGeometry();
  raw.setAttribute("position", new Float32BufferAttribute(pos, 3));
  raw.computeVertexNormals();
  const g = toCreasedNormals(raw, 0.6);
  if (g !== raw) raw.dispose();

  // The pattern runs along the worktop and wraps over the edges. A triangle is one kind of surface all over, so
  // everything here is worked out from its own flat direction.
  const { look, at, standing } = skin;
  const [TU, TV] = look.tile;
  const p = g.getAttribute("position");
  const uv = new Float32Array(p.count * 2);
  /** What the material needs to draw a cut edge: which part, how square on to the grain, and the height in mm. */
  const cut = new Float32Array(p.count * 3);
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1).sub(a);
    c.fromBufferAttribute(p, i + 2).sub(a);
    const n = b.cross(c).normalize();
    const wall = Math.abs(n.z) < 0.98;
    const end = Math.abs(n.x) > Math.abs(n.y);
    const side = standing ? (Math.abs(n.y) > 0.5 ? 0 : 1) : wall ? part[i / 3] : 0;
    for (let k = i; k < i + 3; k++) {
      const x = p.getX(k) / M;
      const y = p.getY(k) / M;
      const drop = thickness - p.getZ(k) / M;
      let u = x + at[0];
      // Pictures are measured down from their top, and worktops up from their front edge.
      let v = at[1] - y;
      if (wall && look.rows) {
        // Wood. An end shows each stave's own colour. A long side carries on down the stave it was cut from.
        if (end) u -= Math.sign(n.x) * 5;
        else {
          // Measured over the shape, so the grain runs along a chamfer or a curve instead of smearing down it.
          const out = Math.sign(n.y);
          v = alongStave(v - out * trail[k * 3], out, trail[k * 3 + 1], Math.max(40, trail[k * 3 + 2]), look.rows, TV);
        }
      } else if (wall && end) u += Math.sign(n.x) * drop;
      else if (wall) v -= Math.sign(n.y) * drop;
      uv[k * 2] = u / TU;
      uv[k * 2 + 1] = 1 - v / TV;
      cut[k * 3] = side;
      cut[k * 3 + 1] = wall ? Math.abs(n.x) / Math.hypot(n.x, n.y) : 0;
      cut[k * 3 + 2] = thickness - drop;
    }
  }
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setAttribute("cut", new Float32BufferAttribute(cut, 3));
  return g;
}

/** Folds the front of a worktop back into the row of staves at its edge, so the edge is one stave, not two. */
function alongStave(v: number, out: number, drop: number, most: number, rows: number[], tile: number): number {
  const m = ((v % tile) + tile) % tile;
  // Just inside the edge, so a worktop that starts on a line between staves uses the one it is made of.
  const inside = (((m + out * 2) % tile) + tile) % tile;
  let i = rows.length - 1;
  while (i > 0 && rows[i] > inside) i--;
  const from = rows[i];
  const to = rows[i + 1] ?? tile;
  const room = Math.max(4, (out > 0 ? to - inside : inside - from) - 1);
  return v + out * (2 + Math.min(drop, most) * Math.min(1, room / most));
}

/** An open-topped bowl. The top of the rim is at z = 0. */
export function bowl(w: number, d: number, r: number, deep: number, wall = 0.008): BufferGeometry[] {
  const outer = roundedRect(new Shape(), -w / 2 - wall, -d / 2 - wall, w + wall * 2, d + wall * 2, r + wall) as Shape;
  outer.holes.push(roundedRect(new Path(), -w / 2, -d / 2, w, d, r));
  const sides = new ExtrudeGeometry(outer, { depth: deep, bevelEnabled: false, curveSegments: 12 });
  sides.translate(0, 0, -deep);
  const base = new ExtrudeGeometry(roundedRect(new Shape(), -w / 2 - wall, -d / 2 - wall, w + wall * 2, d + wall * 2, r + wall) as Shape, {
    depth: 0.004,
    bevelEnabled: false,
    curveSegments: 12,
  });
  base.translate(0, 0, -deep - 0.004);
  return [toCreasedNormals(sides, 0.6), base];
}

/** A flat frame that sits on the worktop around an overmount sink. */
export function rim(w: number, d: number, r: number, wide: number, high: number): BufferGeometry {
  const s = roundedRect(new Shape(), -w / 2 - wide, -d / 2 - wide, w + wide * 2, d + wide * 2, r + wide) as Shape;
  s.holes.push(roundedRect(new Path(), -w / 2, -d / 2, w, d, r));
  return new ExtrudeGeometry(s, { depth: high, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 2, curveSegments: 12 });
}

export const tapCurvePoints = () => {
  const pts = [new Vector3(0, 0, 0), new Vector3(0, 0, 0.27)];
  for (let i = 1; i <= 16; i++) {
    const a = (Math.PI * i) / 16;
    pts.push(new Vector3(0, -0.09 + 0.09 * Math.cos(a), 0.27 + 0.09 * Math.sin(a)));
  }
  pts.push(new Vector3(0, -0.18, 0.2));
  return pts;
};
