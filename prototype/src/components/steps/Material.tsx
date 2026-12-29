"use client";
import { useId, useState } from "react";
import { Choice, Heading, Note } from "@/components/ui";
import { CHECKED_ON, fromPrice, KIND_NAME, pounds, productOf, PRODUCTS, type Kind } from "@/lib/catalogue";
import { withProduct } from "@/lib/design";
import { useStore } from "@/store";

const KINDS: Kind[] = ["wood", "compact", "laminate", "surface"];

export function MaterialStep() {
  const chosen = useStore((s) => s.design.product);
  const set = useStore((s) => s.set);
  const [find, setFind] = useState("");
  const name = useId();
  const kind = productOf(chosen).kind;
  const ofKind = PRODUCTS.filter((p) => p.kind === kind);
  const words = find.trim().toLowerCase();
  const shown = ofKind.filter((p) => p.name.toLowerCase().includes(words));
  const pick = (id: string) => set((d) => withProduct(d, id));
  return (
    <>
      <Heading title="Which worktop material do you prefer?" text="Your kitchen updates as you pick. Zoom in to check the surface and the edges." />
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
