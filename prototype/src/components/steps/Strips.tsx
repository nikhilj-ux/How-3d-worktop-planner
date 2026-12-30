"use client";
// Upstands and splashbacks: a choice for each wall, showing only what the shop has in stock, and how the lengths are cut.
import { useId } from "react";
import { Heading, Icon, LinkButton, RadioCard, Tip } from "@/components/ui";
import { mm, pounds, sizeName } from "@/lib/catalogue";
import { topName, type Cover, type Design, type TopId } from "@/lib/design";
import { COVER_NAME, heightsOf, stripGroups, stripsOf, wallsOf, type StripGroup, type Wall } from "@/lib/strips";
import { useStore } from "@/store";

const listed = (n: string[]) => (n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : n[0]);
const short = (d: Design, id: TopId) => (d.shape === "single" ? "Your worktop" : topName(d, id));

/** Why it takes this many, in a sentence or two. */
function why(d: Design, g: StripGroup): string {
  const { lengths } = g.plan;
  const longest = Math.max(...stripsOf(g.product, g.cover).filter((s) => s.height === g.height).map((s) => s.length));
  const out: string[] = [];
  for (const l of lengths) {
    const on = [...new Set(l.parts.map((p) => p.wall))];
    if (on.length > 1) out.push(`One ${l.strip.length / 1000}M length does ${listed(on.map((id) => short(d, id)))}.`);
  }
  for (const w of g.walls) {
    const n = lengths.flatMap((l) => l.parts).filter((p) => p.wall === w.id).length;
    if (n > 1) out.push(`${short(d, w.id)} needs ${mm(w.length)}mm and our longest is ${longest / 1000}M, so it has ${n === 2 ? "one join" : `${n - 1} joins`}.`);
  }
  if (!out.length && lengths.length > 1) out.push("Each wall needs a length of its own.");
  return out.join(" ");
}

