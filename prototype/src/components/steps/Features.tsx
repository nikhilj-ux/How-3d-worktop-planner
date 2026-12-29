"use client";
import { useId, type ReactNode } from "react";
import { Choice, Field, Fields, Group, Heading, LinkButton, Note, Problem, Toggle, Icon } from "@/components/ui";
import { FEES, mm, pounds } from "@/lib/catalogue";
import { HOB, SINK_FIT, TOP_NAME, type Design, type EdgeProfile, type SinkFit, type TopId } from "@/lib/design";
import { corners, layout, topIds } from "@/lib/layout";
import { EDGE_LABEL, openCorners, openEdge, upstandLengths } from "@/lib/pricing";
import { holeIssue, issues, place, topOf, type Target } from "@/lib/rules";
import { useStore, type Panel } from "@/store";

const from = (n: number) => `from ${pounds(n)}`;

/** First free spot for a new hole, looking along the back of each worktop. */
function newHole(d: Design, use: "tap" | "cable"): Design | null {
  const id = Math.max(0, ...d.holes.map((h) => h.id)) + 1;
  const dia = use === "tap" ? 35 : 60;
  for (const top of topIds(d)) {
    const t = topOf(d, top)!;
    for (let step = 0; step <= 20; step++) {
      const shift = Math.ceil(step / 2) * (step % 2 ? 1 : -1) * (t.length / 22);
      const hole = { id, top, use, dia, left: Math.round(t.length / 2 + shift), back: 70 };
      const next = { ...d, holes: [...d.holes, hole] };
      if (!holeIssue(next, hole)) return next;
    }
  }
  return null;
}

function Row({ icon, title, detail, action, onClick, bad, off }: { icon: string; title: string; detail: string; action: "edit" | "add"; onClick: () => void; bad?: boolean; off?: boolean }) {
  return (
    <button type="button" disabled={off} onClick={onClick} className={`flex w-full items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left ${bad ? "border-bad bg-bad-soft" : "border-line bg-white enabled:hover:border-ink-3"} ${off ? "opacity-55" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/icons/${icon}.svg`} alt="" width={22} height={22} className="shrink-0" />
      <span className="flex-1">
        <span className="block font-semibold">{title}</span>
        <span className={`block text-xs ${bad ? "text-bad" : "text-ink-2"}`}>{detail}</span>
      </span>
      {action === "edit" ? <span className="font-semibold text-leaf">Edit</span> : !off && <Icon name="plus" className="text-leaf" />}
    </button>
  );
}

