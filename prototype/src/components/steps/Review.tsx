"use client";
import { Button, Heading, Icon, LinkButton } from "@/components/ui";
import { pounds, productOf, worktopName } from "@/lib/catalogue";
import { noFeatures, withFeature } from "@/lib/design";
import { numbers } from "@/lib/drawing";
import { layout } from "@/lib/layout";
import { quote, wholeBoards } from "@/lib/pricing";
import { pointAt, useStore } from "@/store";

export function ReviewStep({ onSave, onQuote }: { onSave: () => void; onQuote: () => void }) {
  const d = useStore((s) => s.design);
  const set = useStore((s) => s.set);
  const go = useStore((s) => s.go);
  const pointed = useStore((s) => s.pointed);
  const q = quote(d);
  const { tops } = layout(d);
  const off = wholeBoards(d) ? undefined : q.offcuts[0];
  const kept = !!off && !!d.features[off.top].cut?.keep;
  return (
    <>
      <Heading title="Your Custom Worktop Summary" text={worktopName(productOf(d.product).name)} />
      <div className="divide-y divide-line border-y border-line">
        {q.groups.map((g) => {
          const t = tops.find((x) => x.id === g.id);
          const num = t ? numbers(d, t) : {};
          return (
          <section key={g.id} className="py-3.5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-semibold">
                {g.title}
                {g.size && <span className="block text-sm font-normal text-ink-2">Main cut: {g.size}</span>}
              </h2>
              {g.price !== null && <span className="font-semibold">{pounds(g.price)}</span>}
            </div>
            <ul className="mt-1.5">
              {g.lines.map((l, i) => {
                const n = l.id && num[l.id];
                const on = !!n && pointed === `${g.id}:${l.id}`;
                const row = (
                  <>
                    {/* The same number is on the cutting drawing. */}
                    {t && <span className={`mt-px grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white ${n ? (on ? "bg-leaf" : "bg-brand") : ""}`}>{n}</span>}
                    <span className="flex-1">
                      <span className="block font-semibold">{l.label}</span>
                      <span className="block text-[13px] leading-snug whitespace-pre-line text-ink-2">{l.detail}</span>
                    </span>
                    <span>{wholeBoards(d) && !l.price ? "Guide" : pounds(l.price)}</span>
                  </>
                );
                const look = "-mx-2 flex gap-3 rounded-lg px-2 py-1.5 text-left";
                return (
                  <li key={i} id={l.id && `line-${g.id}-${l.id}`} className="scroll-my-4">
                    {n ? (
                      <button type="button" aria-pressed={on} title="Show on the drawing" onClick={() => pointAt(t!.id, l.id!, "drawing")} className={`${look} w-[calc(100%+16px)] ${on ? "bg-leaf-soft" : "hover:bg-soft"}`}>
                        {row}
                      </button>
                    ) : (
                      <div className={look}>{row}</div>
                    )}
                  </li>
                );
              })}
              {!g.lines.length && <li className="text-ink-2">{wholeBoards(d) ? "Whole boards, for your fitter to cut" : "Stock size, no cutting needed"}</li>}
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
              Offcut Available: {off.length} × {off.width}mm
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
        {wholeBoards(d) ? "We deliver whole boards. Your fitter cuts and joins them." : "We send you a drawing to approve before we cut anything."}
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
