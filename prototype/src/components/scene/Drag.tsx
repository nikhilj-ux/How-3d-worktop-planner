"use client";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { Plane, Raycaster, Vector2, Vector3 } from "three";
import { stuffOf, withFeature, type Design } from "@/lib/design";
import { islandClearance, islandHome, layout as makeLayout, toLocal, type Layout, type Top } from "@/lib/layout";
import { boxOf, WALKWAY, type Issue } from "@/lib/rules";
import { useStore, workTop } from "@/store";
import { M, UNIT_TOP } from "./geometry";
import { Label } from "./Labels";
import { point } from "./Marks";

/** Drag anything along the worktop surface. Calls back with room millimetres. */
function useSurfaceDrag(height: number, start: () => void, move: (x: number, z: number, x0: number, z0: number) => void) {
  const get = useThree((s) => s.get);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const down = (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const id = e.pointerId;
    const { camera, gl, controls } = get();
    const orbit = controls as unknown as { enabled: boolean } | null;
    const plane = new Plane(new Vector3(0, 1, 0), -height);
    const ray = new Raycaster();
    const hit = new Vector3();
    const find = (x: number, y: number) => {
      const r = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(new Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1), camera);
      return ray.ray.intersectPlane(plane, hit) ? { x: hit.x / M, z: hit.z / M } : null;
    };
    const from = find(e.nativeEvent.clientX, e.nativeEvent.clientY);
    if (!from) return;
    if (orbit) orbit.enabled = false;
    useStore.getState().hold();
    start();
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      const p = find(ev.clientX, ev.clientY);
      if (p) move(p.x, p.z, from.x, from.z);
    };
    const end = (ev?: PointerEvent) => {
      if (ev && ev.pointerId !== id) return;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      if (orbit) orbit.enabled = true;
      useStore.getState().release();
      stop.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    stop.current = end;
  };
  return down;
}

/** Four arrows over anything that can be moved, in place of the hand that turns the view. */
const overThing = (on: boolean) => () => {
  for (const name of ["--over", "--held"]) document.body.style[on ? "setProperty" : "removeProperty"](name, "move");
};

interface Thing {
  /** The point the customer sees, from the left and from the back. */
  left: number;
  back: number;
  /** From that point to the middle of the thing. */
  dx: number;
  dy: number;
  w: number;
  d: number;
  /** Belfast sinks only slide sideways. */
  slide?: boolean;
  bad: boolean;
  put: (d: Design, left: number, back: number) => Design;
}