export function FeatureList() {
  const d = useStore((s) => s.design);
  const set = useStore((s) => s.set);
  const open = useStore((s) => s.open);
  const found = issues(d);
  const bad = (t: Target) => found.find((i) => i.target === t)?.title;
  const added: ReactNode[] = [];
  const more: ReactNode[] = [];

  const n = corners(d.shape);
  const edit = (key: string, icon: string, title: string, detail: string, panel: Panel, wrong?: string) =>
    added.push(<Row key={key} icon={icon} title={title} detail={wrong ?? detail} bad={!!wrong} action="edit" onClick={() => open(panel)} />);
  const add = (key: string, icon: string, title: string, detail: string, onClick: () => void, off?: boolean) =>
    more.push(<Row key={key} icon={icon} title={title} detail={detail} action="add" onClick={onClick} off={off} />);

  const put = (what: "sink" | "hob") => {
    const spot = place(d, what, what === "sink" ? SINK_FIT.under : HOB);
    if (!spot) return;
    set({ ...d, ...(what === "sink" ? { sink: { ...spot, fit: "under" as const, own: false, radius: SINK_FIT.under.radius, tap: true } } : { hob: spot }) });
    open(what);
  };

  if (d.sink) edit("sink", "sink_cut", "Sink cut-out", `${TOP_NAME[d.sink.top]}, ${SINK_FIT[d.sink.fit].label.toLowerCase()}, ${pounds(FEES.sinkCutout)}`, "sink", bad("sink"));
  else {
    const room = place(d, "sink", SINK_FIT.under);
    add("sink", "sink_cut", "Sink cut-out", room ? pounds(FEES.sinkCutout) : "No worktop has room for one", () => put("sink"), !room);
  }
  if (d.hob) edit("hob", "hob_cut", "Hob cut-out", `${TOP_NAME[d.hob.top]}, ${mm(d.hob.w)} × ${mm(d.hob.d)} mm, ${pounds(FEES.hobCutout)}`, "hob", bad("hob"));
  else {
    const room = place(d, "hob", HOB);
    add("hob", "hob_cut", "Hob cut-out", room ? pounds(FEES.hobCutout) : "No worktop has room for one", () => put("hob"), !room);
  }
  for (const h of d.holes) edit(`h${h.id}`, "tap_holes", h.use === "tap" ? "Tap hole" : "Cable hole", `${TOP_NAME[h.top]}, ${h.dia} mm, ${pounds(FEES.hole)}`, `hole-${h.id}`, bad(`hole-${h.id}`));
  add("hole", "tap_holes", "Tap or cable hole", pounds(FEES.hole), () => {
    const next = newHole(d, "tap");
    if (!next) return;
    set(next);
    open(`hole-${next.holes[next.holes.length - 1].id}`);
  }, d.holes.length >= 8);
  if (n) {
    if (d.cornerJoint) edit("joint", "butt_joints", n > 1 ? "Corner joints" : "Corner joint", `${n > 1 ? "A to B and A to C" : "A to B"}, ${pounds(n * FEES.joint)}`, "joint");
    else add("joint", "butt_joints", n > 1 ? "Corner joints" : "Corner joint", pounds(n * FEES.joint), () => open("joint"));
  }
  if (d.upstands) edit("up", "cut_to_size", "Upstands", `${upstandLengths(d)} × 3 m, ${pounds(upstandLengths(d) * FEES.upstand3m)}`, "upstands");
  else add("up", "cut_to_size", "Upstands", from(FEES.upstand3m), () => open("upstands"));
  if (d.edge !== "square") edit("edge", "edge_profile", "Edge profile", EDGE_LABEL[d.edge], "edge");
  else add("edge", "edge_profile", "Edge profile", `${pounds(FEES.edgePerMetre)} per metre`, () => open("edge"));
  if (d.oil) edit("oil", "oiling", "Oiling", "3 coats on every worktop", "oil");
  else add("oil", "oiling", "Oiling", `${pounds(FEES.oilPerMetre)} per metre`, () => open("oil"));
  if (d.rounded.tops.length) edit("round", "radius_corner", "Rounded corners", `${d.rounded.tops.map((t) => TOP_NAME[t]).join(", ")}, ${d.rounded.radius} mm`, "rounded");
  else add("round", "radius_corner", "Rounded corners", from(FEES.roundedCorner), () => open("rounded"));
  add("walls", "irregular_cut", "Angled or uneven walls", "Not in this prototype yet", () => {}, true);

  return (
    <>
      <Heading title="Add your features" text="Tap a feature, then place it on the worktop." />
      {added.length > 0 && (
        <Group title="Added" side={String(added.length)}>
          {added}
        </Group>
      )}
      <Group title={added.length ? "Add more" : "Choose a feature"}>{more}</Group>
    </>
  );
}

function PanelHead({ title, text }: { title: string; text: string }) {
  const open = useStore((s) => s.open);
  return (
    <div>
      <LinkButton onClick={() => open(null)} className="mb-2">
        <Icon name="back" size={18} /> All features
      </LinkButton>
      <Heading title={title} text={text} />
    </div>
  );
}

const Remove = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => (
  <button type="button" onClick={onClick} className="inline-flex min-h-11 items-center gap-1.5 self-start font-semibold text-bad hover:underline">
    <Icon name="bin" size={18} /> {children}
  </button>
);

function TopChoice({ value, onChange }: { value: TopId; onChange: (t: TopId) => void }) {
  const d = useStore((s) => s.design);
  const ids = topIds(d);
  if (ids.length < 2 && ids.includes(value)) return null;
  return (
    <Group title="Which worktop?">
      <Choice label="Which worktop?" value={value} onChange={onChange} options={ids.map((t) => ({ value: t, label: TOP_NAME[t] }))} />
    </Group>
  );
}

