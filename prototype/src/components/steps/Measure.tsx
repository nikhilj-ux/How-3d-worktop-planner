"use client";
import { useId, useState } from "react";
import { Choice, Field, Fields, Heading, LinkButton, Note, Problem, RadioCard } from "@/components/ui";
import { mm, pounds, productOf, sizeName, thicknesses, worktopName, type Board, type Product, type Thickness } from "@/lib/catalogue";
import { apart, isHeld, isMixed, joinType, offcutsOf, pickedBoard, stuffOf, topName, withBoard, withFeature, withJoin, withThickness, type TopId } from "@/lib/design";
import { allowance, layout, nameTogether, topIds, type Top } from "@/lib/layout";
import { JOINT_NAME } from "@/lib/features";
import { allWhole, bestSaving, cutPrice, isExtra, isJoined, joinPrice, joinWays, longestBoard, planTop, quote, sharedWith, wholeBoards } from "@/lib/pricing";
import { issues, least, needsJoin } from "@/lib/rules";
import { useStore } from "@/store";
import { BoardMap, CutFrom, PairList } from "./CutFrom";

function hint(t: Top, matches: boolean, shape: string, whole: boolean, kind: Product["kind"]) {
  if (whole) return `Fitted size ${mm(t.length)} × ${mm(t.depth)}mm.${matches ? "" : " Your fitter cuts it from a whole board."}`;
  if (t.free) return `Supplied at ${mm(t.length)} × ${mm(t.depth)}mm.`;
  if (t.leftEnd === "stops" || t.rightEnd === "stops") return `Cut to ${mm(t.length)}mm to meet Worktop A.`;
  const gap = shape === "u" ? "a 5mm gap at each wall" : "a 5mm gap";
  return `${matches ? "Supplied at" : "Cut to"} ${mm(t.length)}mm, leaving ${gap}${kind === "wood" ? " for the wood to move" : ""}.`;
}
const PLACE: Record<TopId, string> = { A: "Longest wall", B: "From the corner", C: "From the corner", I: "Freestanding" };

const chip = (on: boolean) => `min-h-11 min-w-12 rounded-lg px-3 text-sm ${on ? "border-2 border-leaf bg-leaf-soft font-semibold" : "border border-ink bg-white hover:bg-soft"}`;

/** One thickness for every worktop made of the same stuff, so those that join line up. */
function ThicknessChips({ id }: { id: TopId }) {
  const d = useStore((s) => s.design);
  const { product, thickness } = stuffOf(d, id);
  const set = useStore((s) => s.set);
  return (
    <div role="group" aria-label="Thickness" className="flex flex-wrap items-center gap-2">
      <span className="w-full text-[13px]">{d.shape === "single" ? "Thickness:" : `Thickness: (${isMixed(d) ? nameTogether(d, id) : "the same for every worktop"})`}</span>
      {thicknesses(productOf(product)).map((x) => (
        <button key={x} type="button" aria-pressed={thickness === x} onClick={() => set((y) => withThickness(y, x, id))} className={chip(thickness === x)}>
          {x}
        </button>
      ))}
    </div>
  );
}

