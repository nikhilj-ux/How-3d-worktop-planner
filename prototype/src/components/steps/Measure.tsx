"use client";
import { useState } from "react";
import { Choice, Field, Fields, Heading, LinkButton, Note, Problem, RadioCard } from "@/components/ui";
import { mm, pounds } from "@/lib/catalogue";
import { TOP_NAME, type TopId } from "@/lib/design";
import { allowance, layout, type Top } from "@/lib/layout";
import { bestSaving, planTop, quote, stock } from "@/lib/pricing";
import { issues, needsJoin } from "@/lib/rules";
import { useStore } from "@/store";

function hint(t: Top, wall: number, matches: boolean, shape: string) {
  if (t.id === "I") return `Supplied at ${mm(t.length)} × ${mm(t.depth)} mm.`;
  if (t.leftEnd === "stops" || t.rightEnd === "stops") return `Cut to ${mm(t.length)} mm to meet Worktop A.`;
  const gap = shape === "u" ? "a 5 mm gap at each wall" : "a 5 mm gap";
  return `${matches ? "Supplied at" : "Cut to"} ${mm(t.length)} mm, leaving ${gap} for the wood to move.`;
}
const PLACE: Record<TopId, string> = { A: "Longest wall", B: "From the corner", C: "From the corner", I: "Freestanding" };

function StockPicker({ t, thickness, onPick }: { t: Top; thickness: 20 | 27 | 40; onPick: (l: number, w: number) => void }) {
  const boards = stock(thickness).sort((a, b) => a.length - b.length || a.width - b.width);
  return (
    <div className="grid grid-cols-2 gap-2">
      {boards.map((b) => {
        const on = b.length === t.length && b.width === t.depth;
        return (
          <button
            key={`${b.length}x${b.width}`}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(b.length, b.width)}
            className={`flex min-h-11 items-center justify-between gap-1 rounded-lg px-3 py-1.5 text-left text-[13px] ${on ? "border-2 border-leaf bg-leaf-soft font-semibold" : "border border-line-2 hover:border-ink-3"}`}
          >
            <span>
              {mm(b.length)} × {mm(b.width)}
            </span>
            <span className="text-ink-2">{pounds(b.price)}</span>
          </button>
        );
      })}
    </div>
  );
}