function CutoutPanel({ what }: { what: "sink" | "hob" }) {
  const d = useStore((s) => s.design);
  const set = useStore((s) => s.set);
  const open = useStore((s) => s.open);
  const c = d[what];
  if (!c) return null;
  const wrong = issues(d).filter((i) => i.target === what);
  const bad = (f: string) => wrong.some((i) => i.field === f);
  const sink = what === "sink" ? d.sink! : null;
  const belfast = sink?.fit === "belfast";
  const patch = (p: object) => set((x) => (x[what] ? { ...x, [what]: { ...x[what], ...p } } : x));

  const toTop = (top: TopId) => {
    const t = topOf(d, top)!;
    // Try the usual place on the new worktop, else keep the size and let the rules explain.
    const only = { ...d, [what]: { ...c, top, left: Math.round((t.metLeft + t.length - t.metRight - c.w) / 2) } } as Design;
    const fix = issues(only).find((i) => i.target === what && i.field === "left")?.fix;
    set(fix?.design ?? only);
  };
  const toFit = (fit: SinkFit) => {
    const s = SINK_FIT[fit];
    const size = sink!.own ? {} : { w: s.w, d: s.d, radius: s.radius };
    patch({ fit, front: s.front, ...size });
  };

  return (
    <>
      <PanelHead title={`Place your ${what}`} text="Drag it on the worktop, or type the distances." />
      {sink && (
        <Group title="How does it sit?">
          <Choice label="How does it sit?" value={sink.fit} onChange={toFit} options={(["under", "over", "belfast"] as const).map((f) => ({ value: f, label: SINK_FIT[f].label }))} />
        </Group>
      )}
      {sink && (
        <Group title="Which sink?">
          <Choice
            label="Which sink?"
            value={sink.own}
            onChange={(own) => {
              const s = SINK_FIT[sink.fit];
              patch(own ? { own } : { own, w: s.w, d: s.d, radius: s.radius });
            }}
            options={[
              { value: false, label: "Choose from ours" },
              { value: true, label: "I have my own" },
            ]}
          />
        </Group>
      )}
      {sink?.own ? (
        <Group title="Your cut-out size" side="From the maker's template">
          <Fields>
            <Field label="Width" value={c.w} bad={bad("w")} onChange={(w) => patch({ w: Math.max(100, Math.min(2000, w)) })} />
            <Field label="Depth" value={c.d} bad={bad("d")} onChange={(v) => patch({ d: Math.max(100, Math.min(1200, v)) })} />
          </Fields>
          <Fields>
            <Field label="Corner radius" value={sink.radius} max={50} onChange={(radius) => patch({ radius: Math.max(1, radius) })} />
            <div className="flex-1" />
          </Fields>
        </Group>
      ) : (
        <p className="flex justify-between">
          <span className="text-ink-2">Cut-out size</span>
          <span className="font-semibold">
            {mm(c.w)} × {mm(c.d)} mm
          </span>
        </p>
      )}
      <TopChoice value={c.top} onChange={toTop} />
      <Group title={`Position on ${TOP_NAME[c.top]}`}>
        <Fields>
          <Field label="From the left end" value={c.left} bad={bad("left")} onChange={(left) => patch({ left })} />
          {belfast ? (
            <div className="flex-1 self-end pb-1 text-[13px] leading-snug text-ink-2">A Belfast sink sits at the open front edge.</div>
          ) : (
            <Field label="From the front" value={c.front} bad={bad("front")} onChange={(front) => patch({ front })} />
          )}
        </Fields>
      </Group>
      {sink && <Toggle title="Add a tap hole behind the sink" detail={`35 mm · ${pounds(FEES.hole)}`} on={sink.tap} onChange={(tap) => patch({ tap })} />}
      {wrong.length ? (
        wrong.map((i) => <Problem key={i.title} issue={i} />)
      ) : (
        <Note icon="check">This position works. There is enough wood around the cut-out on every side.</Note>
      )}
      <Remove
        onClick={() => {
          set((x) => ({ ...x, [what]: null }));
          open(null);
        }}
      >
        Remove the {what}
      </Remove>
    </>
  );
}

function HolePanel({ id }: { id: number }) {
  const d = useStore((s) => s.design);
  const set = useStore((s) => s.set);
  const open = useStore((s) => s.open);
  const h = d.holes.find((x) => x.id === id);
  if (!h) return null;
  const wrong = holeIssue(d, h);
  const patch = (p: object) => set((x) => ({ ...x, holes: x.holes.map((y) => (y.id === id ? { ...y, ...p } : y)) }));
  return (
    <>
      <PanelHead title="Place your hole" text="Drag it on the worktop, or type the distances." />
      <Group title="What is it for?">
        <Choice
          label="What is it for?"
          value={h.use}
          onChange={(use) => patch({ use, dia: use === "tap" ? 35 : 60 })}
          options={[
            { value: "tap", label: "Tap, 35 mm" },
            { value: "cable", label: "Cables, 60 mm" },
          ]}
        />
      </Group>
      <TopChoice value={h.top} onChange={(top) => patch({ top, left: Math.round(topOf(d, top)!.length / 2) })} />
      <Group title={`Position on ${TOP_NAME[h.top]}`} side="To the middle of the hole">
        <Fields>
          <Field label="From the left end" value={h.left} bad={wrong?.field === "left"} onChange={(left) => patch({ left })} />
          <Field label="From the back" value={h.back} bad={wrong?.field === "back"} onChange={(back) => patch({ back })} />
        </Fields>
      </Group>
      {wrong ? <Problem issue={wrong} /> : <Note icon="check">This position works.</Note>}
      <Remove
        onClick={() => {
          set((x) => ({ ...x, holes: x.holes.filter((y) => y.id !== id) }));
          open(null);
        }}
      >
        Remove this hole
      </Remove>
    </>
  );
}

