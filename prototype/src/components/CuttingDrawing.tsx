"use client";
// The cutting drawing on the Review step: one flat, to-scale drawing for each worktop, with every size on it.
// What to measure and where labels go is worked out in lib/drawing.ts. This only draws it.
import { useEffect, useMemo, useRef, useState } from "react";
import { mm, productOf, sizeName, worktopName } from "@/lib/catalogue";
import { offcutDesign, offcutsOf, pieceKey, plain, stuffOf, topName, type Design } from "@/lib/design";
import { drawings, FONT, sheet, type Drawing, type P, type Rect } from "@/lib/drawing";
import { layout, type Top } from "@/lib/layout";
import { allWhole, offcutName, ownerOf, planOf, sharedWith, wholeBoards } from "@/lib/pricing";
import { stripGroups } from "@/lib/strips";
import { pointAt, useStore } from "@/store";
import { BoardMap } from "./steps/CutFrom";
import { StripCuts } from "./steps/Strips";
import { Icon } from "./ui";

const INK = "#212529";
const SOFT = "#6c757d";
const LEAF = "#1f8964";
const RED = "#c23737";
/** Below this the letters would be crowded, so a phone scrolls sideways instead. */
const LEAST = 620;
const STEPS = [1, 1.5, 2, 3];

const path = (pts: P[], open?: boolean) => `M${pts.map((p) => p.map((n) => +n.toFixed(2)).join(",")).join("L")}${open ? "" : "Z"}`;

function Sheet({ g, width, label, wood }: { g: Drawing; width: number; label: string; wood: boolean }) {
  const s = useMemo(() => sheet(g, width), [g, width]);
  const pointed = useStore((x) => x.pointed);
  const ref = useRef<SVGSVGElement>(null);
  // Zoomed in, or on a phone, slide across to whatever was picked in the list.
  useEffect(() => {
    const [piece, id] = pointed?.split(":") ?? [];
    const dot = piece === g.key && s.dots.findLast((p) => p.id === id);
    const pane = ref.current?.parentElement;
    if (dot && pane && (dot.x < pane.scrollLeft + 20 || dot.x > pane.scrollLeft + pane.clientWidth - 60)) pane.scrollTo({ left: dot.x - pane.clientWidth / 2 });
  }, [pointed, g.key, s]);
  const { k, x, y } = s;
  const { length: L, depth: D } = g;
  const on = (id: string | null) => !!id && pointed === `${g.key}:${id}`;
  const to = (pts: P[]): P[] => pts.map(([a, b]) => [x + a * k, y + b * k]);
  const flip = (pts: P[]): P[] => pts.map(([a, b]) => [a, D - b]);
  const box = (b: Rect): P[] => [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]];
  const sides = { back: [0, -4, L, -4], face: [0, 4, L, 4], left: [-4, 0, -4, D], right: [4, 0, 4, D] } as const;
  // What is pointed at is drawn last, so it is never underneath.
  const last = <T extends { id: string | null }>(all: T[]) => [...all].sort((a, b) => Number(on(a.id)) - Number(on(b.id)));
  return (
    <>
      <svg ref={ref} width={s.w} height={s.h} viewBox={`0 0 ${s.w} ${s.h}`} role="img" aria-label={label} fontSize={FONT} className="block">
        {g.ghost && <path d={path(to(box({ x: 0, y: 0, w: L, h: D })))} fill="none" stroke="#adb5bd" strokeDasharray="2 4" />}
        <path d={g.pieces.map((p) => [p.outer, ...p.holes].map((l) => path(to(flip(l.pts)))).join("")).join("")} fill={wood ? "#f7ecdd" : "#eef1f0"} fillRule="evenodd" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        {last(g.lines).map((l, i) => (
          <path key={i} d={path(to(l.pts), !l.closed)} fill={l.closed ? "#fff" : "none"} stroke={on(l.id) ? LEAF : INK} strokeWidth={l.closed ? 1.5 : 1} />
        ))}
        {g.under.map((u, i) => (
          <path key={i} d={u.shapes.map((p) => path(to(p))).join("")} fill={on(u.id) ? "#1f896422" : "none"} stroke={on(u.id) ? LEAF : SOFT} strokeWidth="1" strokeDasharray="4 2.5" />
        ))}
        {g.marks.filter((m) => m.later && m.box.w > 2).map((m, i) => (
          <path key={i} d={path(to(box(m.box)))} fill="#c2373712" stroke={RED} strokeDasharray="5 4" />
        ))}
        {g.edges.map(({ id, side }) => {
          const [a, b, c, d] = sides[side];
          const flat = side === "back" || side === "face";
          const [x1, y1, x2, y2] = flat ? [x, y + (side === "face" ? D * k : 0) + b, x + c * k, y + (side === "face" ? D * k : 0) + d] : [x + (side === "right" ? L * k : 0) + a, y, x + (side === "right" ? L * k : 0) + c, y + d * k];
          return <line key={id + side} x1={x1} y1={y1} x2={x2} y2={y2} stroke={LEAF} strokeWidth={on(id) ? 5 : 3} />;
        })}
        {last(s.rules).map((r, i) => {
          const c = on(r.id) ? LEAF : SOFT;
          return (
            <g key={i} stroke={c} strokeWidth={on(r.id) ? 1.75 : 1}>
              {r.from.map(([a, b], j) => (
                <line key={j} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} opacity={on(r.id) ? 0.7 : 0.3} strokeWidth="1" />
              ))}
              <line x1={r.a[0]} y1={r.a[1]} x2={r.b[0]} y2={r.b[1]} />
              {r.ticks.map(([a, b], j) => (
                <line key={j} x1={a - 3.5} y1={b + 3.5} x2={a + 3.5} y2={b - 3.5} strokeWidth="1.5" />
              ))}
            </g>
          );
        })}
        {last(s.leads).map((l, i) => (
          <g key={i} stroke={on(l.id) ? LEAF : SOFT} strokeWidth="1">
            <line x1={l.a[0]} y1={l.a[1]} x2={l.b[0]} y2={l.b[1]} />
            <circle cx={l.b[0]} cy={l.b[1]} r="1.75" fill={on(l.id) ? LEAF : SOFT} />
          </g>
        ))}
        {last(s.labels).map((l, i) => (
          <text key={i} x={l.x} y={l.y} dy="0.36em" textAnchor={l.start ? "start" : "middle"} transform={l.turned ? `rotate(-90 ${l.x} ${l.y})` : undefined} fontWeight={l.id && !on(l.id) && !l.later ? 500 : 600} fill={l.later ? RED : on(l.id) ? LEAF : INK} stroke="#fff" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke">
            {l.text}
          </text>
        ))}
        {last(s.dots).map((p, i) => (
          <g key={i} className="cursor-pointer" onClick={() => pointAt(g.key, p.id, "list")}>
            <circle cx={p.x} cy={p.y} r="9" fill={p.later ? RED : on(p.id) ? LEAF : "#093b32"} stroke="#fff" strokeWidth="1.5" />
            <text x={p.x} y={p.y} dy="0.36em" textAnchor="middle" fontSize={p.n.length > 1 ? 10 : 11} fontWeight="600" fill="#fff">
              {p.n}
            </text>
          </g>
        ))}
      </svg>
      {s.missed.length > 0 && <p className="sticky left-0 px-4 pb-3 text-[13px] text-ink-2">No room to label {s.missed.join("; ")}. Zoom in to see {s.missed.length > 1 ? "them" : "it"}.</p>}
    </>
  );
}

