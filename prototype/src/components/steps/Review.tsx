"use client";
import { Button, Heading, Icon, LinkButton } from "@/components/ui";
import { pounds, productOf, worktopName } from "@/lib/catalogue";
import { noFeatures, withFeature } from "@/lib/design";
import { quote, wholeBoards } from "@/lib/pricing";
import { useStore } from "@/store";

export function ReviewStep({ onSave, onQuote }: { onSave: () => void; onQuote: () => void }) {
  const d = useStore((s) => s.design);
  const set = useStore((s) => s.set);
  const go = useStore((s) => s.go);
  const q = quote(d);
  const off = wholeBoards(d) ? undefined : q.offcuts[0];
  const kept = !!off && !!d.features[off.top].cut?.keep;
  return (
    <>
      <Heading title="Your Custom Worktop Summary" text={worktopName(productOf(d.product).name)} />
      <div className="divide-y divide-line border-y border-line">
        {q.groups.map((g) => (
          <section key={g.id} className="py-3.5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-semibold">
                {g.title}
                {g.size && <span className="block text-sm font-normal text-ink-2">Main cut: {g.size}</span>}
              </h2>
              {g.price !== null && <span className="font-semibold">{pounds(g.price)}</span>}
            </div>
            <ul className="mt-2 space-y-2">
              {g.lines.map((l, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span>
                    <span className="block font-semibold">{l.label}</span>
                    <span className="block text-[13px] leading-snug whitespace-pre-line text-ink-2">{l.detail}</span>
                  </span>
                  <span>{wholeBoards(d) && !l.price ? "Guide" : pounds(l.price)}</span>
                </li>
              ))}
              {!g.lines.length && <li className="text-ink-2">{wholeBoards(d) ? "Whole boards, for your fitter to cut" : "Stock size, no cutting needed"}</li>}
            </ul>
          </section>
        ))}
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
