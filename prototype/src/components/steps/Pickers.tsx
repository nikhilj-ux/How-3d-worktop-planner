"use client";
// Small drawings of a worktop for choosing sides, corners and joint places, as on the live builder.
import { useId, type ReactNode } from "react";
import { EDGES } from "@/lib/features";
import type { EdgeId, JointType, Side } from "@/lib/design";

const WOOD = "bg-[#ecdac8]";

function Mark({ name, on, onChange, label, className, bar }: { name: string; on: boolean; onChange: () => void; label: string; className: string; bar: string }) {
  return (
    <label className={`absolute flex cursor-pointer items-center justify-center gap-2 rounded text-[13px] has-focus-visible:outline-2 has-focus-visible:outline-leaf ${on ? "font-semibold text-leaf" : ""} ${className}`}>
      <input type="checkbox" name={name} checked={on} onChange={onChange} className="sr-only" />
      <span>{label}</span>
      <span aria-hidden className={`${bar} ${on ? "bg-leaf" : "bg-[#a9b2ba]"}`} />
    </label>
  );
}

/** Tick one or more sides. Ellipse ends only offer the left and right. */
export function SidePicker<S extends Side>({ label, sides, value, onToggle }: { label: string; sides: { id: S; name: string }[]; value: S[]; onToggle: (s: S) => void }) {
  const name = useId();
  const at: Record<Side, { box: string; bar: string }> = {
    back: { box: "inset-x-14 top-0 h-11 flex-col gap-1!", bar: "h-2 w-full" },
    face: { box: "inset-x-14 bottom-0 h-11 flex-col-reverse gap-1!", bar: "h-2 w-full" },
    left: { box: "top-9 bottom-9 left-0 w-16 justify-end!", bar: "h-full w-2" },
    right: { box: "top-9 bottom-9 right-0 w-16 flex-row-reverse justify-end!", bar: "h-full w-2" },
  };
  return (
    <fieldset className="relative mx-auto h-44 w-full max-w-[330px]">
      <legend className="sr-only">{label}</legend>
      <span aria-hidden className={`absolute inset-x-16 inset-y-11 ${WOOD}`} />
      {sides.map((s) => (
        <Mark key={s.id} name={name} on={value.includes(s.id)} onChange={() => onToggle(s.id)} label={s.name} className={at[s.id].box} bar={at[s.id].bar} />
      ))}
    </fieldset>
  );
}

