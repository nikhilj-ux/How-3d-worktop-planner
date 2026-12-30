"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { Issue } from "@/lib/rules";
import { useStore } from "@/store";

const ICON = {
  check: "M5 12.5l4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  back: "M15 5l-7 7 7 7",
  next: "M5 12h14M13 6l6 6-6 6",
  close: "M6 6l12 12M18 6L6 18",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8v.01",
  warn: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v6M12 16v.01",
  undo: "M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3",
  redo: "M16 5l4 4-4 4M20 9H10a5 5 0 0 0 0 10h3",
  fit: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  save: "M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10.5a3.8 3.8 0 0 1-.5 7.5M12 12v7M9.5 16.5L12 19l2.5-2.5",
  up: "M6 15l6-6 6 6",
  down: "M6 9l6 6 6-6",
  pen: "M4 20l1-4L16 5l3 3L8 19z",
  bin: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13",
} as const;

export function Icon({ name, size = 20, className = "" }: { name: keyof typeof ICON; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`shrink-0 ${className}`}>
      <path d={ICON[name]} />
    </svg>
  );
}

export function Button({ children, onClick, kind = "primary", disabled, className = "" }: { children: ReactNode; onClick?: () => void; kind?: "primary" | "secondary"; disabled?: boolean; className?: string }) {
  const look =
    kind === "primary"
      ? "bg-brand text-white hover:bg-[#0d4c40] disabled:bg-fill disabled:text-ink-3"
      : "border border-ink bg-white text-ink hover:bg-soft disabled:border-line disabled:text-ink-3";
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`h-[52px] rounded-lg px-5 text-base font-semibold whitespace-nowrap transition-colors ${look} ${className}`}>
      {children}
    </button>
  );
}

export function LinkButton({ children, onClick, className = "" }: { children: ReactNode; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={`-my-2 inline-flex min-h-11 items-center gap-1.5 text-left text-sm font-semibold text-leaf hover:underline ${className}`}>
      {children}
    </button>
  );
}

export function Heading({ title, text }: { title: string; text?: string }) {
  return (
    <div>
      <h1 className="text-xl leading-snug font-semibold md:text-2xl">{title}</h1>
      {text && <p className="mt-1 text-sm text-ink-2 md:mt-2 md:text-base">{text}</p>}
    </div>
  );
}

