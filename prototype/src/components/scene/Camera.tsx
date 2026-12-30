"use client";
import { CameraControls } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { PerspectiveCamera, Vector3 } from "three";
import { stuffOf, type Design, type Shape } from "@/lib/design";
import { boardSeams, seamOf } from "@/lib/joints";
import { at, type Layout } from "@/lib/layout";
import { edgeCorner } from "@/lib/outline";
import { cutsOf, planOf } from "@/lib/pricing";
import { boxOf, jointAt } from "@/lib/rules";
import { useStore, workTop } from "@/store";
import { M, UNIT_TOP } from "./geometry";

const FROM: Record<Shape, [number, number, number]> = {
  "l-left": [4.58, 3.9, 5.32],
  "l-right": [-4.58, 3.9, 5.32],
  straight: [2.4, 3.1, 6],
  single: [2, 3.4, 4.6],
  u: [1.4, 5.2, 5.6],
  galley: [6.2, 5.4, 1.6],
};
// camera-controls action numbers: 0 none, 1 rotate, 2 truck, 16 dolly; touch: 64 rotate, 128 truck, 4096 dolly and truck, 32768 dolly and rotate
type Pads = { t: number; r: number; b: number; l: number };

/** The closest camera, looking along `from`, that keeps every point inside the padded view. */
export function frame(points: Vector3[], from: Vector3, up: Vector3, fov: number, w: number, h: number, pads: Pads) {
  const fwd = from.clone().normalize().negate();
  const right = new Vector3().crossVectors(fwd, up).normalize();
  const top = new Vector3().crossVectors(right, fwd);
  const ty = Math.tan((fov * Math.PI) / 360);
  const tx = (ty * w) / h;
  const solve = (axis: Vector3, lo: number, hi: number) => {
    const a = Math.min(...points.map((p) => p.dot(axis) - lo * p.dot(fwd)));
    const b = Math.max(...points.map((p) => p.dot(axis) - hi * p.dot(fwd)));
    return { z: (a - b) / (hi - lo), mid: (z: number) => (a + lo * z + b + hi * z) / 2 };
  };
  const X = solve(right, (-1 + (2 * pads.l) / w) * tx, (1 - (2 * pads.r) / w) * tx);
  const Y = solve(top, (-1 + (2 * pads.b) / h) * ty, (1 - (2 * pads.t) / h) * ty);
  const z = Math.min(X.z, Y.z);
  const eye = right.clone().multiplyScalar(X.mid(z)).addScaledVector(top, Y.mid(z)).addScaledVector(fwd, z);
  const deep = points.reduce((a, p) => a + p.dot(fwd), 0) / points.length - z;
  return { eye, target: eye.clone().addScaledVector(fwd, deep) };
}

