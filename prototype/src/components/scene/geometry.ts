import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Matrix4, Path, Shape, ShapeUtils, Vector2, Vector3 } from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { EdgeId, Side } from "@/lib/design";
import { EDGE, type Cut } from "@/lib/features";
import type { Top } from "@/lib/layout";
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

const TILE_U = 4;
const TILE_V = 1;
/** Plain edges get a hair of a chamfer, so they catch the light. */
const PLAIN: Cut = { kind: "chamfer", size: 1.2 };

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
export function solid(piece: Piece, thickness: number, edge: { profile: EdgeId; sides: Side[] } | null, offset: [number, number]): BufferGeometry {
  const shaped = edge ? EDGE[edge.profile] : null;
  const cuts = (side: Side | null) => {
    const on = shaped && side && edge!.sides.includes(side);
    return { top: on ? shaped.top : PLAIN, bottom: (on && shaped.bottom) || PLAIN };
  };
  const loops = [piece.outer, ...piece.holes];
  // Every stretch uses the same heights, so neighbouring edge shapes meet exactly at the corners.
  const heights = new Set([0, thickness, PLAIN.size, thickness - PLAIN.size]);
  const add = (c: Cut, up: (n: number) => number) => {
    const n = c.kind === "round" ? 6 : 1;
    for (let i = 1; i <= n; i++) heights.add(up(c.size * (1 - Math.cos((Math.PI / 2) * (i / n)))));
  };
  if (shaped) {
    add(shaped.top, (n) => thickness - n);
    if (shaped.bottom) add(shaped.bottom, (n) => n);
  }
  const levels = [...heights].filter((z) => z >= 0 && z <= thickness).sort((a, b) => a - b);
  const rings = levels.map((z) =>
    loops.map((l) =>
      inset(
        l,
        l.sides.map((s) => {
          const c = cuts(s);
          return Math.max(step(c.top, thickness - z), step(c.bottom, z));
        }),
      ),
    ),
  );

  const pos: number[] = [];
  const put = (p: P, z: number) => pos.push(p[0] * M, p[1] * M, z * M);
  for (let k = 0; k + 1 < levels.length; k++)
    loops.forEach((l, h) => {
      const lo = rings[k][h];
      const hi = rings[k + 1][h];
      l.pts.forEach((_, i) => {
        const n = (i + 1) % l.pts.length;
        put(lo[i], levels[k]);
        put(lo[n], levels[k]);
        put(hi[n], levels[k + 1]);
        put(lo[i], levels[k]);
        put(hi[n], levels[k + 1]);
        put(hi[i], levels[k + 1]);
      });
    });
  const cap = (k: number, flip: boolean) => {
    const [outer, ...holes] = rings[k];
    const all = [outer, ...holes].flat();
    const v = (l: P[]) => l.map((p) => new Vector2(p[0], p[1]));
    for (const [a, b, c] of ShapeUtils.triangulateShape(v(outer), holes.map(v))) for (const i of flip ? [a, c, b] : [a, b, c]) put(all[i], levels[k]);
  };
  cap(0, true);
  cap(levels.length - 1, false);

  const raw = new BufferGeometry();
  raw.setAttribute("position", new Float32BufferAttribute(pos, 3));
  raw.computeVertexNormals();
  const g = toCreasedNormals(raw, 0.6);
  if (g !== raw) raw.dispose();

  // Grain runs along the worktop and wraps over the edges.
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal");
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    let u = p.getX(i);
    let v = p.getY(i);
    const drop = thickness * M - p.getZ(i);
    if (Math.abs(n.getZ(i)) < 0.75) {
      if (Math.abs(n.getX(i)) > Math.abs(n.getY(i))) u += Math.sign(n.getX(i)) * drop;
      else v += Math.sign(n.getY(i)) * drop;
    }
    uv[i * 2] = u / TILE_U + offset[0];
    uv[i * 2 + 1] = v / TILE_V + offset[1];
  }
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return g;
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