/** Every board, listed and named as on the live builder. */
function StockPicker({ t, picked, product, thickness, onPick }: { t: Top; picked: Board | null; product: Product; thickness: Thickness; onPick: (l: number, w: number) => void }) {
  const [only, setOnly] = useState<number | null>(null);
  const name = useId();
  const boards = product.boards.filter((b) => b.thickness === thickness && (!only || b.length === only)).sort((a, b) => Number(b.inStock) - Number(a.inStock) || a.length - b.length || a.width - b.width);
  return (
    <div className="space-y-3">
      <div role="group" aria-label="Filter by Length" className="flex flex-wrap items-center gap-2">
        <span className="w-full text-[13px]">Filter by Length:</span>
        {[...new Set(product.boards.map((b) => b.length))].sort((a, b) => a - b).map((l) => (
          <button key={l} type="button" aria-pressed={only === l} onClick={() => setOnly(only === l ? null : l)} className={chip(only === l)}>
            {l / 1000}M
          </button>
        ))}
      </div>
      <ThicknessChips id={t.id} />
      <ul className="space-y-2">
        {boards.map((b) => {
          const on = b.inStock && (picked ? b.length === picked.length && b.width === picked.width : b.length === t.length && b.width === t.depth);
          return (
            <li key={`${b.length}x${b.width}`}>
              <label className={`flex min-h-12 items-center gap-2.5 rounded-lg px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-leaf ${on ? "border-2 border-leaf bg-leaf-soft" : "border border-line"} ${b.inStock ? "cursor-pointer hover:border-ink-3" : "text-ink-3"}`}>
                <input type="radio" name={name} disabled={!b.inStock} checked={on} onChange={() => onPick(b.length, b.width)} className="size-4 shrink-0 accent-leaf" />
                <span className="flex-1">
                  {sizeName(b.length, b.width, b.thickness)}
                  {b.width >= 1240 && b.inStock && " (1 Piece)"}
                  {!b.inStock && " - Out of stock"}
                </span>
                {b.was && <s className="text-xs text-ink-3">{pounds(b.was)}</s>}
                <span className="font-semibold">{pounds(b.price)}</span>
              </label>
            </li>
          );
        })}
        {!boards.length && <li className="text-ink-2">No {thickness}mm boards at this length.</li>}
      </ul>
    </div>
  );
}