function Key({ d }: { d: Design }) {
  const line = (dash: string, color: string, width = 1.5) => (
    <svg width="26" height="8" aria-hidden>
      <line x1="0" y1="4" x2="26" y2="4" stroke={color} strokeWidth={width} strokeDasharray={dash} />
    </svg>
  );
  // Offcuts have features of their own.
  const f = (Object.keys(plain()) as (keyof Design["features"])[]).flatMap((id) => [d.features[id], ...offcutsOf(d, id).flatMap((o) => o.features ?? [])]);
  const show = [
    [true, line("", INK), "Cut"],
    [f.some((x) => x.bar || x.joints), line("4 2.5", SOFT), "On the underside. Places are a guide"],
    [f.some((x) => x.edge || x.bevel), line("", LEAF, 3), "Shaped edge"],
    [f.some((x) => x.radius || x.ellipse || x.angled), line("2 4", "#adb5bd"), "Before the corners and ends are cut"],
  ] as const;
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-ink-2">
      {show.map(([yes, icon, text]) => yes && (
        <li key={text} className="flex items-center gap-2">
          {icon}
          {text}
        </li>
      ))}
    </ul>
  );
}

const domId = (g: { key: string; board?: number }) => `drawing-${g.key}${g.board ? `-board${g.board}` : ""}`;

