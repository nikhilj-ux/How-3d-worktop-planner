"use client";
import { Html } from "@react-three/drei";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { Plane, Raycaster, Vector2, Vector3 } from "three";
import type { Design } from "@/lib/design";
import { islandClearance, islandHome, layout as makeLayout, toLocal, type Layout } from "@/lib/layout";
import type { Issue } from "@/lib/rules";
import { useStore } from "@/store";
import { M, UNIT_TOP } from "./geometry";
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

const cursor = (c: string) => () => {
  document.body.style.cursor = c;
};

function Grip({ at, bad }: { at: [number, number, number]; bad?: boolean }) {
  return (
    <Html position={at} center zIndexRange={[6, 6]} style={{ pointerEvents: "none" }}>
      <div data-grip className="grid size-9 place-items-center rounded-full bg-white shadow-float md:size-11">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={bad ? "#c23737" : "#093b32"} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" />
        </svg>
      </div>
    </Html>
  );
}

/** The sink, hob or hole being placed. */
export function PlacingHandle({ design, layout, found }: { design: Design; layout: Layout; found: Issue[] }) {
  const panel = useStore((s) => s.panel);
  const set = useStore((s) => s.set);
  const y = UNIT_TOP + design.thickness * M;
  const cut = panel === "sink" || panel === "hob" ? design[panel] : null;
  const hole = design.holes.find((h) => `hole-${h.id}` === panel) ?? null;
  const top = layout.tops.find((t) => t.id === (cut ?? hole)?.top);
  const was = useRef({ left: 0, across: 0 });
  const down = useSurfaceDrag(
    y,
    () => {
      if (cut) was.current = { left: cut.left, across: cut.front };
      else if (hole) was.current = { left: hole.left, across: hole.back };
    },
    (x, z, x0, z0) => {
      if (!top) return;
      const a = toLocal(top, x0, z0);
      const b = toLocal(top, x, z);
      const left = was.current.left + b.u - a.u;
      const clamp = (n: number, hi: number) => Math.round(Math.max(0, Math.min(hi, n)));
      set((d) => {
        if (cut && (panel === "sink" || panel === "hob") && d[panel]) {
          const c = d[panel];
          const fixed = panel === "sink" && d.sink?.fit === "belfast";
          const next = {
            ...c,
            left: clamp(left, top.length - c.w),
            front: fixed ? c.front : clamp(was.current.across + b.v - a.v, top.depth - c.d),
          };
          return next.left === c.left && next.front === c.front ? d : { ...d, [panel]: next };
        }
        if (!hole) return d;
        const r = hole.dia / 2;
        return {
          ...d,
          holes: d.holes.map((h) =>
            h.id === hole.id
              ? { ...h, left: Math.max(r, clamp(left, top.length - r)), back: Math.max(r, clamp(was.current.across - (b.v - a.v), top.depth - r)) }
              : h,
          ),
        };
      });
    },
  );
  useEffect(() => cursor(""), []);
  if (!top || !(cut || hole)) return null;
  const u = cut ? cut.left + cut.w / 2 : hole!.left;
  const v = cut ? cut.front + cut.d / 2 : top.depth - hole!.back;
  const w = cut ? Math.max(cut.w, 260) : 240;
  const d = cut ? Math.max(cut.d, 260) : 240;
  const sideways = Math.abs(top.u.x) > 0.5;
  const p = point(top, u, v, y + 0.02);
  return (
    <>
      <mesh
        position={p}
        onPointerDown={down}
        onPointerOver={cursor("grab")}
        onPointerOut={cursor("")}
      >
        <boxGeometry args={[(sideways ? w : d) * M, 0.04, (sideways ? d : w) * M]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <Grip at={p} bad={found.some((i) => i.target === panel)} />
    </>
  );
}

/** Move the island by dragging it. It stops 600 mm from the other worktops. */
export function IslandHandle({ design, layout }: { design: Design; layout: Layout }) {
  const set = useStore((s) => s.set);
  const pickTop = useStore((s) => s.pickTop);
  const top = layout.tops.find((t) => t.id === "I");
  const y = UNIT_TOP + design.thickness * M;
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
        const clear = (at: { x: number; z: number }) => (islandClearance(makeLayout({ ...d, islandAt: at })) ?? 0) >= 600;
        const next = [want, { x: want.x, z: now.z }, { x: now.x, z: want.z }].find(clear);
        return !next || (next.x === now.x && next.z === now.z) ? d : { ...d, islandAt: next };
      }),
  );
  useEffect(() => cursor(""), []);
  if (!top) return null;
  return (
    <mesh position={point(top, top.length / 2, top.depth / 2, y + 0.01)} onPointerDown={down} onPointerOver={cursor("grab")} onPointerOut={cursor("")}>
      <boxGeometry args={[top.length * M, 0.02, top.depth * M]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}