export function Rig({ design, layout }: { design: Design; layout: Layout }) {
  const ref = useRef<CameraControls>(null);
  const { size, camera } = useThree();
  const view = useStore((s) => s.view);
  const panel = useStore((s) => s.panel);
  const step = useStore((s) => s.step);
  const refit = useStore((s) => s.refit);
  const zoom = useStore((s) => s.zoom);
  const first = useRef(true);
  const live = useRef({ design, layout });
  useEffect(() => {
    live.current = { design, layout };
  });
  const top = useStore(workTop);
  const f = design.features[top];
  // Frame the sink or hob again when a different one is picked, and each new hole or joint.
  const placing = panel && [top, panel === "sink" && f.sink ? [f.sink.fit, f.sink.model, f.sink.own] : panel === "holes" ? f.holes?.items.length : panel === "joints" ? f.joints?.spots : panel === "edge" ? f.edge?.sides : panel === "bevel" ? f.bevel?.sides : 0];
  // Move the camera when the kitchen changes size, not while something is dragged.
  const shapeKey = JSON.stringify([design.shape, design.offcut, design.island, design.sizes, design.boards, design.joins, placing]);

  useEffect(() => {
    const c = ref.current;
    if (!c || !(camera instanceof PerspectiveCamera) || size.width < 10 || size.height < 10) return;
    const { design: d, layout: l } = live.current;
    const small = size.width < 700;
    const y = UNIT_TOP + stuffOf(d, top).thickness * M;
    const pads: Pads = small ? { t: 64, r: 16, b: 34, l: 16 } : { t: 96, r: 56, b: 72, l: 56 };
    const up = new Vector3(0, 1, 0);
    const pts: Vector3[] = [];
    let from: Vector3;
    const P = (x: number, yy: number, z: number) => pts.push(new Vector3(x * M, yy, z * M));

    if (view === "plan") {
      from = new Vector3(0, 1, 0);
      const extra = small ? 0 : 260;
      // With a feature open, look only at the worktop it is on.
      const one = panel && panel !== "upstands" ? l.tops.filter((t) => t.id === top) : [];
      for (const t of one.length ? one : l.tops) {
        // Cutting one worktop down shows the whole board it comes from.
        const board = panel === "cut" && d.shape === "single" ? cutsOf(planOf(d, t), t)[0]?.board : null;
        const [long, front] = [Math.max(t.length, board?.length ?? 0), Math.min(0, t.depth - (board?.width ?? 0))];
        for (const [u, v] of [[0, front], [long, front], [long, t.depth], [0, t.depth]] as const) {
          const p = at(t, u, v);
          P(p.x - extra, y, p.z - extra);
          P(p.x + extra, y, p.z + extra);
        }
      }
      up.set(0, 0, -1);
      if (small) pads.b = 24;
      else pads.t = 112;
    } else if (view === "close") {
      const t = l.tops.find((x) => x.id === top) ?? l.tops[0];
      const cut = panel === "sink" || panel === "hob" ? boxOf(d, t, panel) : null;
      const hole = panel === "holes" ? d.features[t.id].holes?.items.at(-1) : null;
      const whole = panel === "sink" && !cut;
      const along = new Vector3(t.u.x, 0, t.u.z);
      const back = new Vector3(t.v.x, 0, t.v.z);
      const add = (u: number, v: number, yy: number) => {
        const p = at(t, u, v);
        P(p.x, yy, p.z);
      };
      if (panel === "joints") {
        // Both sides of each joint, seen from high up in front.
        const middle = jointAt(planOf(d, t));
        const seams = [...(d.features[t.id].joints?.spots.map((s) => seamOf(l.tops, t, s, d.features[t.id])) ?? []), ...(middle === null ? [] : boardSeams(t, middle).slice(0, 1))];
        for (const { a, b, into } of seams) for (const [u, v] of [a, b]) for (const n of seams.length > 1 ? [-240, 240] : [-520, 520]) add(u + into[0] * n, v + into[1] * n, y);
        if (!seams.length) for (const u of [0, t.length]) for (const v of [0, t.depth]) add(u, v, y);
        from = back.clone().multiplyScalar(-1.2).add(new Vector3(0, 2.6, 0));
        if (small) Object.assign(pads, { t: 62, b: 26, l: 8, r: 8 });
      } else if (panel === "edge" || panel === "bevel") {
        // Right up to one corner, close enough to see 3mm, and nearly side on so the shape of the edge shows.
        const { end, row } = edgeCorner(t, d.features[t.id][panel]?.sides ?? []);
        const thick = stuffOf(d, t.id).thickness;
        const wide = Math.max(64, thick * 2);
        const e = end === "right" ? t.length : end === "left" ? 0 : t.length / 2;
        const s = end === "left" ? -1 : 1;
        const v = row === "back" ? t.depth : 0;
        const n = row === "back" ? -1 : 1;
        for (const u of [e, e - s * wide]) for (const w of [v, v + n * wide * 0.7]) for (const h of [y, y - thick * M]) add(u, w, h);
        from = along.multiplyScalar(s * 1.15).addScaledVector(back, -n * 0.7).add(new Vector3(0, 0.55, 0));
        Object.assign(pads, small ? { t: 66, b: 52, l: 20, r: 20 } : { b: 104 });
      } else if (cut || hole || whole) {
        const mid = cut ? cut.left + cut.w / 2 : hole ? hole.left : t.length / 2;
        const half = small && !whole ? Math.max(480, (cut?.w ?? 0) / 2 + 260) : Infinity;
        const a = Math.max(-40, mid - half);
        const b = Math.min(t.length + 40, mid + half);
        for (const u of [a, b]) for (const v of [-160, t.depth]) add(u, v, y);
        add(mid, t.depth, y + (small ? 0.12 : 0.3));
        from = back.clone().multiplyScalar(-1.43).add(new Vector3(0, 2.2, 0));
        if (small) Object.assign(pads, { t: 62, b: 26, l: 4, r: 4 });
      } else {
        const atRight = t.rightEnd !== "wall" && t.rightEnd !== "stops";
        const e = atRight ? t.length : 0;
        const s = atRight ? 1 : -1;
        for (const u of [e, e - s * 1000]) for (const v of [0, t.depth]) add(u, v, y);
        add(e, 0, y - 0.25);
        from = along.multiplyScalar(s * 0.75).addScaledVector(back, -1.05).add(new Vector3(0, 0.8, 0));
      }
    } else {
      from = new Vector3(...FROM[d.shape]);
      if (d.shape === "single") {
        for (const t of l.tops) for (const [u, v] of [[0, 0], [t.length, 0], [t.length, t.depth], [0, t.depth]] as const) for (const up of [-0.12, 0.1]) {
          const p = at(t, u, v);
          P(p.x, y + up, p.z);
        }
      } else if (small || d.shape === "straight") {
        for (const t of l.tops)
          for (const [u, v] of [[0, 0], [t.length, 0], [t.length, t.depth], [0, t.depth]] as const) {
            const p = at(t, u, v);
            P(p.x, small ? 0.45 : 0, p.z);
            P(p.x, small ? y + 0.12 : 1.5, p.z);
          }
      } else {
        const r = l.room;
        for (const x of [r.x0 - 100, r.x1]) for (const z of [-100, r.z1]) for (const yy of [0, 1.5]) if (!(x === r.x1 && z === r.z1 && yy)) P(x, yy, z);
      }
    }
    const { eye, target } = frame(pts, from, up, camera.fov, size.width, size.height, pads);
    // Straight down has no sideways direction, so lean the camera by a hair.
    if (view === "plan") eye.z += 0.0005 * eye.y;
    c.mouseButtons.left = view === "plan" ? 2 : 1;
    c.touches.one = view === "plan" ? 128 : 64;
    c.touches.two = 4096;
    c.minPolarAngle = 0;
    c.maxPolarAngle = view === "plan" ? 0.02 : 1.5;
    const still = first.current || matchMedia("(prefers-reduced-motion: reduce)").matches;
    void c.setLookAt(eye.x, eye.y, eye.z, target.x, target.y, target.z, !still);
    first.current = false;
  }, [refit, view, panel, shapeKey, size.width, size.height, camera, step, top]);

  useEffect(() => {
    const c = ref.current;
    if (c && zoom.n) void c.dolly(zoom.by * c.distance * 0.22, true);
  }, [zoom]);

  return <CameraControls ref={ref} makeDefault minDistance={panel === "edge" || panel === "bevel" ? 0.12 : design.shape === "single" ? 0.25 : 0.8} maxDistance={30} smoothTime={0.35} draggingSmoothTime={0.08} dollySpeed={0.6} />;
}
