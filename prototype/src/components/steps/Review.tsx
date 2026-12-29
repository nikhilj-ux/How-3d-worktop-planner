"use client";
import { Button, Heading, Icon, LinkButton } from "@/components/ui";
import { FEES, mm, pounds } from "@/lib/catalogue";
import { quote } from "@/lib/pricing";
import { useStore } from "@/store";

export function ReviewStep({ onSave, onQuote }: { onSave: () => void; onQuote: () => void }) {
  const d = useStore((s) => s.design);
  const set = useStore((s) => s.set);
  const go = useStore((s) => s.go);
  const q = quote(d);
  const off = q.offcuts[0];
  return (
    <>
      <Heading title="Review your worktops" text={`Prime Oak, ${d.thickness} mm thick`} />
      <div className="divide-y divide-line border-y border-line">
        {q.groups.map((g) => (
          <section key={g.id} className="py-3.5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-base font-semibold">
                {g.title}
                {g.size && <span className="ml-2 text-sm font-normal text-ink-2">{g.size}</span>}
              </h2>
              {g.price !== null && <span className="font-semibold">{pounds(g.price)}</span>}
            </div>
            <ul className="mt-1 space-y-0.5 text-ink-2">
              {g.lines.map((l, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span>{l.label}</span>
                  <span>{pounds(l.price)}</span>
                </li>
              ))}
              {!g.lines.length && <li>Stock size, no cutting needed</li>}
            </ul>
          </section>
        ))}
      </div>
      <LinkButton onClick={() => go("features")}>Change your features</LinkButton>
      {off && (
        <div className="flex items-center justify-between gap-3 rounded-lg bg-leaf-soft p-3.5">
          <div>
            <p className="font-semibold">
              You get a {mm(off.length)} × {mm(off.width)} mm offcut
            </p>
            <p>Cut it into chopping boards from {pounds(FEES.offcutPiece)}</p>
          </div>
          <button type="button" aria-pressed={d.offcutPieces} className="min-h-11 px-2 font-semibold text-leaf hover:underline" onClick={() => set((x) => ({ ...x, offcutPieces: !x.offcutPieces }))}>
            {d.offcutPieces ? "Remove" : "Add"}
          </button>
        </div>
      )}
      <p className="flex gap-3">
        <Icon name="check" className="text-leaf" />
        We send you a drawing to approve before we cut anything.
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