export function Group({ title, side, children }: { title: string; side?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold">{title}</h2>
        {side && <span className="text-xs text-ink-2">{side}</span>}
      </div>
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}

export interface Option<T> {
  value: T;
  label: string;
  off?: string;
}
/** One choice from a few. Behaves as radio buttons for keyboards and screen readers. */
export function Choice<T extends string | number | boolean>({ label, options, value, onChange, pairs }: { label: string; options: Option<T>[]; value: T; onChange: (v: T) => void; /** Two to a row, with the radio button showing. */ pairs?: boolean }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      <div className={`grid ${pairs ? "gap-4" : "gap-2"}`} style={{ gridTemplateColumns: `repeat(${pairs ? 2 : options.length}, minmax(0, 1fr))` }}>
        {options.map((o) => (
          <label
            key={String(o.value)}
            title={o.off}
            className={`${pairs ? "flex min-h-12 items-center justify-center gap-2" : "grid min-h-11 place-items-center"} rounded-lg px-1.5 text-center text-sm leading-tight has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-leaf ${
              o.off
                ? "border border-line bg-fill text-ink-3"
                : o.value === value
                  ? "cursor-pointer border-2 border-leaf bg-leaf-soft font-semibold"
                  : "cursor-pointer border border-line-2 bg-white hover:border-ink-3"
            }`}
          >
            <input type="radio" name={name} className={pairs ? "size-4 shrink-0 accent-leaf outline-none" : "sr-only"} disabled={!!o.off} checked={o.value === value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const show = (n: number) => n.toLocaleString("en-GB");

/** A millimetre box, as on the live builder. It passes on whole numbers as you type and tidies up when you leave it. */
export function Field({ label, value, onChange, bad, min = 0, max = 9999, hint, off }: { label: string; value: number; onChange?: (n: number) => void; bad?: boolean; min?: number; max?: number; hint?: ReactNode; off?: boolean }) {
  const id = useId();
  const [text, setText] = useState<string | null>(null);
  const hold = useStore((s) => s.hold);
  const release = useStore((s) => s.release);
  const parse = (t: string) => {
    const n = Number(t.replace(/[,\s]|mm/g, ""));
    return t.trim() !== "" && Number.isInteger(n) && n >= 0 && n <= max ? n : null;
  };
  // Dragging, undo or a fix can change the value while the box still holds typed text.
  const typed = text !== null && (parse(text) === null || parse(text) === value) ? text : null;
  const wrong = bad || (typed !== null && typed.trim() !== "" && parse(typed) === null);
  const step = (by: number) => onChange?.(Math.max(min, Math.min(max, Math.round(value) + by)));
  return (
    <div className="row-span-3 grid min-w-0 grid-rows-subgrid content-start gap-y-0">
      <label htmlFor={id} className={`mb-1.5 block self-end text-sm leading-snug ${wrong ? "text-bad" : ""}`}>
        {label}
      </label>
      <div className={`flex h-12 items-stretch overflow-hidden rounded-lg focus-within:outline-2 focus-within:outline-leaf ${off ? "border border-line bg-fill text-ink-3" : wrong ? "border-2 border-bad bg-white" : "border border-line-2 bg-white"}`}>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          disabled={off}
          aria-invalid={wrong || undefined}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="w-full min-w-0 bg-transparent pl-3 text-base font-semibold outline-none"
          value={typed ?? show(value)}
          onFocus={(e) => {
            hold();
            setText(String(value));
            const el = e.currentTarget;
            requestAnimationFrame(() => el.select());
          }}
          onChange={(e) => {
            setText(e.target.value);
            const n = parse(e.target.value);
            if (n !== null) onChange?.(n);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            const by = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
            if (!by) return;
            e.preventDefault();
            setText(null);
            step(by * (e.shiftKey ? 10 : 1));
          }}
          onBlur={() => {
            setText(null);
            release();
          }}
        />
        <span className="self-center px-2 text-sm text-ink-3">mm</span>
        {/* Arrow keys do the same, so these stay out of the tab order. */}
        <span className="grid w-9 shrink-0 grid-rows-2 border-l border-line">
          {[1, -1].map((by) => (
            <button key={by} type="button" tabIndex={-1} aria-label={`${by > 0 ? "Increase" : "Decrease"} ${label}`} disabled={off || (by < 0 ? value <= min : value >= max)} onClick={() => step(by)} className="grid place-items-center text-ink-2 enabled:hover:bg-soft disabled:text-line-2">
              <Icon name={by > 0 ? "up" : "down"} size={14} />
            </button>
          ))}
        </span>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-[13px] leading-snug text-ink-2">
          {hint}
        </p>
      )}
    </div>
  );
}

export const Fields = ({ children }: { children: ReactNode }) => (
  <div className="flow-root">
    <div className="-mb-4 grid grid-cols-2 gap-x-3 [&>*]:mb-4">{children}</div>
  </div>
);

export function Note({ icon = "info", children }: { icon?: "info" | "check"; children: ReactNode }) {
  return (
    <div className="flex gap-3 rounded-lg bg-leaf-soft px-3.5 py-3">
      <Icon name={icon} className="mt-px text-leaf" />
      <div>{children}</div>
    </div>
  );
}

export function Problem({ issue }: { issue: Issue }) {
  const set = useStore((s) => s.edit);
  const ref = useRef<HTMLDivElement>(null);
  // A drag can cause this while the message is out of sight.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <div ref={ref} role="alert" className="flex gap-3 rounded-lg border border-bad bg-bad-soft p-3.5">
      <Icon name="warn" className="mt-px text-bad" />
      <div>
        <p className="font-semibold">{issue.title}</p>
        {issue.detail && <p>{issue.detail}</p>}
        {issue.fix && (
          <button type="button" className="-mb-2 inline-flex min-h-11 items-center font-semibold text-brand underline" onClick={() => set(issue.fix!.design)}>
            {issue.fix.label}
          </button>
        )}
      </div>
    </div>
  );
}

export function Toggle({ title, detail, on, onChange }: { title: string; detail: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-3 rounded-lg border border-line bg-white px-3.5 py-2.5 text-left hover:border-ink-3">
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-xs text-ink-2">{detail}</span>
      </span>
      <span className={`flex h-6 w-11 shrink-0 items-center rounded-full px-[3px] transition-colors ${on ? "bg-leaf" : "bg-line-2"}`}>
        <span className={`size-[18px] rounded-full bg-white transition-transform ${on ? "translate-x-5" : ""}`} />
      </span>
    </button>
  );
}

/** The live builder's amber notice. */
export const Tip = ({ children }: { children: ReactNode }) => (
  <div className="flex gap-3 rounded-lg border border-[#f3d9a4] bg-[#fdf6e7] px-3.5 py-3">
    <Icon name="info" className="mt-px text-[#b7791f]" />
    <div>{children}</div>
  </div>
);

export function Tick({ children, on, onChange }: { children: ReactNode; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="size-[18px] shrink-0 accent-leaf" />
      <span>{children}</span>
    </label>
  );
}

export function Comment({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const id = useId();
  const hold = useStore((s) => s.hold);
  const release = useStore((s) => s.release);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-base font-semibold">
        Add a comment <span className="text-sm font-normal">(optional)</span>
      </label>
      <textarea id={id} rows={3} maxLength={500} value={value} placeholder="Type your comment here..." onFocus={hold} onBlur={release} onChange={(e) => onChange(e.target.value)} className="block w-full rounded-lg border border-line-2 px-3 py-2.5 text-base outline-leaf" />
    </div>
  );
}

export function RadioCard({ title, detail, side, on, onChange, name }: { title: string; detail?: ReactNode; side?: ReactNode; on: boolean; onChange: () => void; name: string }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 rounded-lg px-3.5 py-3 has-focus-visible:outline-2 has-focus-visible:outline-leaf ${on ? "border-2 border-leaf bg-leaf-soft" : "border border-line-2 bg-white hover:border-ink-3"}`}>
      <input type="radio" name={name} checked={on} onChange={onChange} className="mt-1 size-[18px] accent-leaf" />
      <span className="flex-1">
        <span className="block font-semibold">{title}</span>
        {detail && <span className="block text-ink-2">{detail}</span>}
      </span>
      {side && <span className="text-right font-semibold">{side}</span>}
    </label>
  );
}