/** Tick places around the edge, on a three by three grid with the middle left out. */
export function SpotPicker<T extends string>({ label, spots, value, onToggle, mark }: { label: string; spots: { id: T; name: string; row: 1 | 2 | 3; col: 1 | 2 | 3 }[]; value: T[]; onToggle: (s: T) => void; mark?: ReactNode }) {
  const name = useId();
  const rows = spots.some((s) => s.row === 2) ? 3 : 2;
  return (
    <fieldset className={`rounded-lg p-2 ${WOOD}`}>
      <legend className="sr-only">{label}</legend>
      <div className={`grid gap-2 ${spots.some((s) => s.col === 2) ? "grid-cols-3" : "grid-cols-2 gap-x-16"} ${rows === 2 ? "gap-y-8" : ""}`}>
        {spots.map((s) => (
          <label
            key={s.id}
            style={{ gridRow: rows === 2 && s.row === 3 ? 2 : s.row, gridColumn: spots.some((x) => x.col === 2) ? s.col : s.col === 3 ? 2 : 1 }}
            className={`grid min-h-11 cursor-pointer place-items-center rounded-md px-1 text-center text-[13px] leading-tight has-focus-visible:outline-2 has-focus-visible:outline-leaf ${value.includes(s.id) ? "bg-leaf font-semibold text-white" : "bg-white hover:bg-soft"}`}
          >
            <input type="checkbox" name={name} checked={value.includes(s.id)} onChange={() => onToggle(s.id)} className="sr-only" />
            {s.name}
            {mark}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** What each place gets, as on the live builder: a bar for bolts, dots for dowels, or both. */
export function JointMark({ type }: { type: JointType }) {
  return (
    <span aria-hidden className={`flex h-2.5 w-10 items-center justify-evenly rounded-xs ${type === "cookie" ? "" : "bg-current/35"}`}>
      {type !== "standard" && [0, 1, 2].map((i) => <span key={i} className="size-2 rounded-full bg-current" />)}
    </span>
  );
}

/** What the drawing on the worktop shows. */
export function JointKey({ type }: { type: JointType }) {
  return (
    <div className="space-y-2 text-sm text-ink-2">
      <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
        {type !== "cookie" && (
          <li className="flex items-center gap-2">
            <svg width="34" height="16" viewBox="0 0 34 16" aria-hidden>
              <path d="M1 1H11V5H23V1H33V15H23V11H11V15H1Z" fill="#12352d" stroke="#1f8964" strokeWidth="1.5" />
              <path d="M4 8H30M8.5 4V12M25.5 4V12" stroke="#f4f6f5" strokeWidth="2" />
            </svg>
            Connector bolts
          </li>
        )}
        {type !== "standard" && (
          <li className="flex items-center gap-2">
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
              <circle cx="8" cy="8" r="6.75" fill="#e6c08a" stroke="#1f8964" strokeWidth="1.5" />
            </svg>
            Cookie dowels
          </li>
        )}
      </ul>
      <p>Shown on top so you can see them. The cuts are on the underside. This is just a visual representation of the worktop.</p>
    </div>
  );
}

/** The side view of an edge profile, enlarged. */
function EdgeView({ id }: { id: EdgeId }) {
  const e = EDGES.find((x) => x.id === id)!;
  const k = 1.6;
  const t = e.top.size * k;
  const b = (e.bottom?.size ?? 0) * k;
  const bend = (c: { kind: string }, size: number, dx: number, dy: number) => (c.kind === "round" ? `a${size},${size} 0 0 1 ${dx},${dy}` : `l${dx},${dy}`);
  const d = `M90,48 H${10 + b} ${e.bottom ? bend(e.bottom, b, -b, -b) : ""} V${8 + t} ${bend(e.top, t, t, -t)} H90 Z`;
  return (
    <svg viewBox="0 0 90 56" className="w-full rounded bg-fill" aria-hidden>
      <path d={d} fill="#b98a56" />
      <path d="M34,8 V48 M62,8 V48" stroke="#8f6638" strokeWidth="0.8" opacity="0.6" />
    </svg>
  );
}

export function EdgePicker({ value, onChange }: { value: EdgeId | null; onChange: (e: EdgeId) => void }) {
  const name = useId();
  return (
    <fieldset className="grid grid-cols-3 gap-2">
      <legend className="sr-only">Select edge profile</legend>
      {EDGES.map((e) => (
        <label key={e.id} className={`cursor-pointer rounded-lg p-1.5 text-[13px] leading-snug has-focus-visible:outline-2 has-focus-visible:outline-leaf ${value === e.id ? "border-2 border-leaf bg-leaf-soft font-semibold" : "border border-line-2 hover:border-ink-3"}`}>
          <input type="radio" name={name} checked={value === e.id} onChange={() => onChange(e.id)} className="sr-only" />
          <EdgeView id={e.id} />
          <span className="mt-1.5 block">{e.name}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** A card with a radio button, a price, and a crossed-out price when it is on offer. */
export function Priced({ now, was }: { now: string; was?: string }) {
  return (
    <span className="flex flex-wrap items-center gap-x-1.5">
      {was && <s className="text-xs font-normal text-ink-3">{was}</s>}
      <span className="font-semibold">{now}</span>
      {was && <Off />}
    </span>
  );
}
export const Off = ({ children = "10% Off" }: { children?: ReactNode }) => <span className="rounded bg-bad px-1.5 py-0.5 text-xs font-semibold text-white">{children}</span>;