/** Each length to buy, drawn to scale, with what it makes and what is left. */
export function StripCuts({ d }: { d: Design }) {
  const groups = stripGroups(d);
  return groups.map((g) => {
    const longest = Math.max(...g.plan.lengths.map((l) => l.strip.length));
    const note = why(d, g);
    return (
      <section key={g.product + g.cover + g.height} className="space-y-2.5">
        <p>
          <span className="font-semibold">
            {g.plan.lengths.length} {g.plan.lengths.length === 1 ? COVER_NAME[g.cover].toLowerCase() : `${g.cover}s`}
          </span>
          , {g.height}mm high and {g.thickness}mm thick{new Set(groups.map((x) => x.product)).size > 1 && `, ${g.worktop}`}
        </p>
        <ul className="space-y-2">
          {g.plan.lengths.map((l, i) => (
            <li key={i}>
              <div className="flex justify-between gap-3 text-[13px]">
                <span>{sizeName(l.strip.length, l.strip.height, l.strip.thickness)}</span>
                <span>{pounds(l.strip.price)}</span>
              </div>
              <div className="mt-1 flex h-9 overflow-hidden rounded border border-ink-3" style={{ width: `${(100 * l.strip.length) / longest}%` }}>
                {l.parts.map((p, k) => (
                  <span key={k} title={`${short(d, p.wall)}, ${mm(p.length)}mm`} className="flex min-w-0 flex-col justify-center overflow-hidden border-r border-ink-3 bg-leaf-soft px-1.5 text-[11px] leading-tight whitespace-nowrap last:border-r-0" style={{ flex: `${p.length} 1 0` }}>
                    <span className="truncate font-semibold">{short(d, p.wall)}</span>
                    <span className="truncate">{mm(p.length)}mm</span>
                  </span>
                ))}
                {l.rest > 0 && (
                  <span title={`${mm(l.rest)}mm left over`} className="flex min-w-0 flex-col justify-center overflow-hidden bg-[repeating-linear-gradient(135deg,#fff_0_5px,#e9ecef_5px_7px)] text-center text-[11px] leading-tight whitespace-nowrap text-ink-2" style={{ flex: `${l.rest} 1 0` }}>
                    {l.rest / longest > 0.16 && <span className="truncate px-1">{mm(l.rest)}mm left</span>}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
        {note && <p className="text-[13px] text-ink-2">{note}</p>}
      </section>
    );
  });
}

function WallChoice({ w, walls }: { w: Wall; walls: Wall[] }) {
  const set = useStore((s) => s.set);
  const name = useId();
  const put = (cover: Cover | null, height = 0) =>
    set((x) => {
      const next = { ...x.walls };
      if (cover) next[w.id] = { cover, height };
      else delete next[w.id];
      return { ...x, walls: next };
    });
  const heights = w.cover ? heightsOf(w.product, w.cover) : [];
  const pick = (on: boolean) => `grid min-h-14 cursor-pointer place-items-center content-center rounded-lg px-1.5 py-2 text-center leading-tight has-focus-visible:outline-2 has-focus-visible:outline-leaf ${on ? "border-2 border-leaf bg-leaf-soft font-semibold" : "border border-line-2 bg-white hover:border-ink-3"}`;
  // Walls that could have just the same as this one.
  const others = walls.filter((o) => o.id !== w.id && o.product === w.product);
  const same = others.every((o) => o.cover === w.cover && o.height === w.height);
  return (
    <fieldset>
      <legend className="mb-2 flex w-full items-baseline justify-between gap-3">
        <span className="text-sm font-semibold text-ink-2">{w.name}</span>
        <span className="text-xs text-ink-2">{mm(w.length)}mm</span>
      </legend>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${w.covers.length + 1}, minmax(0, 1fr))` }}>
        <label className={pick(!w.cover)}>
          <input type="radio" name={name} className="sr-only" checked={!w.cover} onChange={() => put(null)} />
          Nothing
        </label>
        {w.covers.map((c) => {
          const all = heightsOf(w.product, c);
          return (
            <label key={c} className={pick(w.cover === c)}>
              <input type="radio" name={name} className="sr-only" checked={w.cover === c} onChange={() => put(c, all[0])} />
              {COVER_NAME[c]}
              <span className="text-xs font-normal text-ink-2">{[...all].sort((a, b) => a - b).join(" or ")}mm high</span>
            </label>
          );
        })}
      </div>
      {heights.length > 1 && (
        <div className="mt-2 flex items-center gap-2">
          <span className="text-[13px]">Height:</span>
          {[...heights].sort((a, b) => a - b).map((h) => (
            <button key={h} type="button" aria-pressed={w.height === h} onClick={() => put(w.cover, h)} className={`min-h-11 rounded-lg px-3 text-sm ${w.height === h ? "border-2 border-leaf bg-leaf-soft font-semibold" : "border border-ink bg-white hover:bg-soft"}`}>
              {h}mm
            </button>
          ))}
        </div>
      )}
      {w === walls[0] && others.length > 0 && w.cover && !same && (
        <LinkButton onClick={() => set((x) => ({ ...x, walls: { ...x.walls, ...Object.fromEntries(others.map((o) => [o.id, x.walls[w.id]!])) } }))}>
          Use the same on every wall
        </LinkButton>
      )}
    </fieldset>
  );
}

export function StripsPanel() {
  const d = useStore((s) => s.design);
  const set = useStore((s) => s.set);
  const close = useStore((s) => s.close);
  const name = useId();
  // A worktop with nothing in stock to match has nothing to choose.
  const walls = wallsOf(d).filter((w) => w.covers.length);
  const groups = stripGroups(d);
  const price = groups.reduce((a, g) => a + g.price, 0);
  // Worked out both ways, because the cheapest lengths can differ once we do the cutting.
  const cost = (trim: boolean) => stripGroups({ ...d, trim }).reduce((a, g) => a + g.price + (trim ? g.cutting : 0), 0);
  const cuts = stripGroups({ ...d, trim: true }).reduce((a, g) => a + g.plan.cuts, 0);
  const behindHob = walls.some((w) => w.cover === "splashback" && d.features[w.id].hob);
  const has = (c: Cover) => walls.some((w) => w.covers.includes(c));
  const text = [has("upstand") && "An upstand is a low strip that covers the gap at the wall.", has("splashback") && (has("upstand") ? "A splashback is taller, and protects the wall." : "A splashback protects the wall behind your worktop."), "Only the ones in stock to match your worktop are shown."].filter(Boolean).join(" ");
  return (
    <>
      <div>
        <LinkButton onClick={() => close(false)} className="mb-2">
          <Icon name="back" size={18} /> Custom Tools
        </LinkButton>
        <Heading title={has("upstand") && has("splashback") ? "Upstands and splashbacks" : has("upstand") ? "Upstands" : "Splashbacks"} text={text} />
      </div>
      <div className="flex flex-col gap-4">
        {walls.map((w) => (
          <WallChoice key={w.id} w={w} walls={walls} />
        ))}
      </div>
      {behindHob && <Tip>There is a hob on this wall. Please call us on 01727 260688 before you order, to check this splashback can go behind it.</Tip>}
      {groups.length > 0 && (
        <>
          <section>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <h2 className="text-base font-semibold">What you need</h2>
              <span className="text-xs text-ink-2">{pounds(price)}</span>
            </div>
            <div className="space-y-4">
              <StripCuts d={d} />
            </div>
          </section>
          {cuts > 0 && (
            <section>
              <h2 className="mb-2 text-base font-semibold">How should they come?</h2>
              <div className="space-y-2">
                <RadioCard name={name} on={!d.trim} onChange={() => set((x) => ({ ...x, trim: false }))} title="Full lengths" detail="For your fitter to trim on the day" side={pounds(cost(false))} />
                <RadioCard name={name} on={d.trim} onChange={() => set((x) => ({ ...x, trim: true }))} title="Cut to size" detail={`${cuts} ${cuts === 1 ? "cut" : "cuts"}, ready to fit`} side={pounds(cost(true))} />
              </div>
            </section>
          )}
        </>
      )}
    </>
  );
}