export function CuttingDrawing() {
  const d = useStore((s) => s.design);
  const pointed = useStore((s) => s.pointed);
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new ResizeObserver(() => setWidth(el.clientWidth));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const all = useMemo(() => {
    const { tops } = layout(d);
    return tops.flatMap((t) => [
      ...drawings(d, tops, t).map((g) => ({ own: d, name: g.board ? `${topName(d, t.id)}, board ${g.board}` : topName(d, t.id), t: t as Top | null, g })),
      // Each offcut gets a drawing of its own, straight after the worktop it comes from.
      ...offcutsOf(d, t.id).map((o) => {
        const own = offcutDesign(d, t.id, o.id)!;
        const { tops: mine } = layout(own);
        return { own, name: offcutName(d, t.id, own), t: null, g: drawings(own, mine, mine[0], pieceKey(t.id, o.id))[0] };
      }),
    ]);
  }, [d]);
  // Picking a line in the list brings its worktop into view.
  useEffect(() => {
    if (!pointed) return;
    const [piece, id] = pointed.split(":");
    // Of two boards, the one it is on.
    const g = all.find((x) => x.g.key === piece && x.g.marks.some((m) => m.id === id))?.g;
    const card = document.getElementById(domId(g ?? { key: piece }));
    card?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [pointed, all]);
  const guide = allWhole(d);
  const small = width < 700;
  // The padding and border around each sheet.
  const inner = Math.max(LEAST, width - (small ? 26 : 50)) * STEPS[zoom];
  return (
    <div className="flex h-full flex-col bg-room pt-[60px] md:pt-[88px]">
      <div ref={ref} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 pb-8 md:px-6 md:pb-24">
        <div className="space-y-1.5">
          <p>{guide ? "A guide for your fitter, in millimetres. We deliver whole boards." : `All sizes in millimetres, measured from the left and the back as you face ${d.shape === "single" ? "the" : "each"} worktop.`}</p>
          <Key d={d} />
        </div>
        {width > 0 &&
          all.map(({ own, name: title, t, g }) => {
            const waiting = g.marks.filter((m) => m.later).length;
            const stuff = stuffOf(own, g.top);
            const product = productOf(stuff.product);
            const plan = t && planOf(d, t);
            // The board this drawing is cut from, or every board it needs.
            const from = plan?.ok ? plan.pieces.filter((_, i) => !g.board || g.board === i + 1) : [];
            const cut = !wholeBoards(stuff) && from.some((p) => p.cuts);
            const name = `${title}, ${mm(g.length)} × ${mm(g.depth)} × ${stuff.thickness}mm`;
            return (
              <section key={domId(g)} id={domId(g)} aria-label={name} className="scroll-m-3 overflow-hidden rounded-lg border border-line bg-white">
                <header className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-line px-4 py-2.5">
                  <h2 className="text-base font-semibold">{title}</h2>
                  <p className="text-ink-2">
                    {worktopName(product.name)}, {mm(g.length)} × {mm(g.depth)} × {stuff.thickness}mm
                  </p>
                </header>
                {!guide && wholeBoards(stuff) && <p className="bg-soft px-4 py-2 text-ink-2">A guide for your fitter. This one comes as whole boards.</p>}
                {g.board && <p className="bg-soft px-4 py-2 text-[13px] text-ink-2">Measured from the left of this board. It joins board {3 - g.board} to make one {mm(t!.length)}mm worktop.</p>}
                {waiting > 0 && (
                  <p className="flex items-center gap-2 bg-bad-soft px-4 py-2 font-semibold text-bad">
                    <Icon name="warn" /> {waiting === 1 ? "One size is" : `${waiting} sizes are`} still to confirm. We cannot cut until you do.
                  </p>
                )}
                {t && plan?.ok && cut && (
                  <figure className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line px-4 py-3">
                    <BoardMap d={d} t={t} only={g.board} className="max-w-56" />
                    <figcaption className="min-w-40 flex-1 text-[13px] text-ink-2">
                      Cut from {from.map((p) => sizeName(p.board.length, p.board.width, p.board.thickness)).join(" + ")}
                      {plan.share && `, together with ${sharedWith(d, plan, t.id)}`}
                      {offcutsOf(d, ownerOf(plan, t.id)).length > 0 && ". The workshop may lay the offcuts out another way."}
                    </figcaption>
                  </figure>
                )}
                {/* Reachable by keyboard, so the arrow keys can scroll it. */}
                <div className="overflow-x-auto outline-offset-[-2px] outline-leaf" tabIndex={inner > width ? 0 : undefined}>
                  <Sheet g={g} width={inner} wood={product.kind === "wood"} label={`Cutting drawing of ${name}. Every size is also in the list.`} />
                </div>
              </section>
            );
          })}
        {stripGroups(d).length > 0 && (
          <section aria-label="Upstands and splashbacks" className="overflow-hidden rounded-lg border border-line bg-white">
            <header className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-line px-4 py-2.5">
              <h2 className="text-base font-semibold">Upstands and splashbacks</h2>
              <p className="text-ink-2">{d.trim ? "Cut to these sizes" : "Full lengths, for your fitter to trim to these sizes"}</p>
            </header>
            <div className="space-y-4 px-4 py-3.5">
              <StripCuts d={d} />
            </div>
          </section>
        )}
      </div>
      <div className={`absolute z-10 flex gap-2 ${small ? "right-3 bottom-6" : "right-6 bottom-6"}`}>
        {([["Zoom out", "minus", -1], ["Zoom in", "plus", 1]] as const).filter(([, , by]) => !small || STEPS[zoom + by]).map(([label, icon, by]) => (
          <button key={label} type="button" aria-label={label} title={label} disabled={!STEPS[zoom + by]} onClick={() => setZoom(zoom + by)} className="grid size-11 place-items-center rounded-lg bg-white shadow-float disabled:text-line-2">
            <Icon name={icon} />
          </button>
        ))}
      </div>
    </div>
  );
}