function SimplePanels({ panel }: { panel: "joint" | "upstands" | "edge" | "oil" | "rounded" }) {
  const d = useStore((s) => s.design);
  const set = useStore((s) => s.set);
  const id = useId();
  const tops = layout(d).tops;
  if (panel === "joint") {
    const n = corners(d.shape);
    return (
      <>
        <PanelHead title={n > 1 ? "Corner joints" : "Corner joint"} text="We cut the corner so the worktops meet in a tight, flat joint." />
        <Toggle title={n > 1 ? "Cut and prepare both joints" : "Cut and prepare the joint"} detail={pounds(n * FEES.joint)} on={d.cornerJoint} onChange={(cornerJoint) => set((x) => ({ ...x, cornerJoint }))} />
        <Note>Without this, your fitter cuts the joint on site.</Note>
      </>
    );
  }
  if (panel === "upstands") {
    const n = upstandLengths(d);
    return (
      <>
        <PanelHead title="Upstands" text="A low strip of matching wood that covers the gap at the wall." />
        <Toggle title="Add upstands along every wall" detail={`80 mm high · ${n} × 3 m · ${pounds(n * FEES.upstand3m)}`} on={d.upstands} onChange={(upstands) => set((x) => ({ ...x, upstands }))} />
        <Note>They come in 3 m lengths, for your fitter to trim.</Note>
      </>
    );
  }
  if (panel === "edge") {
    const m = tops.reduce((a, t) => a + openEdge(t), 0) / 1000;
    return (
      <>
        <PanelHead title="Edge profile" text="We shape every edge you can see and touch." />
        <div className="space-y-2.5">
          {(["square", "pencil", "round"] as EdgeProfile[]).map((e) => (
            <label key={e} className={`flex cursor-pointer items-center gap-3 rounded-lg px-3.5 py-3 has-focus-visible:outline-2 has-focus-visible:outline-leaf ${d.edge === e ? "border-2 border-leaf bg-leaf-soft font-semibold" : "border border-line-2 hover:border-ink-3"}`}>
              <input type="radio" name={id} className="size-[18px] accent-leaf" checked={d.edge === e} onChange={() => set((x) => ({ ...x, edge: e }))} />
              <span className="flex-1">{EDGE_LABEL[e]}</span>
              <span>{e === "square" ? "Included" : pounds(Math.round(m * FEES.edgePerMetre))}</span>
            </label>
          ))}
        </div>
        <Note>{m.toFixed(1)} m of edge at {pounds(FEES.edgePerMetre)} per metre.</Note>
      </>
    );
  }
  if (panel === "oil") {
    const m = tops.reduce((a, t) => a + t.length, 0) / 1000;
    return (
      <>
        <PanelHead title="Oiling" text="We oil your worktops before they leave the workshop." />
        <Toggle title="3 coats of oil on every worktop" detail={pounds(Math.round(m * FEES.oilPerMetre))} on={d.oil} onChange={(oil) => set((x) => ({ ...x, oil }))} />
        <Note>Solid wood needs oiling before use. Without this, you oil it yourself before fitting.</Note>
      </>
    );
  }
  const round = d.rounded;
  return (
    <>
      <PanelHead title="Rounded corners" text="Soften the open corners of your worktops." />
      <div className="space-y-2.5">
        {tops
          .filter((t) => openCorners(t) > 0)
          .map((t) => {
            const n = openCorners(t);
            return (
              <Toggle
                key={t.id}
                title={TOP_NAME[t.id]}
                detail={`${n} ${n === 1 ? "corner" : "corners"} · ${pounds(n * FEES.roundedCorner)}`}
                on={round.tops.includes(t.id)}
                onChange={(on) => set((x) => ({ ...x, rounded: { ...x.rounded, tops: on ? [...x.rounded.tops, t.id] : x.rounded.tops.filter((y) => y !== t.id) } }))}
              />
            );
          })}
      </div>
      <Fields>
        <Field label="Radius" value={round.radius} max={300} onChange={(r) => set((x) => ({ ...x, rounded: { ...x.rounded, radius: Math.max(10, r) } }))} />
        <div className="flex-1" />
      </Fields>
    </>
  );
}

export function FeaturesStep() {
  const panel = useStore((s) => s.panel);
  if (panel === "sink" || panel === "hob") return <CutoutPanel key={panel} what={panel} />;
  if (panel?.startsWith("hole-")) return <HolePanel key={panel} id={Number(panel.slice(5))} />;
  if (panel === "joint" || panel === "upstands" || panel === "edge" || panel === "oil" || panel === "rounded") return <SimplePanels panel={panel} />;
  return <FeatureList />;
}