function Handle({ top, y, thing }: { top: Top; y: number; thing: Thing }) {
  const set = useStore((s) => s.edit);
  const was = useRef({ left: 0, back: 0 });
  const down = useSurfaceDrag(
    y,
    () => {
      was.current = { left: thing.left, back: thing.back };
    },
    (x, z, x0, z0) => {
      const a = toLocal(top, x0, z0);
      const b = toLocal(top, x, z);
      const clamp = (n: number, lo: number, hi: number) => Math.round(Math.max(lo, Math.min(Math.max(lo, hi), n)));
      // Keep the whole thing on the worktop.
      const left = clamp(was.current.left + b.u - a.u, thing.w / 2 - thing.dx, top.length - thing.w / 2 - thing.dx);
      const back = thing.slide ? thing.back : clamp(was.current.back - (b.v - a.v), thing.d / 2 - thing.dy, top.depth - thing.d / 2 - thing.dy);
      if (left !== thing.left || back !== thing.back) set((d) => thing.put(d, left, back));
    },
  );
  useEffect(() => overThing(false), []);
  const w = Math.max(thing.w, 240);
  const d = Math.max(thing.d, 240);
  const sideways = Math.abs(top.u.x) > 0.5;
  const p = point(top, thing.left + thing.dx, top.depth - thing.back - thing.dy, y + 0.02);
  return (
    <>
      <mesh position={p} onPointerDown={down} onPointerOver={overThing(true)} onPointerOut={overThing(false)}>
        <boxGeometry args={[(sideways ? w : d) * M, 0.04, (sideways ? d : w) * M]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <Label at={p} kind={thing.bad ? "grip-bad" : "grip"} text="" />
    </>
  );
}

/** Whatever the open panel lets you place: a sink, a hob, holes or cut-outs. */
export function PlacingHandles({ design, layout, found }: { design: Design; layout: Layout; found: Issue[] }) {
  const panel = useStore((s) => s.panel);
  const active = useStore(workTop);
  const top = layout.tops.find((t) => t.id === active);
  if (!top || !panel) return null;
  const f = design.features[top.id];
  const y = UNIT_TOP + stuffOf(design, top.id).thickness * M;
  const bad = (item?: number) => found.some((i) => i.target === panel && i.top === top.id && i.item === item);
  const things: [string, Thing][] = [];

  if (panel === "sink" || panel === "hob") {
    const c = boxOf(design, top, panel);
    if (c && !f[panel]!.later)
      things.push([
        panel,
        {
          left: c.left,
          back: c.back,
          dx: c.w / 2,
          dy: c.d / 2,
          w: c.w,
          d: c.d,
          slide: panel === "sink" && f.sink!.fit === "belfast",
          bad: bad(),
          put: (d, left, back) => {
            const now = d.features[top.id][panel];
            return now ? withFeature(d, top.id, panel, { ...now, left, back } as never) : d;
          },
        },
      ]);
  }
  if (panel === "holes")
    for (const h of f.holes?.items ?? [])
      if (!h.later)
        things.push([
          `h${h.id}`,
          { left: h.left, back: h.back, dx: 0, dy: 0, w: h.dia, d: h.dia, bad: bad(h.id), put: (d, left, back) => {
            const now = d.features[top.id].holes;
            return now ? withFeature(d, top.id, "holes", { ...now, items: now.items.map((x) => (x.id === h.id ? { ...x, left, back } : x)) }) : d;
          } },
        ]);
  if (panel === "irregular")
    for (const c of f.irregular?.items ?? [])
      if (!c.later) {
        const round = c.shape === "circle";
        things.push([
          `c${c.id}`,
          { left: c.left, back: c.back, dx: round ? 0 : c.w / 2, dy: round ? 0 : c.d / 2, w: round ? c.r * 2 : c.w, d: round ? c.r * 2 : c.d, bad: bad(c.id), put: (d, left, back) => {
            const now = d.features[top.id].irregular;
            return now ? withFeature(d, top.id, "irregular", { ...now, items: now.items.map((x) => (x.id === c.id ? { ...x, left, back } : x)) }) : d;
          } },
        ]);
      }
  return things.map(([key, thing]) => <Handle key={top.id + key} top={top} y={y} thing={thing} />);
}

/** Move the island by dragging it. It stops 600 mm from the other worktops. */
export function IslandHandle({ design, layout }: { design: Design; layout: Layout }) {
  const set = useStore((s) => s.set);
  const pickTop = useStore((s) => s.pickTop);
  const top = layout.tops.find((t) => t.id === "I");
  const y = UNIT_TOP + stuffOf(design, "I").thickness * M;
  const was = useRef({ x: 0, z: 0 });
  const down = useSurfaceDrag(
    y,
    () => {
      was.current = design.islandAt ?? islandHome(design);
      pickTop("I");
    },
    (x, z, x0, z0) =>
      set((d) => {
        const now = d.islandAt ?? islandHome(d);
        const right = d.shape === "straight" || d.shape === "l-left" ? 6500 : d.sizes.A.length;
        const left = d.shape === "l-right" ? -2500 : 0;
        const want = {
          x: Math.round(Math.max(left, Math.min(right - d.sizes.I.length, was.current.x + x - x0)) / 10) * 10,
          z: Math.round(Math.max(0, Math.min(5000, was.current.z + z - z0)) / 10) * 10,
        };
        const space = (at: { x: number; z: number }) => islandClearance(makeLayout({ ...d, islandAt: at })) ?? 0;
        // In a tight kitchen it can start closer than that, so never make it worse.
        const least = Math.min(WALKWAY, space(now));
        const clear = (at: { x: number; z: number }) => space(at) >= least;
        const next = [want, { x: want.x, z: now.z }, { x: now.x, z: want.z }].find(clear);
        return !next || (next.x === now.x && next.z === now.z) ? d : { ...d, islandAt: next };
      }),
  );
  useEffect(() => overThing(false), []);
  if (!top) return null;
  return (
    <mesh position={point(top, top.length / 2, top.depth / 2, y + 0.01)} onPointerDown={down} onPointerOver={overThing(true)} onPointerOut={overThing(false)}>
      <boxGeometry args={[top.length * M, 0.02, top.depth * M]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}
