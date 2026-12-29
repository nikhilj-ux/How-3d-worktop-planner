"use client";
// Labels that follow points in the 3D scene. One plain layer of HTML over the canvas:
// Label (inside the canvas) says what and where, LabelLayer (outside it) draws them.
import { invalidate, useFrame } from "@react-three/fiber";
import { useEffect, useId } from "react";
import { Vector3 } from "three";
import { create } from "zustand";

export type LabelKind = "pin" | "dim" | "bad" | "grip" | "grip-bad";
interface Item {
  at: [number, number, number];
  kind: LabelKind;
  text: string;
}
const useLabels = create<{ items: Record<string, Item> }>()(() => ({ items: {} }));
const nodes = new Map<string, HTMLElement>();

export function Label({ at, kind, text }: Item) {
  const id = useId();
  const [x, y, z] = at;
  useEffect(() => {
    useLabels.setState((s) => ({ items: { ...s.items, [id]: { at: [x, y, z], kind, text } } }));
  }, [id, x, y, z, kind, text]);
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
/** Goes inside the canvas once, and keeps every label on its point. */
export function LabelTracker() {
  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld();
    for (const [id, item] of Object.entries(useLabels.getState().items)) {
      const el = nodes.get(id);
      if (!el) continue;
      v.set(...item.at).project(camera);
      el.style.visibility = v.z < 1 ? "visible" : "hidden";
      el.style.transform = `translate(${((v.x + 1) / 2) * size.width}px, ${((1 - v.y) / 2) * size.height}px) translate(-50%, -50%)`;
    }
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
  useEffect(() => invalidate(), [items]);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Object.entries(items).map(([id, item]) => (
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