export function MeasureStep({ small }: { small: boolean }) {
  const d = useStore((s) => s.design);
  const set = useStore((s) => s.set);
  const single = d.shape === "single";
  const productFor = (id: TopId) => productOf(stuffOf(d, id).product);
  const whole = allWhole(d);
  const active = useStore((s) => s.top);
  const pickTop = useStore((s) => s.pickTop);
  // Boards come first, as on live. Coming back to sizes that were typed shows them again.
  const [stockSize, setStockSize] = useState(!d.sized || topIds(d).some((id) => pickedBoard(d, id)));
  const tops = layout(d).tops;
  const found = issues(d).filter((i) => i.step === "measure");
  const joins = needsJoin(d);
  const saving = bestSaving(d);
  const q = quote(d);
  // Typing a size asks us to choose the board again, unless offcuts are being kept from the one they have.
  const size = (id: TopId, p: { length?: number; depth?: number }) =>
    set((x) => {
      const next = { ...x, sized: true, sizes: { ...x.sizes, [id]: { ...x.sizes[id], ...p } }, joinOk: x.joinOk.filter((j) => j !== id) };
      const fresh = x.joins[id] ? withJoin(next, id, { at: null }) : next;
      return offcutsOf(x, id).length || isHeld(x, id) ? fresh : withBoard(fresh, id, null);
    });
  // Picking a board starts again from the whole of it.
  const pickBoard = (id: TopId, length: number, width: number) =>
    set((x) => {
      const depth = { ...x, sizes: { ...x.sizes, [id]: { ...x.sizes[id], depth: width } } };
      const next = { ...depth, sized: true, sizes: { ...depth.sizes, [id]: { length: length + allowance(depth, id), depth: width } }, joinOk: x.joinOk.filter((j) => j !== id) };
      return withFeature(withBoard(next, id, { length, width }), id, "cut", null);
    });
  const isStock = (id: TopId) => {
    const p = q.plans[id];
    return !!p?.ok && p.pieces.every((x) => !x.cuts);
  };
  const matching = tops.filter((t) => isStock(t.id));
  /** One for each board that makes more than one worktop. */
  const sharing = tops.filter((t) => sharedWith(d, q.plans[t.id], t.id) && !isExtra(q.plans[t.id], t.id));

  const card = (t: Top) => {
    const wrong = found.filter((i) => i.top === t.id);
    const s = d.sizes[t.id];
    const isle = t.free;
    const min = least(d);
    const picked = pickedBoard(d, t.id);
    const product = productFor(t.id);
    const { thickness } = stuffOf(d, t.id);
    const stuff = stuffOf(d, t.id);
    const guide = wholeBoards(stuff);
    const plan = q.plans[t.id];
    // Every way to make it from two boards, once it is longer than one.
    const longest = longestBoard(t.depth, stuff);
    const ways = !stockSize && !wrong.length && isJoined(plan) ? joinWays(t.length, t.depth, stuff).slice(0, 3) : [];
    const one = planTop(longest, t.depth, stuff);
    const shorter = one.ok ? one.boards + (guide ? 0 : cutPrice(one.pieces)) : 0;
    return (
      <section key={t.id} onFocus={() => pickTop(t.id)} className="space-y-2.5">
        {!small && !single && (
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold">{topName(d, t.id)}</h2>
            <span className="text-xs text-ink-2">{t.id === "B" && d.shape === "galley" ? "Opposite wall" : PLACE[t.id]}</span>
          </div>
        )}
        {stockSize ? (
          <StockPicker t={t} picked={picked} product={product} thickness={thickness} onPick={(l, w) => pickBoard(t.id, l, w)} />
        ) : (
          <Fields>
            <Field label="Length" value={s.length} min={min.length + allowance(d, t.id)} hint={isle ? `Min. ${min.length}mm` : "The whole wall"} bad={wrong.some((i) => i.field === "length")} onChange={(length) => size(t.id, { length })} />
            <Field label="Width" value={s.depth} min={min.depth} hint={isle ? `Min. ${min.depth}mm` : "Front to back"} bad={wrong.some((i) => i.field === "depth")} onChange={(depth) => size(t.id, { depth })} />
          </Fields>
        )}
        {!stockSize && !guide && !isJoined(plan) && wrong.every((i) => i.title.startsWith("Cut to size")) && <CutFrom d={d} t={t} />}
        {wrong.length === 0 && !isJoined(plan) && <p className="text-ink-2">{stockSize && picked && (picked.length !== t.length || picked.width !== t.depth) ? `Cut to ${mm(t.length)} × ${mm(t.depth)}mm from this board.` : hint(t, isStock(t.id), d.shape, guide, product.kind)}</p>}
        {wrong.map((i) => (
          <Problem key={i.title} issue={i} />
        ))}
        {ways.length > 0 && plan?.ok && (
          <fieldset className="space-y-2">
            <legend className="mb-2">
              Our longest {thickness}mm {product.name.replace(/ (Laminate )?Worktop$/, "")} board{t.depth < 700 ? "" : " this wide"} is {longest / 1000}M, so this needs two.
            </legend>
            {ways.map(({ pieces }, i) => {
              const [p, q2] = pieces;
              const on = [p.length, q2.length].includes(plan.pieces[0].length);
              const cutting = guide ? 0 : cutPrice(pieces);
              return (
                <RadioCard
                  key={i}
                  name={`join-${t.id}`}
                  on={on}
                  onChange={() => set((x) => withJoin(x, t.id, { at: p.length }))}
                  title={`Join ${p.board.length === q2.board.length ? `two ${p.board.length / 1000}M boards` : `a ${p.board.length / 1000}M and a ${q2.board.length / 1000}M board`}`}
                  side={pounds(p.board.price + q2.board.price + cutting + (guide ? 0 : joinPrice(d, t.id)))}
                />
              );
            })}
            <RadioCard name={`join-${t.id}`} on={false} onChange={() => size(t.id, { length: longest + allowance(d, t.id) })} title={`Shorten it to ${mm(longest)}mm`} detail="One board, with no joint" side={pounds(shorter)} />
            <div className="rounded-lg bg-soft p-3 text-[13px]">
              <PairList boards={plan.pieces} />
              {!guide && cutPrice(plan.pieces) > 0 && <Row name="Cutting" price={pounds(cutPrice(plan.pieces))} />}
              <Row name={guide ? "Joint, made by your fitter" : `${JOINT_NAME[joinType(d, t.id)]}, both sides`} price={guide ? "" : pounds(joinPrice(d, t.id))} />
            </div>
            {plan.pieces[0].length !== plan.pieces[1].length && <LinkButton onClick={() => set((x) => withJoin(x, t.id, { at: plan.pieces[1].length }))}>Swap the boards round</LinkButton>}
          </fieldset>
        )}
      </section>
    );
  };

  return (
    <>
      <Heading title={stockSize ? `Select your preferred size for ${worktopName(productFor(active).name)}` : "Enter your measurements"} text={small || stockSize ? undefined : `${single ? "Type the finished size" : "Measure along the wall"} in millimetres. We work out ${whole ? "how many boards you need" : "the cuts"}.`} />
      {(small || stockSize) && !single && (
        <Choice label="Which worktop?" value={active} onChange={pickTop} options={tops.map((t) => ({ value: t.id, label: topName(d, t.id) }))} />
      )}
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-fill p-1">
        {[true, false].map((v) => (
          <button key={String(v)} type="button" aria-pressed={stockSize === v} onClick={() => setStockSize(v)} className={`h-10 rounded-md px-1 text-[13px] font-semibold min-[400px]:text-sm ${stockSize === v ? "bg-white shadow-sm" : "text-ink-2"}`}>
            {v ? "Pick a stock size" : "Enter my measurements"}
          </button>
        ))}
      </div>
      {!stockSize && !(small && isMixed(d)) && <ThicknessChips id="A" />}
      {!stockSize && isMixed(d) && <ThicknessChips id={small ? active : apart(d)!} />}
      {(small || stockSize ? tops.filter((t) => t.id === active) : tops).map(card)}
      {saving && (
        <div className="rounded-lg bg-leaf-soft p-3.5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-base font-semibold">Save {pounds(saving.saves)}</p>
            <LinkButton onClick={() => set({ ...saving.design, sized: true })}>{saving.from ? "Use that board" : "Use this size"}</LinkButton>
          </div>
          <p>
            {saving.from
              ? saving.shared
                ? `Cut ${topName(d, saving.top)} from the same ${sizeName(saving.from.length, saving.from.width, saving.from.thickness)} board as ${saving.shared}. It stays the same size.`
                : `Cut ${saving.top === "I" ? "the island" : single ? "it" : topName(d, saving.top)} from a ${sizeName(saving.from.length, saving.from.width, saving.from.thickness)} board instead. It stays the same size.`
              : `Make ${saving.top === "I" ? "the island" : single ? "it" : topName(d, saving.top)} ${mm(saving.length)} × ${mm(saving.depth)}mm to match a cheaper board.`}
          </p>
        </div>
      )}
      {!found.length && !joins.length && sharing.map((t) => {
        const p = q.plans[t.id]!;
        if (!p.ok) return null;
        const b = p.pieces[0].board;
        return (
          <Note key={t.id} icon="check">
            <p>
              {listNames(p.share!.tops.map((x) => topName(d, x.id)))} come from one {sizeName(b.length, b.width, b.thickness)} board. That saves {pounds(p.share!.saves)}.
            </p>
            <BoardMap d={d} t={t} even className="mt-2.5" />
          </Note>
        );
      })}
      {!whole && !found.length && !joins.length && matching.length > 0 && (!small || matching.some((t) => t.id === active)) && (
        <Note icon="check">
          {small || single
            ? "This matches a stock board, so there is no cutting charge."
            : `${listNames(matching.map((t) => (t.id === "I" ? "your island" : topName(d, t.id))))} ${matching.length > 1 ? "match our stock boards" : "matches a stock board"}, so there is no cutting charge for ${matching.length > 1 ? "them" : "it"}.`}
        </Note>
      )}
    </>
  );
}

const Row = ({ name, price }: { name: string; price: string }) => (
  <p className="mt-1.5 flex justify-between gap-3 text-ink-2">
    <span>{name}</span>
    <span>{price}</span>
  </p>
);
const listNames = (n: string[]) => {
  const s = n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : n[0];
  return s[0].toUpperCase() + s.slice(1);
};
