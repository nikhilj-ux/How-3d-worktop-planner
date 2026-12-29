"use client";
import { Group, Heading, Note } from "@/components/ui";
import type { Shape } from "@/lib/design";
import { islandClearance, layout } from "@/lib/layout";
import { useStore } from "@/store";

const SHAPES: { id: Shape; label: string; d: string }[] = [
  { id: "straight", label: "Straight run", d: "M0 10h32v9H0z" },
  { id: "l-left", label: "L, left corner", d: "M0 0h32v9H9v19H0z" },
  { id: "l-right", label: "L, right corner", d: "M0 0h32v28h-9V9H0z" },
  { id: "u", label: "U-shape", d: "M0 0h32v28h-9V9H9v19H0z" },
  { id: "galley", label: "Galley", d: "M0 0h32v9H0zM0 19h32v9H0z" },
];

export function LayoutStep() {
  const d = useStore((s) => s.design);
  const setShape = useStore((s) => s.setShape);
  const set = useStore((s) => s.set);
  const gap = islandClearance(layout(d));
  const galley = d.shape === "galley";
  return (
    <>
      <Heading title="What shape is your kitchen?" text="Stand facing your longest worktop and pick the shape you see." />
      <fieldset>
        <legend className="sr-only">Kitchen shape</legend>
        <div className="grid grid-cols-3 gap-2 md:gap-3">
          {SHAPES.map((s) => {
            const on = s.id === d.shape;
            return (
              <label
                key={s.id}
                className={`flex h-24 cursor-pointer flex-col items-center justify-center gap-2.5 rounded-lg text-center text-[13px] leading-tight has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-leaf md:h-28 md:gap-4 ${
                  on ? "border-2 border-leaf bg-leaf-soft font-semibold" : "border border-line-2 hover:border-ink-3"
                }`}
              >
                <input type="radio" name="shape" className="sr-only" checked={on} onChange={() => setShape(s.id)} />
                <svg width="32" height="28" viewBox="0 0 32 28" aria-hidden>
                  <path d={s.d} fill={on ? "#093b32" : "#adb5bd"} />
                </svg>
                {s.label}
              </label>
            );
          })}
        </div>
      </fieldset>
      <Group title="Do you want an island?">
        <p className="-mt-2 text-ink-2">{galley ? "A galley has worktops on both sides, so there is no room for one." : "You can drag it to move it, and change its size later."}</p>
        <div className="grid grid-cols-2 gap-3">
          {[
            { on: true, title: "Yes, add one", text: "A separate worktop in the middle" },
            { on: false, title: "No island", text: "Just the worktops on the wall" },
          ].map((o) => {
            const picked = d.island === o.on;
            const off = galley && o.on;
            return (
              <label
                key={o.title}
                className={`rounded-lg p-3.5 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-leaf ${
                  off ? "border border-line bg-fill text-ink-3" : picked ? "cursor-pointer border-2 border-leaf bg-leaf-soft" : "cursor-pointer border border-line-2 hover:border-ink-3"
                }`}
              >
                <input type="radio" name="island" className="sr-only" disabled={off} checked={picked} onChange={() => set((x) => ({ ...x, island: o.on }))} />
                <span className="block font-semibold">{o.title}</span>
                <span className={`block text-[13px] leading-snug ${off ? "" : "text-ink-2"}`}>{o.text}</span>
              </label>
            );
          })}
        </div>
      </Group>
      {gap !== null && gap < 900 && <Note>The smallest walkway around your island is {gap} mm. About 1,000 mm is comfortable.</Note>}
    </>
  );
}
