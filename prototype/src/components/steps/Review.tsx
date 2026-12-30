"use client";
import { Button, Heading, Icon, LinkButton } from "@/components/ui";
import { pounds } from "@/lib/catalogue";
import { isMixed, noFeatures, offcutDesign, offcutsOf, pieceKey, topName, withFeature, type TopId } from "@/lib/design";
import { numbers } from "@/lib/drawing";
import { layout } from "@/lib/layout";
import { allWhole, quote } from "@/lib/pricing";
import { pointAt, useStore } from "@/store";
import { PairList } from "./CutFrom";

export function ReviewStep({ onSave, onQuote }: { onSave: () => void; onQuote: () => void }) {
  const d = useStore((s) => s.design);
  const set = useStore((s) => s.set);
  const go = useStore((s) => s.go);
  const pointed = useStore((s) => s.pointed);
  const q = quote(d);
  const { tops } = layout(d);
  // Those kept in a custom size are pieces of their own, in the list above.
  const off = q.offcuts.find((o) => !offcutsOf(d, o.top).length);
  const mixed = isMixed(d);
  const names = [...new Set(q.groups.flatMap((g) => g.worktop ?? []))];
  const someWhole = q.groups.some((g) => g.whole);
  const kept = !!off && !!d.features[off.top].cut?.keep;
  return (
    <>
      <Heading title="Your Custom Worktop Summary" text={names.join(" and ")} />
      <div className="divide-y divide-line border-y border-line">
        {q.groups.map((g) => {
          const own = g.offcut === undefined ? d : offcutDesign(d, g.id as TopId, g.offcut)!;
          const t = g.offcut === undefined ? tops.find((x) => x.id === g.id) : layout(own).tops[0];
          const num = t ? numbers(own, t) : {};
          const piece = pieceKey(g.id as TopId, g.offcut);
          return (
          <section key={piece} className="py-3.5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-semibold">
                {g.title}
                {mixed && g.worktop && g.offcut === undefined && <span className="block text-sm font-normal">{g.worktop}</span>}
                {g.from && <span className="block text-sm font-normal text-ink-2">{g.from}</span>}
                {g.size && !g.pair && <span className="block text-sm font-normal text-ink-2">
                    {g.offcut === undefined ? "Main cut" : "Additional cut"}: {g.size}
                  </span>}
              </h2>
              {g.price !== null && <span className="font-semibold">{pounds(g.price)}</span>}
            </div>
            {g.pair && (
              <div className="mt-2 text-sm">
                <PairList boards={g.pair} />
              </div>
            )}
            <ul className="mt-1.5">
              {g.lines.map((l, i) => {
                const n = l.id && num[l.id];
                const on = !!n && pointed === `${piece}:${l.id}`;
                const row = (
                  <>
                    {/* The same number is on the cutting drawing. */}
                    {t && <span className={`mt-px grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white ${n ? (on ? "bg-leaf" : "bg-brand") : ""}`}>{n}</span>}
                    <span className="flex-1">
                      <span className="block font-semibold">{l.label}</span>
                      <span className="block text-[13px] leading-snug whitespace-pre-line text-ink-2">{l.detail}</span>
                    </span>
                    <span>{g.whole && !l.price ? "Guide" : pounds(l.price)}</span>
                  </>
                );
                const look = "-mx-2 flex gap-3 rounded-lg px-2 py-1.5 text-left";
                return (
                  <li key={i} id={l.id && `line-${piece}-${l.id}`} className="scroll-my-4">
                    {n ? (
                      <button type="button" aria-pressed={on} title="Show on the drawing" onClick={() => pointAt(piece, l.id!, "drawing")} className={`${look} w-[calc(100%+16px)] ${on ? "bg-leaf-soft" : "hover:bg-soft"}`}>
                        {row}
                      </button>
                    ) : (
                      <div className={look}>{row}</div>
                    )}
                  </li>
                );
              })}
              {!g.lines.length && g.offcut === undefined && <li className="text-ink-2">{g.whole ? "Whole boards, for your fitter to cut" : "Stock size, no cutting needed"}</li>}
            </ul>
          </section>
          );
        })}
      </div>
      <LinkButton onClick={() => go("features")}>Change your features</LinkButton>
      {off && (
        <div className="flex items-center justify-between gap-3 rounded-lg bg-leaf-soft p-3.5">
          <div>
            <p className="font-semibold">
              Offcut Available{tops.length > 1 ? `, ${topName(d, off.top)}` : ""}: {off.length} × {off.width}mm
            </p>
            <p>Do you want to receive the offcut?</p>
          </div>
          <button type="button" aria-pressed={kept} className="min-h-11 px-2 font-semibold text-leaf hover:underline" onClick={() => set((x) => withFeature(x, off.top, "cut", kept ? noFeatures().cut : { keep: true, custom: null, note: x.features[off.top].cut?.note ?? "" }))}>
            {kept ? "No, thanks" : "Keep offcut"}
          </button>
        </div>
      )}
      <p className="flex gap-3">
        <Icon name="check" className="text-leaf" />
        {allWhole(d) ? "We deliver whole boards. Your fitter cuts and joins them." : `We send you a drawing to approve before we cut anything.${someWhole ? " Laminate comes as whole boards, for your fitter to cut." : ""}`}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Button kind="secondary" onClick={onSave}>
          Save and share
        </Button>
        <Button kind="secondary" onClick={onQuote}>
          Get a quote
        </Button>
      </div>
    </>
  );
}
