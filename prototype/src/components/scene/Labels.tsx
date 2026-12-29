"use client";
// Labels that follow points in the 3D scene. One plain layer of HTML over the canvas:
// Label (inside the canvas) says what and where, LabelLayer (outside it) draws them.
import { invalidate, useFrame } from "@react-three/fiber";
import { useEffect, useId } from "react";
import { Vector3 } from "three";
import { create } from "zustand";
import { join, spread, type Box, type Joined, type Tag } from "@/lib/labels";

export type LabelKind = "pin" | "dim" | "bad" | "grip" | "grip-bad";
interface Item {
  at: [number, number, number];
  kind: LabelKind;
  text: string;
  /** Set this and the label gets out of the way of others that have it set. */
  move?: Tag["move"];
  group?: Tag["group"];
}
const useLabels = create<{ items: Record<string, Item>; joined: Joined[] }>()(() => ({ items: {}, joined: [] }));
const nodes = new Map<string, HTMLElement>();

export function Label({ at, kind, text, move, group }: Item) {
  const id = useId();
  const [x, y, z] = at;
  const { key, name, n } = group ?? {};
  useEffect(() => {
    useLabels.setState((s) => ({ items: { ...s.items, [id]: { at: [x, y, z], kind, text, move, group: key && name ? { key, name, n } : undefined } } }));
  }, [id, x, y, z, kind, text, move, key, name, n]);
  useEffect(
    () => () =>
      useLabels.setState((s) => {
        const items = { ...s.items };
        delete items[id];
        return { items };
      }),
    [id],
  );
  return null;
}

const v = new Vector3();
const put = (el: HTMLElement, x: number, y: number, show: boolean) => {
  el.style.visibility = show ? "visible" : "hidden";
  el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
};

/** Goes inside the canvas once, and keeps every label on its point and clear of the others. */
export function LabelTracker() {
  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld();
    const { items, joined } = useLabels.getState();
    const loose: Tag[] = [];
    /** Measurements stay on their lines, and the others move out of their way. */
    const fixed: Box[] = [];
    for (const [id, item] of Object.entries(items)) {
      const el = nodes.get(id);
      if (!el) continue;
      v.set(...item.at).project(camera);
      const x = ((v.x + 1) / 2) * size.width;
      const y = ((1 - v.y) / 2) * size.height;
      const show = v.z < 1;
      if (item.move && show) loose.push({ id, x, y, w: el.offsetWidth, h: el.offsetHeight, bad: item.kind === "bad", group: item.group, move: item.move });
      else {
        put(el, x, y, show);
        if (show && (item.kind === "dim" || item.kind === "bad")) fixed.push({ x, y, w: el.offsetWidth, h: el.offsetHeight });
      }
    }

    const now = join(loose);
    if (JSON.stringify(now) !== JSON.stringify(joined)) useLabels.setState({ joined: now });
    const inside = new Set(now.flatMap((j) => j.ids));
    const free = loose.filter((t) => !inside.has(t.id));
    for (const j of now) {
      const mine = loose.filter((t) => j.ids.includes(t.id));
      for (const t of mine) put(nodes.get(t.id)!, t.x, t.y, false);
      // Its own label is drawn just after this frame, and placed in the next one.
      const el = nodes.get(j.key);
      const mean = (k: "x" | "y") => mine.reduce((a, t) => a + t[k], 0) / mine.length;
      if (el) free.push({ id: j.key, x: mean("x"), y: mean("y"), w: el.offsetWidth, h: el.offsetHeight, move: mine[0].move });
    }
    // Stay out from under the 3D, Plan and Close-up buttons.
    const y = spread(free, size.width < 700 ? 60 : 76, fixed);
    for (const t of free) put(nodes.get(t.id)!, t.x, y.get(t.id)!, true);
  });
  return null;
}

const LOOK: Record<LabelKind, string> = {
  pin: "rounded-full bg-white px-3.5 py-1.5 text-brand shadow-float",
  dim: "rounded-md bg-brand px-3 py-1.5 text-white",
  bad: "rounded-md bg-bad px-3 py-1.5 text-white",
  grip: "z-10 grid size-9 place-items-center rounded-full bg-white text-brand shadow-float md:size-11",
  "grip-bad": "z-10 grid size-9 place-items-center rounded-full bg-white text-bad shadow-float md:size-11",
};

export function LabelLayer() {
  const items = useLabels((s) => s.items);
  const joined = useLabels((s) => s.joined);
  useEffect(() => invalidate(), [items, joined]);
  const all: [string, Pick<Item, "kind" | "text">][] = [...Object.entries(items), ...joined.map((j): [string, Pick<Item, "kind" | "text">] => [j.key, { kind: j.bad ? "bad" : "pin", text: j.text }])];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {all.map(([id, item]) => (
        <div
          key={id}
          ref={(el) => {
            if (el) nodes.set(id, el);
            else nodes.delete(id);
          }}
          style={{ visibility: "hidden" }}
          className={`absolute top-0 left-0 text-xs font-semibold whitespace-nowrap select-none md:text-[13px] ${LOOK[item.kind]}`}
        >
          {item.kind.startsWith("grip") ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" />
            </svg>
          ) : (
            item.text
          )}
        </div>
      ))}
    </div>
  );
}
