import { ExtrudeGeometry, Float32BufferAttribute, Matrix4, Path, Shape, Vector3, type BufferGeometry } from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Top } from "@/lib/layout";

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

export interface SlabSpec {
  /** Along the worktop, in metres. */
  from: number;
  to: number;
  depth: number;
  thickness: number;
  bevel: number;
  /** Corner radii: front left, front right, back right, back left. */
  radii: [number, number, number, number];
  rects: { x: number; y: number; w: number; d: number; r: number }[];
  circles: { x: number; y: number; r: number }[];
  /** A Belfast sink opens the front edge. */
  notch: { x: number; w: number; d: number; r: number } | null;
}

const TILE_U = 4;
const TILE_V = 1;

export function slab(s: SlabSpec, offset: [number, number]): BufferGeometry {
  const [fl, fr, br, bl] = s.radii;
  const shape = new Shape();
  shape.moveTo(s.from + fl, 0);
  if (s.notch) {
    const { x, w, d, r } = s.notch;
    shape.lineTo(x, 0);
    shape.lineTo(x, d - r);
    shape.absarc(x + r, d - r, r, Math.PI, Math.PI / 2, true);
    shape.lineTo(x + w - r, d);
    shape.absarc(x + w - r, d - r, r, Math.PI / 2, 0, true);
    shape.lineTo(x + w, 0);
  }
  shape.lineTo(s.to - fr, 0);
  if (fr) shape.absarc(s.to - fr, fr, fr, -Math.PI / 2, 0, false);
  shape.lineTo(s.to, s.depth - br);
  if (br) shape.absarc(s.to - br, s.depth - br, br, 0, Math.PI / 2, false);
  shape.lineTo(s.from + bl, s.depth);
  if (bl) shape.absarc(s.from + bl, s.depth - bl, bl, Math.PI / 2, Math.PI, false);
  shape.lineTo(s.from, fl);
  if (fl) shape.absarc(s.from + fl, fl, fl, Math.PI, Math.PI * 1.5, false);

  for (const h of s.rects) shape.holes.push(roundedRect(new Path(), h.x, h.y, h.w, h.d, h.r));
  for (const c of s.circles) shape.holes.push(new Path().absarc(c.x, c.y, c.r, 0, Math.PI * 2, false));

  const b = Math.min(s.bevel, s.thickness * 0.3);
  const raw = new ExtrudeGeometry(shape, {
    depth: s.thickness - b * 2,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelOffset: -b,
    bevelSegments: b > 0.002 ? 4 : 2,
    curveSegments: 20,
  });
  raw.translate(0, 0, b);
  const g = toCreasedNormals(raw, 0.7);
  raw.dispose();

  // Grain runs along the worktop and wraps over the edges.
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal");
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    let u = p.getX(i);
    let v = p.getY(i);
    const drop = s.thickness - p.getZ(i);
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