export function MeasureStep({ small }: { small: boolean }) {
  const d = useStore((s) => s.design);
  const set = useStore((s) => s.set);
  const active = useStore((s) => s.top);
  const pickTop = useStore((s) => s.pickTop);
  const [stockSize, setStockSize] = useState(false);
  const tops = layout(d).tops;
  const found = issues(d).filter((i) => i.step === "measure");
  const joins = needsJoin(d);
  const saving = bestSaving(d);
  const q = quote(d);
  const size = (id: TopId, p: { length?: number; depth?: number }) =>
    set((x) => ({
      ...x,
      sized: true,
      sizes: { ...x.sizes, [id]: { ...x.sizes[id], ...p } },
      joinOk: x.joinOk.filter((j) => j !== id),
    }));
  const isStock = (id: TopId) => {
    const p = q.plans[id];
    return !!p?.ok && p.pieces.every((x) => !x.cut);
  };
  const matching = tops.filter((t) => isStock(t.id));

  const card = (t: Top) => {
    const wrong = found.filter((i) => i.top === t.id);
    const join = joins.find((j) => j.top === t.id);
    const s = d.sizes[t.id];
    const isle = t.id === "I";
    return (
      <section key={t.id} onFocus={() => pickTop(t.id)} className="space-y-2.5">
        {!small && (
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold">{TOP_NAME[t.id]}</h2>
            <span className="text-xs text-ink-2">{t.id === "B" && d.shape === "galley" ? "Opposite wall" : PLACE[t.id]}</span>
          </div>
        )}
        {stockSize ? (
          <StockPicker t={t} thickness={d.thickness} onPick={(l, w) => size(t.id, { length: l + allowance({ ...d, sizes: { ...d.sizes, [t.id]: { ...s, depth: w } } }, t.id), depth: w })} />
        ) : (
          <Fields>
            <Field label={isle ? "Length" : "Wall length"} value={s.length} bad={!!join || wrong.some((i) => i.field === "length")} onChange={(length) => size(t.id, { length })} />
            <Field label={isle ? "Width" : "Depth"} value={s.depth} bad={wrong.some((i) => i.field === "depth")} onChange={(depth) => size(t.id, { depth })} />
          </Fields>
        )}
        {wrong.length === 0 && !join && <p className="text-ink-2">{hint(t, s.length, isStock(t.id), d.shape)}</p>}
        {wrong.map((i) => (
          <Problem key={i.title} issue={i} />
        ))}
        {join && (
          <div role="group" aria-label={`${TOP_NAME[t.id]} is too long for one board`} className="space-y-2.5">
            <p role="alert" className="text-bad">
              This is {mm(join.over)} mm longer than our longest {d.thickness} mm Prime Oak board.
            </p>
            <RadioCard
              name={`join-${t.id}`}
              on
              onChange={() => {}}
              title="Join two pieces"
              detail={`${join.plan.pieces.map((p) => `${mm(p.length)} mm`).join(" and ")}, with one joint`}
              side="+£74.00"
            />
            <RadioCard
              name={`join-${t.id}`}
              on={false}
              onChange={() => size(t.id, { length: join.longest + allowance(d, t.id) })}
              title={`Shorten it to ${mm(join.longest)} mm`}
              detail="One piece, with no joint"
            />
          </div>
        )}
        {!join && planHasJoint(t, d.thickness) && <p className="text-ink-2">Made in two pieces, with one joint.</p>}
      </section>
    );
  };

  return (
    <>
      <Heading title="Enter your measurements" text={small ? undefined : "Measure along the wall in millimetres. We work out the cuts."} />
      {small ? (
        <Choice label="Which worktop?" value={active} onChange={pickTop} options={tops.map((t) => ({ value: t.id, label: TOP_NAME[t.id] }))} />
      ) : (
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-fill p-1">
          {[false, true].map((v) => (
            <button key={String(v)} type="button" aria-pressed={stockSize === v} onClick={() => setStockSize(v)} className={`h-10 rounded-md text-sm font-semibold ${stockSize === v ? "bg-white shadow-sm" : "text-ink-2"}`}>
              {v ? "Pick a stock size" : "Enter my measurements"}
            </button>
          ))}
        </div>
      )}
      {(small ? tops.filter((t) => t.id === active) : tops).map(card)}
      {small && <LinkButton onClick={() => setStockSize(!stockSize)}>{stockSize ? "Enter my measurements instead" : "Pick a stock size instead"}</LinkButton>}
      {saving && (
        <div className="rounded-lg bg-leaf-soft p-3.5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-base font-semibold">Save {pounds(saving.saves)}</p>
            <LinkButton onClick={() => set({ ...saving.design, sized: true })}>Use this size</LinkButton>
          </div>
          <p>
            Make {saving.top === "I" ? "the island" : TOP_NAME[saving.top]} {mm(saving.length)} × {mm(saving.depth)} mm to match a cheaper board.
          </p>
        </div>
      )}
      {!found.length && !joins.length && matching.length > 0 && (!small || matching.some((t) => t.id === active)) && (
        <Note icon="check">
          {small
            ? "This matches a stock board, so there is no cutting charge."
            : `${listNames(matching.map((t) => (t.id === "I" ? "your island" : TOP_NAME[t.id])))} ${matching.length > 1 ? "match our stock boards" : "matches a stock board"}, so there is no cutting charge for ${matching.length > 1 ? "them" : "it"}.`}
        </Note>
      )}
    </>
  );
}

const planHasJoint = (t: Top, th: 20 | 27 | 40) => {
  const p = planTop(t.length, t.depth, th);
  return p.ok && p.pieces.length > 1;
};
const listNames = (n: string[]) => {
  const s = n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : n[0];
  return s[0].toUpperCase() + s.slice(1);
};
