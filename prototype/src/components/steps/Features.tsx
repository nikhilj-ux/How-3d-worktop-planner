"use client";
import { useId, useState, type ReactNode } from "react";
import { Choice, Comment, Field, Fields, Group, Heading, Icon, LinkButton, Note, Problem, RadioCard, Tick, Tip, Toggle } from "@/components/ui";
import { FEES, mm, pounds, sizeName } from "@/lib/catalogue";
import {
  allows,
  HOB_SIZE,
  MOST_OFFCUTS,
  offcutsOf,
  OWN_SINK,
  apart,
  joinType,
  withJoin,
  hasUpstand,
  pickedBoard,
  pieceKey,
  stuffOf,
  topName,
  USUAL_FRONT,
  withBoard,
  withFeature,
  type Angle,
  type Corner,
  type Design,
  type FeatureId,
  type Features,
  type Hole,
  type Irregular,
  type JointType,
  type Side,
  type Sink,
  type SinkFit,
  type SinkTap,
  type Spot,
  type TopId,
} from "@/lib/design";
import { CORNER_NAME, CORNERS, FIT_NAME, FIT_SERIES, GROOVES, JOINT_NAME, modelOf, MOST_ANGLES, OIL_NAME, RADII, SERIES, SIDE_NAME, SIDES, SPOT_NAME, SPOTS, TOOL, TOOLS } from "@/lib/features";
import { meets } from "@/lib/joints";
import { allowance, topIds, type Top } from "@/lib/layout";
import { firstOffcut, fit, mostLeft, OFFCUT_MIN } from "@/lib/offcuts";
import { allWhole, barPrice, cutsOf, isExtra, isJoined, planOf, quote, sharedWith, upstandsFor, wholeBoards } from "@/lib/pricing";
import { CUTOUT_MIN, EDGE_GAP, ELLIPSE_MIN, END_GAP, HOLE_EDGE, HOLE_MAX, HOLE_MIN, IRREGULAR_MIN, issues, least, place, RADIUS_MIN, SINK_RADIUS_MIN, tapPoint, topOf, type Field as FieldName, type Issue } from "@/lib/rules";
import { useStore, workOn, workTop } from "@/store";
import { BoardMap, CutFrom, PairList } from "./CutFrom";
import { Guide, GuideLink } from "./Guides";
import { EdgePicker, JointKey, JointMark, Off, Priced, SidePicker, SpotPicker } from "./Pickers";

const flip = <T,>(all: T[], x: T) => (all.includes(x) ? all.filter((y) => y !== x) : [...all, x]);
const nextId = (all: { id: number }[]) => Math.max(0, ...all.map((x) => x.id)) + 1;

// ---------- where each feature starts ----------

function newHole(d: Design, t: Top, items: Hole[]): Hole {
  const id = nextId(items);
  const spot = (left: number): Hole => ({ id, left, back: 70, dia: 35, later: false });
  for (let k = 0; k <= 20; k++) {
    const h = spot(Math.round(t.length / 2 + Math.ceil(k / 2) * (k % 2 ? 1 : -1) * (t.length / 22)));
    const tried = withFeature(d, t.id, "holes", { items: [...items, h], note: "" });
    const near = items.some((x) => Math.hypot(x.left - h.left, x.back - h.back) < 300);
    if (!near && !issues(tried).some((i) => i.target === "holes" && i.item === id && i.top === t.id)) return h;
  }
  return spot(Math.round(t.length / 2));
}
const newCut = (t: Top, items: Irregular[]): Irregular => ({ id: nextId(items), shape: "rectangle", left: Math.max(0, Math.round(t.length / 2) - 50 + items.length * 150), back: 0, w: 100, d: 100, r: 50, later: false });
const newAngle = (items: Angle[]): Angle => ({ id: nextId(items), edge: null, corner: null, depth: 0, later: false });

function begin(d: Design, t: Top, id: FeatureId): Design {
  const set = <K extends FeatureId>(k: K, v: Features[K]) => withFeature(d, t.id, k, v);
  const note = "";
  switch (id) {
    case "cut":
      return set("cut", { keep: false, custom: null, note });
    case "edge":
      return set("edge", { profile: null, sides: [], note });
    case "bevel":
      return set("bevel", { sides: [], note });
    case "oil":
      return set("oil", { coats: null, note });
    case "bar":
      return set("bar", { brackets: null, note });
    case "ellipse":
      return set("ellipse", { ends: [], depth: Math.min(200, Math.floor(t.depth / 2), t.length), later: false, note });
    case "radius":
      return set("radius", { corners: [], same: true, r: {}, later: false, note });
    case "hob": {
      const at = place(d, t.id, "hob", HOB_SIZE) ?? { left: END_GAP, back: EDGE_GAP, w: HOB_SIZE.w, d: HOB_SIZE.d };
      return set("hob", { ...at, later: false, note });
    }
    case "sink":
      return set("sink", { left: 0, back: 0, w: 0, d: 0, later: false, own: false, fit: null, series: null, model: null, radius: OWN_SINK.radius, tap: null, grooveLeft: null, grooveRight: null, note });
    case "holes":
      return set("holes", { items: [newHole(d, t, [])], note });
    case "joints":
      // With two boards, it is about the joint between them until they ask for another.
      return set("joints", { type: null, spots: isJoined(planOf(d, t)) ? [] : meets(t).map((m) => m.spot), note });
    case "irregular":
      return set("irregular", { items: [newCut(t, [])], note });
    case "angled":
      return set("angled", { items: [newAngle([])], note });
  }
}

// ---------- the list of tools ----------

const boardName = (d: Design, t: Top) => sizeName(t.length, t.depth, stuffOf(d, t.id).thickness);

/** Names a group of choices, 8px above them. */
const LABEL = "mb-2 text-sm font-semibold text-ink-2";

/** Cut to size can be taken off a piece on its own, back to its whole board. In a kitchen the size comes from the wall. */
const canUncut = (d: Design, id: TopId) => !!topOf(d, id)?.free && !!pickedBoard(d, id);

