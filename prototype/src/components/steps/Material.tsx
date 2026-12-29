"use client";
import { useId, useState } from "react";
import { Choice, Heading, Note, RadioCard } from "@/components/ui";
import { CHECKED_ON, fromPrice, KIND_NAME, pounds, productOf, PRODUCTS, worktopName, type Kind } from "@/lib/catalogue";
import { apart, isMixed, stuffOf, withOther, withProduct, type TopId } from "@/lib/design";
import { nameTogether } from "@/lib/layout";
import { useStore } from "@/store";

const KINDS: Kind[] = ["wood", "compact", "laminate", "surface"];

/** Everything the same, or the island (or the second wall of a galley) in something else. */
function Mix({ second }: { second: TopId }) {
  const d = useStore((s) => s.design);
  const set = useStore((s) => s.set);
  const top = useStore((s) => s.top);
  const pickTop = useStore((s) => s.pickTop);
  const name = useId();
  const mixed = isMixed(d);
  const same = (on: boolean) => {
    set((x) => withOther(x, on));
    // Start on the one that has just come free.
    pickTop(on ? second : "A");
  };
  return (
    <div className="space-y-2.5">
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">Same worktop everywhere, or a choice for each</legend>
        <RadioCard name={name} on={!mixed} onChange={() => same(false)} title="Same for every worktop" />
        <RadioCard name={name} on={mixed} onChange={() => same(true)} title="Choose for each worktop" />
      </fieldset>
      {mixed && (
        <>
          <div role="group" aria-label="Which worktop are you choosing?" className="space-y-2">
            {(["A", second] as TopId[]).map((id) => {
              const { product, thickness } = stuffOf(d, id);
              const on = (top === second) === (id === second);
              return (
                <button key={id} type="button" aria-pressed={on} onClick={() => pickTop(id)} className={`flex w-full items-center gap-3 rounded-lg p-2 pr-3.5 text-left ${on ? "border-2 border-leaf bg-leaf-soft" : "border border-line-2 bg-white hover:border-ink-3"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/swatches/${product}.webp`} alt="" className="size-12 shrink-0 rounded-md object-cover" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{nameTogether(d, id)}</span>
                    <span className="block text-[13px] leading-snug text-ink-2">
                      {worktopName(productOf(product).name)}, {thickness}mm
                    </span>
                  </span>
                  <span className="text-[13px] font-semibold text-leaf">{on ? "Choosing" : "Change"}</span>
                </button>
              );
            })}
          </div>
          {d.shape !== "straight" && d.shape !== "galley" && <p className="text-[13px] text-ink-2">Worktops that join stay the same, so they sit level.</p>}
        </>
      )}
    </div>
  );
}

export function MaterialStep() {
  const d = useStore((s) => s.design);
  const top = useStore((s) => s.top);
  const second = apart(d);
  const chosen = stuffOf(d, top).product;
  const set = useStore((s) => s.set);
  const [find, setFind] = useState("");
  const name = useId();
  const kind = productOf(chosen).kind;
  const ofKind = PRODUCTS.filter((p) => p.kind === kind);
  const words = find.trim().toLowerCase();
  const shown = ofKind.filter((p) => p.name.toLowerCase().includes(words));
  const pick = (id: string) => set((x) => withProduct(x, id, top));
  return (
    <>
      <Heading title="Which worktop material do you prefer?" text={`Your ${d.shape === "single" ? "worktop" : "kitchen"} updates as you pick. Zoom in to check the surface and the edges.`} />
      {second && <Mix second={second} />}
      <Choice
        label="Material type"
        pairs
        value={kind}
        onChange={(k) => {
          setFind("");
          pick(PRODUCTS.find((p) => p.kind === k)!.id);
        }}
        options={KINDS.map((value) => ({ value, label: KIND_NAME[value] }))}
      />
      {ofKind.length > 6 && (
        <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search Worktops..." aria-label="Search Worktops" className="h-12 w-full shrink-0 rounded-lg border border-line-2 bg-white px-3 text-base outline-leaf" />
      )}
      <fieldset>
        <legend className="sr-only">Select your worktop</legend>
        <div className="grid grid-cols-3 gap-x-3 gap-y-4">
          {shown.map((p) => {
            const on = p.id === chosen;
            const sale = p.boards.some((b) => b.inStock && b.was);
            return (
              <label key={p.id} className="group relative cursor-pointer rounded-md has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-leaf">
                <input type="radio" name={name} checked={on} onChange={() => pick(p.id)} className="sr-only" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/swatches/${p.id}.webp`} alt="" loading="lazy" className={`aspect-[4/3] w-full rounded-md object-cover ${on ? "outline-[3px] -outline-offset-[3px] outline-leaf" : "group-hover:opacity-90"}`} />
                {sale && <span className="absolute top-1.5 left-1.5 rounded bg-bad px-1.5 py-0.5 text-[11px] leading-tight font-semibold text-white">Sale</span>}
                <span className={`mt-1.5 block leading-snug ${on ? "font-semibold" : ""}`}>{p.name}</span>
                <span className="block text-xs text-ink-2">from {pounds(fromPrice(p))}</span>
              </label>
            );
          })}
        </div>
        {!shown.length && <p className="text-ink-2">No worktops match “{find.trim()}”.</p>}
      </fieldset>
      {kind === "laminate" && <Note>Laminate comes as whole boards, for your fitter to cut. You can still place a sink and hob as a guide.</Note>}
      <Note>Prices and stock are a copy taken on {CHECKED_ON}.</Note>
    </>
  );
}
