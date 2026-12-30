"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Button, Icon, LinkButton } from "@/components/ui";
import { isProduct, pounds } from "@/lib/catalogue";
import { layout } from "@/lib/layout";
import { cutTotal, featureLine, isJoined, joinPrice, ownerOf, planOf, quote } from "@/lib/pricing";
import { issues, needsJoin, ready, topOf, type Issue } from "@/lib/rules";
import { fromLink, save, settled, stepsFor, toLink, useStore, workOn, workTop, type View } from "@/store";
import { CuttingDrawing } from "./CuttingDrawing";
import { FallbackPlan } from "./FallbackPlan";
import { FeaturesStep } from "./steps/Features";
import { LayoutStep } from "./steps/Layout";
import { MaterialStep } from "./steps/Material";
import { MeasureStep } from "./steps/Measure";
import { ReviewStep } from "./steps/Review";
import { Start } from "./steps/Start";

const Scene = dynamic(() => import("./scene/Scene"), {
  ssr: false,
  loading: () => <p className="grid h-full place-items-center text-ink-2">Loading your design…</p>,
});

const query = "(max-width: 899px)";
const useSmall = () =>
  useSyncExternalStore(
    (cb) => {
      const m = matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => matchMedia(query).matches,
    () => false,
  );

let webgl: boolean | null = null;
const hasWebGL = () => {
  if (webgl === null) {
    try {
      const gl = document.createElement("canvas").getContext("webgl2");
      webgl = !!gl;
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
};
const never = () => () => {};

const here = () => ["localhost", "127.0.0.1"].includes(location.hostname);

type DialogId = "save" | "basket" | "quote" | null;

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title} className="m-auto w-[min(440px,calc(100vw-32px))] rounded-xl p-6 text-ink backdrop:bg-black/40">
      <div className="mb-3 flex items-start justify-between gap-3">
        <h2 className="text-xl font-semibold">{title}</h2>
        <button type="button" aria-label="Close" className="-m-2 grid size-11 place-items-center" onClick={() => ref.current?.close()}>
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function SaveDialog({ onClose }: { onClose: () => void }) {
  const d = useStore(settled);
  const [saved] = useState(() => save(d));
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const link = toLink(d);
  return (
    <Dialog title="Save and share" onClose={onClose}>
      <p>{saved ? "Your design is saved in this browser. Open it again from the start screen." : "This browser will not let us save your design, so keep the link below."}</p>
      <label className="mt-4 block font-semibold" htmlFor="share">
        Link to this design
      </label>
      <input id="share" readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="mt-1.5 h-12 w-full rounded-lg border border-line-2 px-3 text-base text-ink-2" />
      <Button
        className="mt-3 w-full"
        onClick={() =>
          navigator.clipboard.writeText(link).then(
            () => setCopied("yes"),
            () => setCopied("no"),
          )
        }
      >
        {copied === "yes" ? "Copied" : "Copy link"}
      </Button>
      <p role="status" className="mt-3 text-ink-2">
        {copied === "no" ? "We could not copy it. Select the link and copy it yourself." : here() ? "While it runs on this computer, the link only opens here." : "Anyone with this link can open the design."}
      </p>
    </Dialog>
  );
}

const VIEWS: { id: View; label: string }[] = [
  { id: "3d", label: "3D" },
  { id: "plan", label: "Plan" },
];
const float = "bg-white shadow-float";

/** Says what was just added or removed, then goes. */
function Said() {
  const said = useStore((s) => s.said);
  const [gone, setGone] = useState(0);
  useEffect(() => {
    if (!said) return;
    const t = setTimeout(() => setGone(said.n), 2600);
    return () => clearTimeout(t);
  }, [said]);
  const show = !!said && gone !== said.n;
  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 bottom-20 z-20 flex justify-center px-4 max-[899px]:bottom-7">
      {show && (
        <p className="flex items-center gap-2.5 rounded-lg bg-ink px-4 py-3 font-semibold text-white shadow-float">
          <span className="grid size-6 place-items-center rounded-full bg-leaf">
            <Icon name="check" size={14} />
          </span>
          {said.text}
        </p>
      )}
    </div>
  );
}

function Viewport({ small, no3d }: { small: boolean; no3d: boolean }) {
  const s = useStore();
  const [lost, setLost] = useState(false);
  const cutting = s.step === "review" && s.view === "cut";
  // Opening a sink or an edge moves the 3D view in close by itself, so it has no button of its own.
  const shown = s.view === "close" ? "3d" : s.view;
  const views = s.step === "review" ? [...VIEWS, { id: "cut" as const, label: small ? "Drawing" : "Cutting drawing" }] : VIEWS;
  if ((no3d || lost) && s.step === "review") return <CuttingDrawing />;
  if (no3d || lost)
    return (
      <div className="flex h-full flex-col p-4">
        <div className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2">
          <p>{lost ? "The 3D view stopped. Your design is safe." : "This browser cannot show 3D, so here is your plan. Everything else works."}</p>
          {lost && (
            <button type="button" className="min-h-11 shrink-0 font-semibold text-leaf hover:underline" onClick={() => setLost(false)}>
              Bring 3D back
            </button>
          )}
        </div>
        <div className="min-h-0 flex-1">
          <FallbackPlan />
        </div>
      </div>
    );
  return (
    <>
      {/* An open hand, and a closed one while dragging. Something that can be moved shows its own: see scene/Drag. */}
      <div className="absolute inset-0 cursor-(--over,grab) touch-none active:cursor-(--held,grabbing)">
        <Scene onLost={() => setLost(true)} />
      </div>
      {/* Over the 3D rather than in its place, so going back to 3D is instant. */}
      {cutting && (
        <div className="absolute inset-0 z-10">
          <CuttingDrawing />
        </div>
      )}
      <div role="group" aria-label="View" className={`absolute top-3 left-1/2 z-10 flex -translate-x-1/2 rounded-lg p-1 md:top-6 ${float}`}>
        {views.map((v) => (
          <button key={v.id} type="button" aria-pressed={shown === v.id} onClick={() => s.look(v.id)} className={`h-9 rounded-md px-3 text-sm font-semibold whitespace-nowrap md:h-10 md:px-4 ${shown === v.id ? "bg-brand text-white" : "text-ink-2 hover:text-ink"}`}>
            {v.label}
          </button>
        ))}
      </div>
      {/* Review has a fourth view, so a narrow window has no room for these as well. */}
      <div className={`absolute top-3 left-3 z-10 flex gap-2 md:top-6 md:left-6 ${s.step === "review" ? "max-[1100px]:hidden" : ""}`}>
        <Round label="Undo" icon="undo" onClick={s.undo} off={!s.past.length} />
        {!small && <Round label="Redo" icon="redo" onClick={s.redo} off={!s.future.length} />}
      </div>
      {!small && !cutting && (
        <div className="absolute right-6 bottom-6 z-10 flex gap-2">
          <Round label="Zoom out" icon="minus" onClick={() => s.zoomBy(-1)} />
          <Round label="Zoom in" icon="plus" onClick={() => s.zoomBy(1)} />
          <Round label="Fit to screen" icon="fit" onClick={s.fit} />
        </div>
      )}
    </>
  );
}

function Round({ label, icon, onClick, off }: { label: string; icon: "undo" | "redo" | "plus" | "minus" | "fit"; onClick: () => void; off?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={off} onClick={onClick} className={`grid size-11 place-items-center rounded-lg disabled:text-line-2 ${float}`}>
      <Icon name={icon} />
    </button>
  );
}

interface Footer {
  note: string;
  big: string;
  label: string;
  off?: boolean;
  act?: () => void;
  /** Also shows the live builder's Cancel button. */
  cancel?: () => void;
}
function useFooter(openBasket: () => void): Footer {
  const s = useStore();
  const d = s.design;
  const found = issues(d);
  const total = pounds(quote(d).total);
  const sizes = found.filter((i) => i.step === "measure");
  const cuts = found.filter((i) => i.step === "features");
  const joins = needsJoin(d);
  const n = layout(d).tops.length;
  const fix = (i: Issue) => {
    s.pickTop(i.top, i.offcut);
    s.open(i.target!);
  };

  if (s.step === "layout") return { note: "Your layout", big: `${n} ${n === 1 ? "worktop" : "worktops"}`, label: "Choose material", act: () => s.go("material") };
  if (s.step === "material")
    return sizes.some((i) => i.noBoard)
      ? { note: "Next, change a size or the thickness", big: "", label: "Add measurements", act: () => s.go("measure") }
      : { note: d.shape === "single" ? "Total so far, inc. VAT" : "Estimate for this layout, inc. VAT", big: total, label: d.shape === "single" ? "Choose the size" : "Add measurements", act: () => s.go("measure") };
  if (s.step === "measure") {
    if (sizes.length) return { note: "Fix the size to carry on", big: "", label: "Add features", off: true };
    if (joins.length)
      return { note: "Total with the joint, inc. VAT", big: total, label: "Join and carry on", act: () => { s.set((x) => ({ ...x, joinOk: [...new Set([...x.joinOk, ...joins.map((j) => j.top)])] })); s.go("features"); } };
    return { note: "Total so far, inc. VAT", big: total, label: "Add features", act: () => s.go("features") };
  }
  if (s.step === "features") {
    if (s.panel === "upstands") return { note: "Total so far, inc. VAT", big: total, label: "Done", act: () => s.close(true), cancel: () => s.close(false) };
    if (s.panel) {
      const { panel, offcut } = s;
      const own = workOn(s);
      const top = workTop(s);
      if (s.guide) return { note: "", big: "", label: "Back to your feature", act: () => s.showGuide(false) };
      // A cut must not spoil anything already on the worktop or its offcuts, as on live.
      const wrong = panel === "cut" ? sizes.length > 0 || cuts.some((i) => i.top === top || i.top === ownerOf(planOf(d, topOf(d, s.top)!), s.top)) : issues(own).some((i) => i.target === panel && i.top === top && i.offcut === undefined);
      const t = topOf(own, top)!;
      const line = featureLine(own, t, panel);
      // Nothing to add until the size is different.
      const same = panel === "cut" && !line && JSON.stringify(d.sizes) === JSON.stringify(s.before?.design.sizes);
      const joined = isJoined(planOf(own, t));
      const ok = ready(own.features[top], panel, joined) && !wrong && !same;
      const adds = panel === "cut" ? cutTotal(d, t) : (line?.price ?? 0) + (panel === "joints" && joined ? joinPrice(own, top) : 0);
      if (panel === "joints" && joined) return { note: "Joints in your total", big: pounds(adds), label: "Save joints", off: !ok, act: () => s.close(true), cancel: () => s.close(false) };
      return { note: "Adds to your total", big: pounds(adds), label: offcut === null ? "Add feature to worktop" : "Add to Offcut", off: !ok, act: () => s.close(true), cancel: () => s.close(false) };
    }
    if (cuts.length) return { note: "One feature needs moving", big: total, label: "Show me", act: () => fix(cuts[0]) };
    return { note: "Total inc. VAT", big: total, label: "Continue Order Summary", act: () => s.go("review") };
  }
  if (found.length || joins.length)
    return { note: "Something needs fixing first", big: total, label: "Show me", act: () => { if (sizes.length || joins.length) s.go("measure"); else { s.go("features"); fix(cuts[0]); } } };
  return { note: "Total for all worktops (Incl. Tax Excl. Shipping)", big: total, label: "Finalise and Add to basket", act: openBasket };
}

export function Builder() {
  const s = useStore();
  const small = useSmall();
  const canDraw = useSyncExternalStore(never, hasWebGL, () => true);
  const [dialog, setDialog] = useState<DialogId>(null);
  const [folded, setFolded] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const footer = useFooter(() => setDialog("basket"));
  const { load, startSingle } = s;

  useEffect(() => {
    // A product page can open the builder on one worktop: /?product=oak-worktop
    const asked = new URLSearchParams(location.search).get("product");
    if (asked && !fromLink(location.hash)) {
      history.replaceState(null, "", location.pathname);
      startSingle(isProduct(asked) ? asked : undefined);
    }
    const open = () => {
      const d = fromLink(location.hash);
      if (!d) return;
      history.replaceState(null, "", location.pathname);
      load(d);
    };
    open();
    addEventListener("hashchange", open);
    return () => removeEventListener("hashchange", open);
  }, [load, startSingle]);
  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
  }, [s.step, s.panel, s.guide]);

  const steps = stepsFor(s.design);
  const at = steps.findIndex((x) => x.id === s.step);
  // Counted along every step, including any this design skips.
  const skipped = 5 - steps.length;
  const home = () => {
    s.close(false);
    useStore.setState({ step: "start" });
  };
  const back = () => (s.guide ? s.showGuide(false) : s.panel ? s.close(false) : at <= 0 ? home() : s.go(steps[at - 1].id));

  const header = (
    <header className="flex h-[60px] shrink-0 items-center justify-between gap-4 border-b border-line bg-white px-4 md:h-[72px] md:px-8">
      {small && at >= 0 ? (
        <button type="button" onClick={back} aria-label="Back" className="-ml-2 grid size-11 place-items-center">
          <Icon name="back" />
        </button>
      ) : (
        <button type="button" onClick={home} aria-label="House of Worktops, back to the start">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" className="h-9 w-auto md:h-11" />
        </button>
      )}
      {!small && <span className="mr-auto rounded bg-fill px-2 py-1 text-xs whitespace-nowrap text-ink-2 max-[1100px]:hidden">Prototype, not for orders</span>}
      {!small && <span className="mr-auto rounded bg-fill px-2 py-1 text-xs text-ink-2 min-[1101px]:hidden">Prototype</span>}
      {at >= 0 &&
        (small ? (
          <p className="text-center leading-tight font-semibold">
            Step {at + 1} of {steps.length}: {steps[at].label}
            <span className="block text-[11px] font-normal text-ink-2">Prototype, not for orders</span>
          </p>
        ) : (
          <nav aria-label="Steps">
            <ol className="flex gap-1 lg:gap-3">
              {steps.map((x, i) => (
                <li key={x.id}>
                  <button type="button" disabled={i + skipped > s.furthest} aria-current={i === at ? "step" : undefined} onClick={() => s.go(x.id)} className={`flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm ${i === at ? "font-semibold" : "text-ink-2 enabled:hover:text-ink disabled:text-ink-3"}`}>
                    <span className={`grid size-6 place-items-center rounded-full text-xs font-semibold ${i === at ? "bg-brand text-white" : i < at ? "bg-leaf-soft text-leaf" : "bg-fill"}`}>{i < at ? <Icon name="check" size={14} /> : i + 1}</span>
                    {x.label}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        ))}
      {at >= 0 ? (
        <button type="button" onClick={() => setDialog("save")} aria-label="Save design" className="-mr-2 flex min-h-11 items-center gap-2 px-2 font-semibold">
          <Icon name="save" /> {!small && "Save"}
        </button>
      ) : (
        small && <span className="text-xs text-ink-2">Prototype, not for orders</span>
      )}
    </header>
  );

  const step = {
    start: null,
    layout: <LayoutStep />,
    material: <MaterialStep />,
    measure: <MeasureStep small={small} />,
    features: <FeaturesStep />,
    review: <ReviewStep onSave={() => setDialog("save")} onQuote={() => setDialog("quote")} />,
  }[s.step];

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      {header}
      {s.step === "start" ? (
        <Start />
      ) : (
        <main className="flex min-h-0 flex-1 flex-col min-[900px]:flex-row">
          {small && (
            <div aria-hidden className="grid shrink-0 auto-cols-fr grid-flow-col gap-1 bg-white px-4 py-2">
              {steps.map((x, i) => (
                <span key={x.id} className={`h-1 rounded-full ${i <= at ? "bg-leaf" : "bg-fill"}`} />
              ))}
            </div>
          )}
          <section aria-label="Your design" className={`relative min-h-0 bg-room ${small ? (folded ? "flex-1" : "h-[42%] shrink-0") : "min-w-0 flex-1"}`}>
            <Viewport small={small} no3d={!canDraw} />
            <Said />
          </section>
          <section aria-label="Your choices" className={`flex min-h-0 flex-col bg-white ${small ? `z-20 -mt-4 rounded-t-2xl shadow-float ${folded ? "" : "flex-1"}` : "w-[440px] shrink-0 border-l border-line"}`}>
            {small && (
              <button type="button" aria-expanded={!folded} aria-label={folded ? "Show the options" : "Hide the options"} onClick={() => setFolded(!folded)} className="grid h-7 w-full shrink-0 place-items-center">
                <span className="h-1 w-10 rounded-full bg-line-2" />
              </button>
            )}
            {!(small && folded) && (
              <div ref={scroller} className="relative flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 pt-1 pb-5 min-[900px]:p-7">
                {step}
              </div>
            )}
            <footer className={`shrink-0 border-t border-line px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] min-[900px]:px-7 ${footer.cancel || footer.label.length > 18 ? "space-y-2.5 min-[900px]:pb-5" : "flex items-center justify-between gap-3 min-[900px]:min-h-28"}`}>
              <div aria-live="polite" className={footer.cancel || footer.label.length > 18 ? "flex items-center justify-between gap-3" : "min-w-0"}>
                <p className="text-xs leading-snug text-ink-2">{footer.note}</p>
                {footer.big && <p className="text-xl leading-tight font-semibold min-[900px]:text-2xl">{footer.big}</p>}
              </div>
              {footer.cancel ? (
                <div className="grid grid-cols-[2fr_3fr] gap-3">
                  <Button kind="secondary" onClick={footer.cancel}>
                    Cancel
                  </Button>
                  <Button disabled={footer.off} onClick={footer.act} className="px-2!">
                    {footer.label}
                  </Button>
                </div>
              ) : (
                <Button disabled={footer.off} onClick={footer.act} className={footer.label.length > 18 ? "w-full" : ""}>
                  {footer.label}
                </Button>
              )}
            </footer>
          </section>
        </main>
      )}
      {dialog === "save" && <SaveDialog onClose={() => setDialog(null)} />}
      {(dialog === "basket" || dialog === "quote") && (
        <Dialog title={dialog === "basket" ? "The basket is not connected yet" : "Quotes are not connected yet"} onClose={() => setDialog(null)}>
          <p>
            This is a prototype, so nothing is {dialog === "basket" ? "ordered" : "sent"}. On the live site, {dialog === "basket" ? "this adds your worktops to the basket, and we send you a drawing to approve before cutting." : "this sends your design to the House of Worktops team."}
          </p>
          <LinkButton className="mt-3" onClick={() => setDialog("save")}>
            Save this design instead
          </LinkButton>
        </Dialog>
      )}
    </div>
  );
}