export function FeatureList() {
  const d = useStore((s) => s.design);
  const remove = useStore((s) => s.remove);
  const open = useStore((s) => s.open);
  const top = useStore((s) => s.top);
  const offcut = useStore((s) => s.offcut);
  const pickTop = useStore((s) => s.pickTop);
  // The piece being worked on: a worktop, or one of its offcuts.
  const own = useStore(workOn);
  const t = topOf(own, useStore(workTop))!;
  const pieces = offcutsOf(d, top);
  const found = issues(d).filter((i) => i.step === "features");
  const q = quote(d);
  const guide = allWhole(d);
  const mine = stuffOf(d, top);
  const ups = hasUpstand(d) ? upstandsFor(d) : [];
  const lines = q.groups.find((g) => g.id === top && g.offcut === (offcut ?? undefined))!.lines;
  const count = q.groups.reduce((a, g) => a + g.lines.length, 0);

  const start = (id: FeatureId, on: TopId, piece: number | null = null) => {
    pickTop(on, piece);
    const s = useStore.getState();
    const w = workOn(s);
    const at = workTop(s);
    open(id, w.features[at][id] ? undefined : begin(w, topOf(w, at)!, id));
  };
  const drop = (id: FeatureId, on: TopId, piece: number | null = null) => {
    pickTop(on, piece);
    remove(id);
  };

  return (
    <>
      <Heading title="Add features" text={guide ? "Laminate comes as whole boards. Place your sink and hob as a guide for your fitter." : d.shape === "single" ? "Add what your worktop needs." : "Pick a worktop, then add what it needs."} />
      {/* 8px from a label to what it names, 16px from one group to the next. */}
      <div className="flex flex-col gap-4">
        {topIds(d).length > 1 && (
          <div>
            <p aria-hidden className={LABEL}>
              Which worktop?
            </p>
            <Choice label="Which worktop?" value={top} onChange={pickTop} options={topIds(d).map((x) => ({ value: x, label: topName(d, x) }))} />
          </div>
        )}
        {pieces.length > 0 && (
          <fieldset>
            <legend className={LABEL}>{d.shape === "single" ? "Which piece?" : `Which piece of ${topName(d, top)}?`}</legend>
            <div className="grid grid-cols-2 gap-2">
              {[null, ...pieces.map((o) => o.id)].map((id, i) => {
                const bad = found.some((x) => x.top === top && (id === null ? x.offcut === undefined : x.offcut === id));
                return (
                  <label key={id ?? "main"} className={`block min-h-11 cursor-pointer rounded-lg px-3 py-2 leading-snug has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-leaf ${offcut === id ? "border-2 border-leaf bg-leaf-soft" : `border bg-white hover:border-ink-3 ${bad ? "border-bad" : "border-line-2"}`}`}>
                    <input type="radio" name="piece" className="sr-only" checked={offcut === id} onChange={() => pickTop(top, id)} />
                    <span className={`block font-semibold ${bad ? "text-bad" : ""}`}>{id === null ? "Main cut" : `Offcut ${i}`}</span>
                    <span className="block text-[13px] text-ink-2">{id === null ? boardName(d, topOf(d, top)!) : sizeName(pieces[i - 1].length, pieces[i - 1].width, mine.thickness)}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        )}
        <section>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className={LABEL}>Custom Tools</h2>
            {!pieces.length && <span className="text-xs text-ink-2">{isJoined(planOf(own, t)) ? `${mm(t.length)}mm, from two boards` : `Main cut: ${boardName(d, t)}`}</span>}
          </div>
          <ul className="grid grid-cols-2 gap-2">
            {TOOLS.filter((x) => allows(mine.product, x.id) && (offcut === null || x.id !== "cut")).map((x) => {
              const added = lines.some((l) => (l.id ?? l.edit) === x.id);
              return (
                <li key={x.id}>
                  <button type="button" onClick={() => start(x.id, top, offcut)} className={`relative flex h-full min-h-[76px] w-full flex-col items-start justify-between gap-1.5 rounded-lg border p-3 text-left leading-snug hover:border-ink-3 ${added ? "border-leaf bg-leaf-soft" : "border-line bg-white"}`}>
                    <span className="flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/icons/${x.icon}.svg`} alt="" width={20} height={20} />
                      {added && (
                        <span className="flex items-center gap-1 text-xs font-semibold text-leaf">
                          <Icon name="check" size={14} /> Added
                        </span>
                      )}
                    </span>
                    {x.name}
                    {x.star && (
                      <svg viewBox="0 0 24 24" width={14} height={14} className="absolute top-3 right-3 fill-[#d08c4a]" aria-hidden>
                        <path d="M12 2l3 7 7 .6-5.300 4.700 1.600 7.200L12 17.700 5.700 21.500l1.600-7.200L2 9.600 9 9z" />
                      </svg>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 className="text-base font-semibold">Your Custom Selection</h2>
            <span className="text-xs text-ink-2">{`${count} ${count === 1 ? "feature" : "features"}`}</span>
          </div>
          <div className="space-y-4">
            {q.groups
              .filter((g) => g.id !== "finish" && (g.lines.length || g.offcut !== undefined))
              .map((g) => (
                <section key={pieceKey(g.id as TopId, g.offcut)} className="space-y-2">
                  <h3 className={LABEL}>{g.title}</h3>
                  {g.offcut !== undefined && (
                    <div className="rounded-lg bg-soft p-3">
                      <p className="flex justify-between gap-3 font-semibold">
                        <span>Offcut</span>
                        <span>{pounds(g.price!)}</span>
                      </p>
                      <p className="text-[13px] leading-snug text-ink-2">{g.size}</p>
                    </div>
                  )}
                  {g.lines.map((l, i) => {
                    const wrong = found.find((x) => x.top === g.id && x.offcut === g.offcut && x.target === l.id);
                    return (
                      <div key={i} className={`rounded-lg p-3 ${wrong ? "border border-bad bg-bad-soft" : "bg-soft"}`}>
                        <p className="flex justify-between gap-3 font-semibold">
                          <span>{l.label}</span>
                          <span>{g.whole && !l.price ? "Guide" : pounds(l.price)}</span>
                        </p>
                        <p className={`text-[13px] leading-snug whitespace-pre-line ${wrong ? "text-bad" : "text-ink-2"}`}>{wrong?.title ?? l.detail}</p>
                        {(l.id ?? l.edit) && (
                          <p className="-mb-2 flex gap-5">
                            <SmallButton icon="pen" label={`Edit ${l.label}, ${g.title}`} onClick={() => start((l.id ?? l.edit)!, g.id as TopId, g.offcut)}>
                              Edit
                            </SmallButton>
                            {l.id && (l.id !== "cut" || canUncut(d, g.id as TopId)) && (
                              <SmallButton icon="bin" red label={`Delete ${l.label}, ${g.title}`} onClick={() => drop(l.id!, g.id as TopId, g.offcut)}>
                                Delete
                              </SmallButton>
                            )}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </section>
              ))}
            {!count && <p className="text-ink-2">Nothing added yet.</p>}
          </div>
        </section>

        {ups.length > 0 && <section>
          <h2 className={LABEL}>For the whole kitchen</h2>
          <button type="button" onClick={() => open("upstands")} className="flex w-full items-center justify-between gap-3 rounded-lg border border-line px-3.5 py-2.5 text-left hover:border-ink-3">
            <span>
              <span className="block font-semibold">Upstands</span>
              <span className="block text-xs text-ink-2">{d.upstands ? `Added, ${pounds(ups.reduce((a, u) => a + u.count * u.up.price, 0))}` : `from ${pounds(Math.min(...ups.map((u) => u.up.price)))}`}</span>
            </span>
            <Icon name={d.upstands ? "pen" : "plus"} className="text-leaf" />
          </button>
        </section>}
      </div>
    </>
  );
}

const SmallButton = ({ icon, red, label, onClick, children }: { icon: "pen" | "bin" | "plus"; red?: boolean; label?: string; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-label={label} onClick={onClick} className={`inline-flex min-h-11 items-center gap-1.5 text-[13px] hover:underline ${red ? "text-bad" : ""}`}>
    <Icon name={icon} size={15} /> {children}
  </button>
);

// ---------- the panels ----------

function Panel({ id, cost, unit, costs, children }: { id: FeatureId; cost?: number; unit?: string; costs?: [string, number][]; children: ReactNode }) {
  const d = useStore(workOn);
  const top = useStore(workTop);
  const close = useStore((s) => s.close);
  const set = useStore((s) => s.edit);
  const from = useStore((s) => (s.offcut === null || s.design.shape === "single" ? "" : ` from ${topName(s.design, s.top)}`));
  const t = topOf(d, top)!;
  const guide = wholeBoards(stuffOf(d, t.id));
  const rows: [string, number][] = guide ? [] : costs ?? (cost !== undefined ? [["Feature cost:", cost]] : []);
  const f = d.features[top][id] as { note: string } | null;
  // A message about one hole or cut sits with it. Everything else goes here.
  const wrong = issues(d).filter((i) => i.target === id && i.top === top && i.offcut === undefined && i.item === undefined);
  return (
    <>
      <div>
        <LinkButton onClick={() => close(false)} className="mb-2">
          <Icon name="back" size={18} /> Custom Tools
        </LinkButton>
        <h1 className="text-lg leading-snug font-semibold">
          Add {TOOL[id].name} - {boardName(d, t)}
        </h1>
        <p className="mt-0.5 text-[13px] font-semibold text-leaf">
          {topName(d, top)}
          {from}
        </p>
        <p className="mt-1.5 text-ink-2">{TOOL[id].text}</p>
      </div>
      {rows.length > 0 && (
        <dl className="divide-y divide-line rounded-lg bg-soft px-3.5">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 py-2.5 font-semibold">
              <dt>{k}</dt>
              <dd>
                {pounds(v)} {unit && <span className="text-[13px] font-normal">{unit}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {guide ? <Tip>A guide only. We send whole boards, and your fitter makes the cuts.</Tip> : <GuideLink id={id} />}
      {children}
      {wrong.map((i) => (
        <Problem key={i.title} issue={i} />
      ))}
      {f && <Comment value={f.note} onChange={(note) => set((x) => withFeature(x, top, id, { ...x.features[top][id]!, note } as never))} />}
    </>
  );
}

/** The feature being edited, and how to change it. */
function useFeature<K extends FeatureId>(id: K) {
  const d = useStore(workOn);
  const top = useStore(workTop);
  const set = useStore((s) => s.edit);
  const t = topOf(d, top)!;
  const f = d.features[top][id];
  const patch = (p: Partial<NonNullable<Features[K]>>) => set((x) => (x.features[top][id] ? withFeature(x, top, id, { ...x.features[top][id]!, ...p } as Features[K]) : x));
  const wrong = issues(d).filter((i) => i.target === id && i.top === top && i.offcut === undefined);
  const bad = (field: FieldName, item?: number) => wrong.some((i) => i.field === field && i.item === item);
  return { d, t, f, patch, wrong, bad, set };
}

const Later = ({ what, on, onChange }: { what: string; on: boolean; onChange: (v: boolean) => void }) => (
  <Tick on={on} onChange={onChange}>
    I&apos;ll confirm {what} measurements later.
  </Tick>
);
const Sub = ({ children }: { children: ReactNode }) => <h2 className="-mb-2 text-base font-semibold">{children}</h2>;

function EveryTop({ id }: { id: "edge" | "bevel" | "oil" | "bar" }) {
  const d = useStore(workOn);
  const top = useStore(workTop);
  const set = useStore((s) => s.edit);
  // Only those that can have it: a laminate island cannot be oiled.
  const others = topIds(d).filter((x) => x !== top && allows(stuffOf(d, x).product, id));
  if (!others.length) return null;
  const mine = JSON.stringify(d.features[top][id]);
  const on = others.every((x) => JSON.stringify(d.features[x][id]) === mine);
  return (
    <Tick
      on={on}
      onChange={(v) => {
        const before = useStore.getState().before!.design;
        set((x) => others.reduce((a, o) => withFeature(a, o, id, v ? x.features[top][id] : before.features[o][id]), x));
      }}
    >
      Do the same on {others.length + 1 < topIds(d).length ? `${others.map((x) => topName(d, x)).join(" and ")} too` : "every worktop"}
    </Tick>
  );
}

function CutPanel() {
  const { d, t, f, patch, set } = useFeature("cut");
  const name = useId();
  if (!f) return null;
  const plan = planOf(d, t);
  const cuts = cutsOf(plan, t);
  const available = plan.ok && plan.offcuts.length > 0;
  const shared = sharedWith(d, plan, t.id);
  const pieces = f.keep ? (f.custom ?? []) : [];
  const custom = f.keep && !!f.custom;
  const min = least(d);
  const size = (p: { length?: number; depth?: number }) =>
    set((x) => ({ ...x, sized: true, joinOk: x.joinOk.filter((j) => j !== t.id), sizes: { ...x.sizes, [t.id]: { length: p.length === undefined ? x.sizes[t.id].length : p.length + allowance(x, t.id), depth: p.depth ?? x.sizes[t.id].depth } } }));
  const found = issues(d);
  const wrong = found.filter((i) => i.step === "measure" && (i.top === t.id || i.top === "I"));
  const misfit = found.filter((i) => i.top === t.id && i.target === "cut");
  // On live, a cut that would spoil another feature is stopped here, and so is a change to an offcut that has one.
  const spoiled = found.filter((i) => i.step === "features" && i.top === t.id && i.target !== "cut");
  const most = mostLeft(cuts);
  const more = custom && fit(cuts, pieces).more;
  const change = (id: number, p: { length?: number; width?: number }) => patch({ custom: pieces.map((x) => (x.id === id ? { ...x, ...p } : x)) });
  const start = () => {
    const first = firstOffcut(cuts);
    if (!first) return;
    // From the board we are looking at, so keeping an offcut never changes it.
    set((x) => withBoard(withFeature(x, t.id, "cut", { ...x.features[t.id].cut!, keep: true, custom: [{ id: 1, ...first }] }), t.id, plan.ok && plan.pieces.length === 1 ? plan.pieces[0].board : null));
  };
  const lock = custom ? "Fixed while you keep offcuts in a custom size" : undefined;
  return (
    <Panel id="cut" costs={[["First Cut", FEES.firstCut], ["Additional Cuts", FEES.nextCut]]}>
      <Sub>Cut dimensions</Sub>
      <Tip>Blade loss: 4mm per cut. Size tolerance: ±1–2mm.</Tip>
      <CutFrom d={d} t={t} />
      <Fields>
        <Field label="Length" value={t.length} min={min.length} off={custom} bad={wrong.some((i) => i.top === t.id && i.field === "length")} onChange={(length) => size({ length })} hint={lock ?? `Min. ${min.length}mm, ±2mm tolerance`} />
        <Field label="Width" value={t.depth} min={min.depth} off={custom} bad={wrong.some((i) => i.top === t.id && i.field === "depth")} onChange={(depth) => size({ depth })} hint={lock ?? `Min. ${min.depth}mm, ±2mm tolerance`} />
      </Fields>
      {!t.free && <p className="-mt-2 text-[13px] text-ink-2">This is the finished size, after the gap at the wall and any corner.</p>}
      {wrong.map((i) => (
        <Problem key={i.title} issue={i} />
      ))}
      {/* One worktop has its whole board drawn on the plan. A kitchen has no room for that. */}
      {d.shape !== "single" && !wrong.length && <BoardMap d={d} t={t} />}
      {shared && !wrong.length && (
        <Note>
          {isExtra(plan, t.id) ? `This comes from the same board as ${shared}, so it only costs one more cut.` : `${shared} ${shared.includes(" and ") ? "come" : "comes"} from this board too, which costs less than a board each.`} To keep offcuts in a custom size, pick a board of its own under “Cut from”.
        </Note>
      )}
      {(available || custom) && !wrong.length && (
        <Group title="Offcut Available" side={plan.ok ? plan.offcuts.map((o) => `${mm(o.length)} × ${mm(o.width)}mm`).join(", ") : undefined}>
          <p>Do you want to receive the offcut?</p>
          <div className="grid grid-cols-2 gap-2">
            <RadioCard name={`${name}k`} on={f.keep} onChange={() => patch({ keep: true })} title="Yes" detail="Keep offcut" />
            <RadioCard name={`${name}k`} on={!f.keep} onChange={() => patch({ keep: false, custom: null })} title="No" detail="No, thanks" />
          </div>
          {f.keep && (
            <>
              <p className="pt-2">How would you prefer to receive the offcut?</p>
              <div className="grid grid-cols-2 gap-2">
                <RadioCard name={`${name}h`} on={!f.custom} onChange={() => patch({ custom: null })} title="As it is" detail="Receive as it is" />
                {!shared && <RadioCard name={`${name}h`} on={custom} onChange={start} title="Custom size" detail={<span className="text-ink">{pounds(FEES.nextCut)}/cut</span>} />}
              </div>
            </>
          )}
          {custom && (
            <>
              <Tip>
                Each offcut can be up to{" "}
                {[most.length >= OFFCUT_MIN && `${mm(most.length)}mm long at full width`, most.width >= OFFCUT_MIN && `${mm(most.width)}mm wide at full length`].filter(Boolean).join(", or up to ")}. All kept offcuts must fit on the board together.
              </Tip>
              {pieces.map((p, i) => {
                const bad = (p.length > 0 || p.width > 0) && misfit.some((x) => x.item === p.id);
                const extras = Object.entries(p.features ?? {}).filter(([, v]) => v).length;
                return (
                  <Item key={p.id} title={pieces.length > 1 ? `Offcut Size ${i + 1}` : "Offcut Size"} name={`offcut ${i + 1}`} onRemove={pieces.length > 1 ? () => patch({ custom: pieces.filter((x) => x.id !== p.id) }) : undefined}>
                    <Fields>
                      <Field label="Length" value={p.length} min={OFFCUT_MIN} bad={bad} hint={`Min. ${OFFCUT_MIN}mm`} onChange={(length) => change(p.id, { length })} />
                      <Field label="Width" value={p.width} min={OFFCUT_MIN} bad={bad} hint={`Min. ${OFFCUT_MIN}mm`} onChange={(width) => change(p.id, { width })} />
                    </Fields>
                    {extras > 0 && <p className="text-[13px] text-ink-2">Has {extras === 1 ? "1 feature" : `${extras} features`}. Removing this offcut removes {extras === 1 ? "it" : "them"} too.</p>}
                  </Item>
                );
              })}
              <More off={pieces.length >= MOST_OFFCUTS || !more} onClick={() => patch({ custom: [...pieces, { id: nextId(pieces), length: 0, width: 0 }] })}>
                Add another offcut
              </More>
              {pieces.length >= MOST_OFFCUTS ? (
                <p className="text-ink-2">You can keep up to {MOST_OFFCUTS} offcuts from one board.</p>
              ) : (
                !more && !misfit.length && <p className="text-ink-2">No material is left on the board for another offcut.</p>
              )}
              {!misfit.length && <Note>Each one becomes a piece of its own. Add this first, then pick the offcut to give it features.</Note>}
            </>
          )}
        </Group>
      )}
      {[...misfit.filter((i) => !pieces.some((p) => p.id === i.item && !p.length && !p.width)), ...spoiled].map((i) => (
        <Problem key={i.title} issue={i} />
      ))}
    </Panel>
  );
}

function EdgePanel() {
  const { f, patch } = useFeature("edge");
  if (!f) return null;
  return (
    <Panel id="edge" cost={FEES.edgePerMetre} unit="per metre">
      <Group title="Select edge profile" side="Images are of the side view.">
        <EdgePicker value={f.profile} onChange={(profile) => patch({ profile })} />
        {f.profile && !f.sides.length && <p className="text-ink-2">Shown on the front edge so you can see it. Now pick the sides you want.</p>}
      </Group>
      <Group title="Select sides to profile">
        <p>Please select a side that you want to apply Edge Profiling to. You can select multiple sides.</p>
        <SidePicker label="Select sides to profile" sides={SIDES.map((id) => ({ id, name: SIDE_NAME[id] }))} value={f.sides} onToggle={(s) => patch({ sides: flip(f.sides, s) })} />
      </Group>
      <EveryTop id="edge" />
    </Panel>
  );
}

function BevelPanel() {
  const { f, patch } = useFeature("bevel");
  if (!f) return null;
  return (
    <Panel id="bevel" cost={FEES.bevelPerMetre} unit="per metre">
      <Group title="Bevelled edges location">
        <p>Please select a side that you want to apply Bevel Edge to. You can select multiple sides.</p>
        <SidePicker label="Bevelled edges location" sides={SIDES.map((id) => ({ id, name: SIDE_NAME[id] }))} value={f.sides} onToggle={(s) => patch({ sides: flip(f.sides, s) })} />
      </Group>
      <EveryTop id="bevel" />
    </Panel>
  );
}

function OilPanel() {
  const { t, f, patch } = useFeature("oil");
  const name = useId();
  if (!f) return null;
  return (
    <Panel id="oil">
      <Tip>We highly recommend pre-oiling all wood worktops. Pre-oiling provides an initial protective seal that will help ensure best long-term performance.</Tip>
      <div className="space-y-2.5">
        {([3, 5] as const).map((c) => (
          <RadioCard
            key={c}
            name={name}
            on={f.coats === c}
            onChange={() => patch({ coats: c })}
            title={OIL_NAME[c]}
            detail={
              <>
                {c === 5 && <span className="block text-leaf">ZERO Maintenance for 18 months</span>}
                <span className="flex items-center gap-1.5 text-ink">
                  <s className="text-xs text-ink-3">{pounds(FEES.oilWas[c])}</s>
                  <span className="font-semibold">{pounds(FEES.oil[c])}/m</span>
                  <Off />
                </span>
              </>
            }
            side={
              <>
                {pounds(Math.round((t.length / 1000) * FEES.oil[c]))} <span className="text-[13px] font-normal">Total</span>
              </>
            }
          />
        ))}
      </div>
      <EveryTop id="oil" />
    </Panel>
  );
}

function BarPanel() {
  const { t, f, patch } = useFeature("bar");
  const name = useId();
  if (!f) return null;
  return (
    <Panel id="bar">
      <div className="space-y-2.5">
        {([1, 2, 3] as const).map((n) => (
          <RadioCard
            key={n}
            name={name}
            on={f.brackets === n}
            onChange={() => patch({ brackets: n })}
            title={`T-Bar Steel Reinforcement - ${n} ${n === 1 ? "Bracket" : "Brackets"}`}
            detail={n === 2 ? <span className="mt-1 inline-block rounded bg-[#f2c14e] px-1.5 py-0.5 text-xs font-semibold text-ink">Most popular</span> : undefined}
            side={pounds(barPrice(n, t))}
          />
        ))}
      </div>
      <EveryTop id="bar" />
    </Panel>
  );
}

function EllipsePanel() {
  const { t, f, patch, bad } = useFeature("ellipse");
  if (!f) return null;
  return (
    <Panel id="ellipse" cost={FEES.ellipseEnd} unit="per end">
      <Group title="Ellipse end position">
        <p>Select worktop edge to apply the ellipse end</p>
        <SidePicker
          label="Ellipse end position"
          sides={[
            { id: "left" as const, name: "Left" },
            { id: "right" as const, name: "Right" },
          ]}
          value={f.ends}
          onToggle={(s) => patch({ ends: flip(f.ends, s) })}
        />
      </Group>
      <Later what="my ellipse end" on={f.later} onChange={(later) => patch({ later })} />
      {f.later ? null : f.ends.length ? (
        <Field label="Enter the depth of the ellipse" value={f.depth} min={ELLIPSE_MIN} max={Math.floor(t.depth / 2)} bad={bad("depth")} onChange={(depth) => patch({ depth })} hint={`Minimum ${ELLIPSE_MIN}mm`} />
      ) : (
        <p className="text-ink-2">Select at least one end above to enter a depth.</p>
      )}
    </Panel>
  );
}

function RadiusChoice({ title, value, half, bad, onChange }: { title: string; value?: number; half: number; bad: boolean; onChange: (r: number) => void }) {
  const custom = value !== undefined && !RADII.includes(value);
  const name = useId();
  const pill = (on: boolean) => `grid min-h-11 cursor-pointer place-items-center rounded-lg text-sm has-focus-visible:outline-2 has-focus-visible:outline-leaf ${on ? "border-2 border-leaf bg-leaf-soft font-semibold" : "border border-line-2 hover:border-ink-3"}`;
  return (
    <fieldset className="space-y-2.5">
      <legend className="mb-2 font-semibold">{title}</legend>
      <div className="grid grid-cols-5 gap-2">
        {RADII.map((r) => (
          <label key={r} className={pill(value === r)}>
            <input type="radio" name={name} checked={value === r} onChange={() => onChange(r)} className="sr-only" />
            {r}mm
          </label>
        ))}
        <label className={pill(custom)}>
          <input type="radio" name={name} checked={custom} onChange={() => onChange(50)} className="sr-only" />
          Custom
        </label>
      </div>
      {custom && <Field label="Custom radius" value={value} min={RADIUS_MIN} max={half} bad={bad} onChange={onChange} hint={`Any size from ${RADIUS_MIN}mm to ${half}mm (half the worktop width).`} />}
    </fieldset>
  );
}

const CORNER_AT: Record<Corner, { row: 1 | 3; col: 1 | 3 }> = { "back-left": { row: 1, col: 1 }, "back-right": { row: 1, col: 3 }, "face-left": { row: 3, col: 1 }, "face-right": { row: 3, col: 3 } };

function RadiusPanel() {
  const { t, f, patch, bad } = useFeature("radius");
  const name = useId();
  if (!f) return null;
  const half = Math.floor(t.depth / 2);
  const picked = CORNERS.filter((c) => f.corners.includes(c));
  const same = f.same || picked.length < 2;
  const all = (r: number) => patch({ r: Object.fromEntries(CORNERS.map((c) => [c, r])) });
  return (
    <Panel id="radius" cost={FEES.radiusCorner} unit="per corner">
      <Group title="Select corners to round">
        <SpotPicker label="Select corners to round" spots={CORNERS.map((id) => ({ id, name: CORNER_NAME[id], ...CORNER_AT[id] }))} value={f.corners} onToggle={(c) => patch({ corners: flip(f.corners, c) })} />
      </Group>
      <Later what="my radius corner" on={f.later} onChange={(later) => patch({ later })} />
      {f.later ? null : !picked.length ? (
        <p className="text-ink-2">Select at least one corner above to choose a radius.</p>
      ) : (
        <>
          {picked.length > 1 && (
            <div className="grid grid-cols-2 gap-2">
              <RadioCard name={name} on={f.same} onChange={() => patch({ same: true, r: f.r[picked[0]] === undefined ? {} : Object.fromEntries(CORNERS.map((c) => [c, f.r[picked[0]]])) })} title="Same radius" />
              <RadioCard name={name} on={!f.same} onChange={() => patch({ same: false })} title="Per corner" />
            </div>
          )}
          {same ? (
            <RadiusChoice title={picked.length > 1 ? "Radius for selected corners" : `Radius for ${CORNER_NAME[picked[0]]}`} value={f.r[picked[0]]} half={half} bad={bad("radius")} onChange={all} />
          ) : (
            picked.map((c) => <RadiusChoice key={c} title={CORNER_NAME[c]} value={f.r[c]} half={half} bad={bad("radius")} onChange={(r) => patch({ r: { ...f.r, [c]: r } })} />)
          )}
        </>
      )}
    </Panel>
  );
}

function HobPanel() {
  const { f, patch, bad } = useFeature("hob");
  if (!f) return null;
  return (
    <Panel id="hob" cost={FEES.hobCutout}>
      <Later what="my hob cut" on={f.later} onChange={(later) => patch({ later })} />
      {!f.later && (
        <>
          <Sub>Specify the size and position</Sub>
          <Fields>
            <Field label="Position from the left" value={f.left} bad={bad("left")} onChange={(left) => patch({ left })} hint={`Minimum ${END_GAP}mm`} />
            <Field label="Position from the back" value={f.back} bad={bad("back")} onChange={(back) => patch({ back })} hint={`Minimum ${EDGE_GAP}mm`} />
            <Field label="Length of the hob cut" value={f.w} bad={bad("w")} onChange={(w) => patch({ w })} hint={`Minimum ${CUTOUT_MIN}mm`} />
            <Field label="Width of the hob cut" value={f.d} bad={bad("d")} onChange={(v) => patch({ d: v })} hint={`Minimum ${CUTOUT_MIN}mm`} />
          </Fields>
          <p className="-mt-1 text-[13px] text-ink-2">Or drag the hob on the worktop.</p>
        </>
      )}
    </Panel>
  );
}

function SinkPanel() {
  const { d, t, f, patch, bad } = useFeature("sink");
  const guide = wholeBoards(stuffOf(d, t.id));
  const name = useId();
  if (!f) return null;
  const model = f.own ? null : modelOf(f.series, f.model);
  const belfast = f.fit === "belfast";
  const chosen = !!f.fit && (f.own || !!model);

  /** Puts a sink of this size in our usual place, unless it already has one. */
  const settle = (p: Partial<Sink> & { w: number; d: number; fit: SinkFit }): Partial<Sink> => {
    const front = USUAL_FRONT[p.fit];
    const kept = f.w > 0 ? f.left + Math.round((f.w - p.w) / 2) : null;
    const spot = place(withFeature(d, t.id, "sink", null), t.id, "sink", { w: p.w, d: p.d, front });
    return { ...p, left: Math.max(0, kept ?? spot?.left ?? END_GAP), back: Math.max(0, spot?.back ?? t.depth - front - p.d) };
  };
  const pickFit = (fit: SinkFit) => {
    if (f.own) return patch(settle({ fit, series: null, model: null, w: f.w || OWN_SINK.w, d: f.d || OWN_SINK.d, radius: f.radius || OWN_SINK.radius }));
    const keep = f.series && FIT_SERIES[fit].includes(f.series) && model;
    patch(keep ? settle({ fit, w: model.w, d: model.d }) : { fit, series: null, model: null, w: 0, d: 0 });
  };
  const pickOwn = (own: boolean) =>
    patch(own ? (f.fit ? settle({ own, fit: f.fit, series: null, model: null, w: OWN_SINK.w, d: OWN_SINK.d, radius: OWN_SINK.radius }) : { own }) : { own, series: null, model: null, w: 0, d: 0, radius: OWN_SINK.radius });
  const tap = f.tap;
  const setTap = (p: Partial<SinkTap>) => tap && patch({ tap: { ...tap, ...p } });
  const box = { ...f, back: belfast ? t.depth - f.d : f.back };

  return (
    <Panel id="sink" cost={FEES.sinkCutout}>
      <Group title="Choose a sink">
        <div className="grid grid-cols-2 gap-2">
          <RadioCard name={`${name}o`} on={!f.own} onChange={() => pickOwn(false)} title="Choose from our collection" />
          <RadioCard name={`${name}o`} on={f.own} onChange={() => pickOwn(true)} title="I have my own sink" />
        </div>
      </Group>
      <Group title="Which sink type you prefer">
        <Picks name={`${name}f`} options={(["under", "over", "belfast"] as const).map((x) => ({ value: x, label: FIT_NAME[x] }))} value={f.fit} onChange={pickFit} />
      </Group>
      {!f.own && f.fit && (
        <Group title="Which sink series do you prefer">
          <Picks name={`${name}s`} options={FIT_SERIES[f.fit].map((x) => ({ value: x, label: SERIES[x].name }))} value={f.series} onChange={(series) => patch({ series, model: null })} />
        </Group>
      )}
      {!f.own && f.fit && f.series && (
        <Group title="Which sink model suits your needs?">
          {SERIES[f.series].models.map((m) => (
            <RadioCard key={m.id} name={`${name}m`} on={f.model === m.id} onChange={() => patch(settle({ fit: f.fit!, model: m.id, w: m.w, d: m.d, radius: m.radius ?? OWN_SINK.radius }))} title={m.name} detail={`${m.w} × ${m.d} × ${m.h}mm`} side={pounds(m.price)} />
          ))}
        </Group>
      )}
      {chosen && (
        <>
          <Later what="my sink cut" on={f.later} onChange={(later) => patch({ later })} />
          {!f.later && (
            <>
              <Sub>Specify the size and position</Sub>
              {model && (
                <p>
                  Sink dimensions:{" "}
                  <strong className="font-semibold">
                    {model.w}mm × {model.d}mm × {model.h}mm
                  </strong>{" "}
                  (fixed by the selected sink)
                </p>
              )}
              <Fields>
                {f.own && (
                  <>
                    <Field label="Length of the Sink cut" value={f.w} bad={bad("w")} onChange={(w) => patch({ w })} hint={`Minimum ${CUTOUT_MIN}mm`} />
                    <Field label="Width of the Sink cut" value={f.d} bad={bad("d")} onChange={(v) => patch({ d: v })} hint={`Minimum ${CUTOUT_MIN}mm`} />
                  </>
                )}
                <Field label="Position from the left" value={f.left} bad={bad("left")} onChange={(left) => patch({ left })} hint={`Minimum ${END_GAP}mm`} />
                {!belfast && <Field label="Position from the back" value={f.back} bad={bad("back")} onChange={(back) => patch({ back })} hint={`Minimum ${EDGE_GAP}mm`} />}
                {belfast && model && <Field label="Position from the back" value={box.back} off hint="Worked out from the sink width" />}
                {f.fit !== "over" && (f.own ? (
                  <Field label="Radius of the cut-out corner" value={f.radius} max={Math.floor(Math.min(f.w, f.d) / 2)} bad={bad("radius")} onChange={(radius) => patch({ radius })} hint={`Minimum ${SINK_RADIUS_MIN}mm`} />
                ) : (
                  <Field label="Radius of the cut-out corner" value={model?.radius ?? f.radius} off hint="Set by the selected sink" />
                ))}
              </Fields>
              <p className="-mt-1 text-[13px] text-ink-2">Or drag the sink on the worktop.</p>
            </>
          )}
          <Group title="Addons">
            <p>Here you can add drainage grooves and tap hole to the sink cut.</p>
            <Addon title="Tap Hole" now={guide ? null : FEES.sinkTap} was={FEES.sinkTapWas} on={!!tap} onChange={(on) => patch({ tap: on ? { center: true, later: false, left: 0, back: 0, dia: 35 } : null })} />
            {!guide && <Addon title="Drainage Grooves Right" now={FEES.groove} was={FEES.grooveWas} on={!!f.grooveRight} onChange={(on) => patch({ grooveRight: on ? 400 : null })} />}
            {!guide && <Addon title="Drainage Grooves Left" now={FEES.groove} was={FEES.grooveWas} on={!!f.grooveLeft} onChange={(on) => patch({ grooveLeft: on ? 400 : null })} />}
          </Group>
          {tap && (
            <Group title="Tap Hole Details">
              <Tick
                on={tap.center}
                onChange={(center) => {
                  const p = tapPoint(box, { ...tap, center: true });
                  setTap(center ? { center } : { center, left: Math.round(p.left), back: Math.round(p.back) });
                }}
              >
                Place tap hole at the centre of the sink
              </Tick>
              <Later what="my tap hole" on={tap.later} onChange={(later) => setTap({ later })} />
              {!tap.later && (
                <Fields>
                  {!tap.center && (
                    <>
                      <Field label="Position from the left" value={tap.left} bad={bad("tap-left")} onChange={(left) => setTap({ left })} hint={`Minimum ${HOLE_EDGE}mm`} />
                      <Field label="Position from the back" value={tap.back} bad={bad("tap-back")} onChange={(back) => setTap({ back })} hint={`Minimum ${HOLE_EDGE}mm`} />
                    </>
                  )}
                  <Field label="Diameter of the Tap Hole" value={tap.dia} bad={bad("tap-dia")} onChange={(dia) => setTap({ dia })} hint="The most common tap hole diameter is 35mm" />
                </Fields>
              )}
            </Group>
          )}
          {(["Right", "Left"] as const).map((side) => {
            const key = `groove${side}` as const;
            return (
              f[key] && (
                <Group key={side} title={`Select ${side.toLowerCase()} drainage groove length`}>
                  <Picks name={name + side} options={GROOVES.map((g) => ({ value: g, label: `${g}mm` }))} value={f[key]} onChange={(g) => patch({ [key]: g })} />
                </Group>
              )
            );
          })}
        </>
      )}
    </Panel>
  );
}

/** Radio buttons with nothing chosen to begin with. */
function Picks<T extends string | number>({ name, options, value, onChange }: { name: string; options: { value: T; label: string }[]; value: T | null; onChange: (v: T) => void }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <label key={o.value} className={`grid min-h-12 cursor-pointer place-items-center rounded-lg px-1.5 text-center leading-tight has-focus-visible:outline-2 has-focus-visible:outline-leaf ${value === o.value ? "border-2 border-leaf bg-leaf-soft font-semibold" : "border border-line-2 hover:border-ink-3"}`}>
          <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

const Addon = ({ title, now, was, on, onChange }: { title: string; now: number | null; was: number; on: boolean; onChange: (v: boolean) => void }) => (
  <button type="button" aria-pressed={on} onClick={() => onChange(!on)} className={`flex w-full items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-left ${on ? "border-2 border-leaf bg-leaf-soft" : "border border-line-2 hover:border-ink-3"}`}>
    <span>
      <span className="block">{title}</span>
      {now !== null && <Priced now={pounds(now)} was={pounds(was)} />}
    </span>
    <Icon name={on ? "check" : "plus"} className="text-leaf" />
  </button>
);

function Item({ title, name = title.toLowerCase(), onRemove, children }: { title: string; name?: string; onRemove?: () => void; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-lg border border-line p-3.5">
      <div className="flex min-h-6 items-center justify-between">
        <h2 className="text-base font-semibold">{title}</h2>
        {onRemove && (
          <button type="button" aria-label={`Remove ${name}`} onClick={onRemove} className="-my-2.5 -mr-2 grid size-11 place-items-center text-bad">
            <Icon name="bin" size={18} />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
const More = ({ children, off, onClick }: { children: ReactNode; off?: boolean; onClick: () => void }) => (
  <button type="button" disabled={off} onClick={onClick} className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-leaf font-semibold text-leaf enabled:hover:bg-leaf-soft disabled:opacity-50">
    <Icon name="plus" size={18} /> {children}
  </button>
);
const Mine = ({ wrong, id }: { wrong: Issue[]; id: number }) => wrong.filter((i) => i.item === id).map((i) => <Problem key={i.title} issue={i} />);
const MOST = 8;

function HolesPanel() {
  const { d, t, f, patch, wrong, bad } = useFeature("holes");
  if (!f) return null;
  const change = (id: number, p: Partial<Hole>) => patch({ items: f.items.map((h) => (h.id === id ? { ...h, ...p } : h)) });
  return (
    <Panel id="holes" cost={FEES.hole} unit="each">
      {f.items.map((h, i) => (
        <Item key={h.id} title={`Hole ${i + 1}`} onRemove={f.items.length > 1 ? () => patch({ items: f.items.filter((x) => x.id !== h.id) }) : undefined}>
          <Later what="my tap hole" on={h.later} onChange={(later) => change(h.id, { later })} />
          {!h.later && (
            <Fields>
              <Field label="Position of centre from left" value={h.left} bad={bad("left", h.id)} onChange={(left) => change(h.id, { left })} hint={`Minimum ${HOLE_EDGE}mm`} />
              <Field label="Position of centre from back" value={h.back} bad={bad("back", h.id)} onChange={(back) => change(h.id, { back })} hint={`Minimum ${HOLE_EDGE}mm`} />
              <div className="col-span-2">
                <Field label="Diameter of the tap hole / cable hole" value={h.dia} bad={bad("dia", h.id)} onChange={(dia) => change(h.id, { dia })} hint={`Minimum ${HOLE_MIN}mm, maximum ${HOLE_MAX}mm. The most common diameter is 35mm`} />
              </div>
            </Fields>
          )}
          <Mine wrong={wrong} id={h.id} />
        </Item>
      ))}
      <More off={f.items.length >= MOST} onClick={() => patch({ items: [...f.items, newHole(d, t, f.items)] })}>
        Add another hole
      </More>
    </Panel>
  );
}

const SPOT_AT = (s: Spot) => {
  const [row, col] = s.split("-");
  return { row: ({ top: 1, middle: 2, bottom: 3 } as const)[row as "top"], col: ({ left: 1, center: 2, right: 3 } as const)[col as "left"] };
};

function JointsPanel() {
  const { d, t, f, patch, set } = useFeature("joints");
  const id = useId();
  const [extra, setExtra] = useState(!!f?.type);
  if (!f) return null;
  const others = meets(t).filter((m) => f.spots.includes(m.spot) && topOf(d, m.other));
  const plan = planOf(d, t);
  const pair = plan.ok && plan.pieces.length > 1 ? plan.pieces : null;
  const how = joinType(d, t.id);
  const other = (
    <>
      <Tip>It is important to add this to the other worktop that you wish to join together.</Tip>
      <div>
        <label htmlFor={id} className="mb-1.5 block">
          Select type of joint
        </label>
        <select id={id} value={f.type ?? ""} onChange={(e) => patch({ type: (e.target.value || null) as JointType | null })} className="h-12 w-full rounded-lg border border-line-2 bg-white px-3 text-base outline-leaf">
          <option value="" disabled>
            Choose type of joint
          </option>
          {(Object.keys(JOINT_NAME) as JointType[]).map((k) => (
            <option key={k} value={k}>
              {JOINT_NAME[k]}
            </option>
          ))}
        </select>
      </div>
      {f.type && (
        <Group title="Select sides for cut outs">
          <SpotPicker label="Select sides for cut outs" spots={SPOTS.map((s) => ({ id: s, name: SPOT_NAME[s], ...SPOT_AT(s) }))} value={f.spots} onToggle={(s) => patch({ spots: flip(f.spots, s) })} mark={<JointMark type={f.type} />} />
          <JointKey type={f.type} />
          {!f.spots.length && <p className="text-ink-2">Select at least one side above.</p>}
          {others.map(({ other }) => {
            const o = topOf(d, other)!;
            const back = meets(o).find((m) => m.other === t.id)!.spot;
            const has = d.features[o.id].joints;
            const done = has?.type === f.type && has.spots.includes(back);
            return done ? (
              <Note key={o.id} icon="check">
                {topName(d, o.id)} has the matching joint.
              </Note>
            ) : (
              <More key={o.id} onClick={() => set((x) => withFeature(x, o.id, "joints", { note: has?.note ?? "", type: f.type, spots: [...new Set([...(has?.spots ?? []), back])] }))}>
                Add the matching joint to {topName(d, o.id)}
              </More>
            );
          })}
        </Group>
      )}
    </>
  );
  return (
    <Panel
      id="joints"
      costs={[
        ["Butt joint per side", FEES.joint.standard],
        ["Cookie dowels per side", FEES.joint.cookie],
        ["Butt joints + Cookie dowels", FEES.joint.combo],
      ]}
    >
      {!pair && other}
      {pair && (
        <>
          <Group title="Your two boards">
            <PairList boards={pair.map((p) => ({ board: p.board, length: p.length }))} />
          </Group>
          <Group title="How they join" side="Both sides included">
            {(Object.keys(JOINT_NAME) as JointType[]).map((k) => (
              <RadioCard key={k} name={`${id}how`} on={how === k} onChange={() => set((x) => withJoin(x, t.id, { type: k }))} title={JOINT_NAME[k]} side={pounds(FEES.joint[k] * 2)} />
            ))}
            <JointKey type={how} />
          </Group>
          <Toggle
            title="Also join it to another worktop"
            detail="For a corner, or a worktop beside this one"
            on={extra}
            onChange={(on) => {
              setExtra(on);
              patch(on ? { spots: meets(t).map((m) => m.spot) } : { type: null, spots: [] });
            }}
          />
          {extra && other}
        </>
      )}
    </Panel>
  );
}

function IrregularPanel() {
  const { t, f, patch, wrong, bad } = useFeature("irregular");
  const name = useId();
  if (!f) return null;
  const change = (id: number, p: Partial<Irregular>) => patch({ items: f.items.map((c) => (c.id === id ? { ...c, ...p } : c)) });
  return (
    <Panel id="irregular" cost={FEES.irregular} unit="per cut">
      {f.items.map((c, i) => (
        <Item key={c.id} title={`Cut-out ${i + 1}`} onRemove={f.items.length > 1 ? () => patch({ items: f.items.filter((x) => x.id !== c.id) }) : undefined}>
          <Later what="irregular cut" on={c.later} onChange={(later) => change(c.id, { later })} />
          {!c.later && (
            <>
              <p>Shape of the cut out</p>
              <Picks
                name={`${name}${c.id}`}
                options={[
                  { value: "rectangle", label: "Rectangle" },
                  { value: "circle", label: "Circle" },
                ]}
                value={c.shape}
                onChange={(shape) => change(c.id, { shape })}
              />
              <Fields>
                <Field label="Position from the left" value={c.left} bad={bad("left", c.id)} onChange={(left) => change(c.id, { left })} />
                <Field label="Position from the back" value={c.back} bad={bad("back", c.id)} onChange={(back) => change(c.id, { back })} />
                {c.shape === "circle" ? (
                  <Field label="Radius of the cut-out" value={c.r} bad={bad("radius", c.id)} onChange={(r) => change(c.id, { r })} hint={`Minimum ${IRREGULAR_MIN}mm`} />
                ) : (
                  <>
                    <Field label="Length of the cut" value={c.w} bad={bad("w", c.id)} onChange={(w) => change(c.id, { w })} hint={`Minimum ${IRREGULAR_MIN}mm`} />
                    <Field label="Width of the cut" value={c.d} bad={bad("d", c.id)} onChange={(v) => change(c.id, { d: v })} hint={`Minimum ${IRREGULAR_MIN}mm`} />
                  </>
                )}
              </Fields>
              {c.shape === "circle" && <p className="text-[13px] text-ink-2">Measure to the middle of the circle.</p>}
            </>
          )}
          <Mine wrong={wrong} id={c.id} />
        </Item>
      ))}
      <More off={f.items.length >= MOST} onClick={() => patch({ items: [...f.items, newCut(t, f.items)] })}>
        Add another cut-out
      </More>
    </Panel>
  );
}

const ENDS_OF: Record<Side, Corner[]> = { back: ["back-left", "back-right"], face: ["face-left", "face-right"], left: ["back-left", "face-left"], right: ["back-right", "face-right"] };

function AngledPanel() {
  const { f, patch, wrong, bad } = useFeature("angled");
  const id = useId();
  if (!f) return null;
  const change = (n: number, p: Partial<Angle>) => patch({ items: f.items.map((a) => (a.id === n ? { ...a, ...p } : a)) });
  return (
    <Panel id="angled" cost={FEES.angled} unit="per cut">
      {f.items.map((a, i) => (
        <Item key={a.id} title={`Angle cut ${i + 1}`} onRemove={f.items.length > 1 ? () => patch({ items: f.items.filter((x) => x.id !== a.id) }) : undefined}>
          <Later what="my angled cut" on={a.later} onChange={(later) => change(a.id, { later })} />
          {!a.later && (
            <>
              <p>Select worktop edge</p>
              <SidePicker label="Select worktop edge" sides={SIDES.map((s) => ({ id: s, name: SIDE_NAME[s] }))} value={a.edge ? [a.edge] : []} onToggle={(edge) => change(a.id, a.edge === edge ? { edge: null, corner: null } : { edge, corner: ENDS_OF[edge][0] })} />
              <div>
                <label htmlFor={`${id}${a.id}`} className="mb-1.5 block">
                  Fixed corner
                </label>
                <select id={`${id}${a.id}`} disabled={!a.edge} value={a.corner ?? ""} onChange={(e) => change(a.id, { corner: e.target.value as Corner })} className="h-12 w-full rounded-lg border border-line-2 bg-white px-3 text-base outline-leaf disabled:bg-fill disabled:text-ink-3">
                  {!a.edge && <option value="">Select an edge for options</option>}
                  {a.edge &&
                    ENDS_OF[a.edge].map((c) => (
                      <option key={c} value={c}>
                        {CORNER_NAME[c]}
                      </option>
                    ))}
                </select>
              </div>
              <Field label="Depth of Angle cut" value={a.depth} bad={bad("depth", a.id)} onChange={(depth) => change(a.id, { depth })} hint="Minimum 1mm" />
            </>
          )}
          <Mine wrong={wrong} id={a.id} />
        </Item>
      ))}
      {f.items.length < MOST_ANGLES && (
        <More onClick={() => patch({ items: [...f.items, newAngle(f.items)] })}>Add another cut</More>
      )}
    </Panel>
  );
}

function UpstandsPanel() {
  const d = useStore((s) => s.design);
  const set = useStore((s) => s.set);
  const close = useStore((s) => s.close);
  const ups = upstandsFor(d);
  if (!ups.length) return null;
  const price = ups.reduce((a, u) => a + u.count * u.up.price, 0);
  const missing = apart(d) === "B" && ups.length < new Set([d.product, stuffOf(d, "B").product]).size;
  return (
    <>
      <div>
        <LinkButton onClick={() => close(false)} className="mb-2">
          <Icon name="back" size={18} /> Custom Tools
        </LinkButton>
        <Heading title="Upstands" text="A low strip to match your worktop. It covers the gap at the wall." />
      </div>
      <Toggle title={missing ? `Add upstands to match ${ups[0].worktop}` : "Add upstands along every wall"} detail={`${ups.map((u) => `${ups.length > 1 ? `${u.worktop}: ` : ""}${u.up.height}mm high · ${u.count} × ${u.up.length / 1000}M`).join(" · ")} · ${pounds(price)}`} on={d.upstands} onChange={(upstands) => set((x) => ({ ...x, upstands }))} />
      <Note>They come in {ups[0].up.length / 1000}M lengths, for your fitter to trim.</Note>
    </>
  );
}

const PANELS: Record<FeatureId, () => ReactNode> = {
  cut: CutPanel,
  edge: EdgePanel,
  bevel: BevelPanel,
  oil: OilPanel,
  bar: BarPanel,
  ellipse: EllipsePanel,
  radius: RadiusPanel,
  hob: HobPanel,
  sink: SinkPanel,
  holes: HolesPanel,
  joints: JointsPanel,
  irregular: IrregularPanel,
  angled: AngledPanel,
};

export function FeaturesStep() {
  const panel = useStore((s) => s.panel);
  const guide = useStore((s) => s.guide);
  if (!panel) return <FeatureList />;
  if (panel === "upstands") return <UpstandsPanel />;
  if (guide) return <Guide key={panel} id={panel} />;
  const Show = PANELS[panel];
  return <Show key={panel} />;
}

