import { create } from "zustand";
import { newDesign, offcutDesign, offcutsOf, readDesign, singleDesign, slim, withOffcut, withoutCut, withFeature, withShape, type Design, type FeatureId, type Shape, type TopId } from "@/lib/design";
import { TOOL } from "@/lib/features";
import { topIds } from "@/lib/layout";
import { isJoined, planOf } from "@/lib/pricing";
import { issues, ready, topOf } from "@/lib/rules";

export type Step = "start" | "layout" | "material" | "measure" | "features" | "review";
export const STEPS: { id: Exclude<Step, "start">; label: string }[] = [
  { id: "layout", label: "Layout" },
  { id: "material", label: "Material" },
  { id: "measure", label: "Measurements" },
  { id: "features", label: "Features" },
  { id: "review", label: "Review" },
];
/** One worktop on its own has no kitchen to lay out. */
export const stepsFor = (d: Pick<Design, "shape">) => (d.shape === "single" ? STEPS.slice(1) : STEPS);

/** "cut" is the flat cutting drawing, on the Review step only. */
export type View = "3d" | "plan" | "close" | "cut";
export type Panel = FeatureId | "upstands" | null;

const KEY = "how-worktop-design";

interface State {
  design: Design;
  past: Design[];
  future: Design[];
  /** Set while dragging or typing, so the whole move is one undo. */
  held: Design | null;
  step: Step;
  furthest: number;
  view: View;
  panel: Panel;
  /** The design and its history as they were when the panel opened, so Cancel can go back. */
  before: { design: Design; past: Design[] } | null;
  /** True while the open feature shows its "See how it works" guide instead of its boxes. */
  guide: boolean;
  /** True once that guide has been closed again. */
  guideSeen: boolean;
  /** The worktop being measured or given features. */
  top: TopId;
  /** The offcut from that worktop being given features, or null for the worktop itself. */
  offcut: number | null;
  /** What was just added or removed, said for a moment. */
  said: { text: string; n: number } | null;
  /** Counts up to ask the camera to return to its starting place. */
  refit: number;
  zoom: { by: number; n: number };
  hasSaved: boolean;
  /** The feature picked out on the cutting drawing and in the list: "A:sink", or "A.1:sink" on an offcut. */
  pointed: string | null;
  set: (next: Design | ((d: Design) => Design)) => void;
  /** Changes the piece being worked on: the whole design, or one offcut seen as a worktop of its own. */
  edit: (next: Design | ((d: Design) => Design)) => void;
  hold: () => void;
  release: () => void;
  undo: () => void;
  redo: () => void;
  setShape: (s: Shape) => void;
  go: (s: Step) => void;
  look: (v: View) => void;
  /** Opens a feature on the picked worktop. `start` is the design with its first choices made. */
  open: (p: Exclude<Panel, null>, start?: Design) => void;
  showGuide: (on: boolean) => void;
  /** Closes the panel, keeping the changes or putting things back. */
  close: (keep: boolean) => void;
  pickTop: (t: TopId, offcut?: number | null) => void;
  /** Takes a feature off the piece being worked on. */
  remove: (id: FeatureId) => void;
  zoomBy: (n: number) => void;
  fit: () => void;
  startNew: () => void;
  /** One worktop, no kitchen. With a product, it goes straight to choosing the size. */
  startSingle: (product?: string) => void;
  load: (d: Design) => void;
  checkSaved: () => void;
}

const VIEW_FOR: Record<Step, View> = { start: "3d", layout: "3d", material: "3d", measure: "plan", features: "3d", review: "cut" };
const VIEW_OF: Record<Exclude<Panel, null>, View> = {
  cut: "plan",
  edge: "close",
  bevel: "close",
  oil: "3d",
  bar: "3d",
  ellipse: "plan",
  radius: "plan",
  hob: "close",
  sink: "close",
  holes: "close",
  joints: "close",
  irregular: "plan",
  angled: "plan",
  upstands: "3d",
};
const stepNo = (s: Step) => STEPS.findIndex((x) => x.id === s);

export function readSaved(): Design | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? readDesign(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
/** False when the browser will not let us save, for example in private browsing. */
export function save(d: Design): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(slim(d)));
    return true;
  } catch {
    return false;
  }
}

export const useStore = create<State>()((set, get) => {
  /** Keep the picked worktop valid for this design. */
  const tidy = (d: Design): Partial<State> => {
    const { top, offcut } = get();
    if (!topIds(d).includes(top)) return { top: "A", offcut: null };
    return { top, offcut: offcutsOf(d, top).some((o) => o.id === offcut) ? offcut : null };
  };
  const say = (text: string) => ({ said: { text, n: (get().said?.n ?? 0) + 1 } });
  return {
    design: newDesign(),
    past: [],
    future: [],
    held: null,
    step: "start",
    furthest: 0,
    view: "3d",
    panel: null,
    before: null,
    guide: false,
    guideSeen: false,
    top: "A",
    offcut: null,
    said: null,
    refit: 0,
    zoom: { by: 0, n: 0 },
    hasSaved: false,
    pointed: null,
    set: (next) => {
      const { design, past, held } = get();
      const d = typeof next === "function" ? next(design) : next;
      if (d === design) return;
      set({ design: d, ...(held ? {} : { past: [...past.slice(-60), design], future: [] }), ...tidy(d) });
    },
    edit: (next) => {
      const { design, top, offcut } = get();
      if (offcut === null) return get().set(next);
      const was = workOn(get());
      const now = typeof next === "function" ? next(was) : next;
      if (now !== was) get().set(withOffcut(design, top, offcut, now.features.A));
    },
    remove: (id) => {
      const { top, offcut } = get();
      if (id === "cut") get().set((d) => withoutCut(d, top));
      else get().edit((d) => withFeature(d, offcut === null ? top : "A", id, null));
      set({ ...say(`${TOOL[id].name} removed`), refit: get().refit + 1 });
    },
    hold: () => {
      if (!get().held) set({ held: get().design });
    },
    release: () => {
      const { held, design, past } = get();
      if (!held) return;
      set(held === design ? { held: null } : { held: null, past: [...past.slice(-60), held], future: [] });
    },
    undo: () => {
      const { past, design, future, before } = get();
      // Undoing past the moment a feature was opened means not wanting it.
      if (before && past.length <= before.past.length) return get().close(false);
      const d = past[past.length - 1];
      if (d) set({ design: d, past: past.slice(0, -1), future: [design, ...future], ...tidy(d) });
    },
    redo: () => {
      const { past, design, future } = get();
      const d = future[0];
      if (d) set({ design: d, past: [...past, design], future: future.slice(1), ...tidy(d) });
    },
    setShape: (shape) =>
      get().set((d) => withShape(d, shape)),
    go: (step) => {
      // Moving on keeps a feature that is finished, and drops one that is not.
      const { panel } = get();
      const d = workOn(get());
      const top = workTop(get());
      get().close(panel === "upstands" || (!!panel && ready(d.features[top], panel, isJoined(planOf(d, topOf(d, top)!))) && !issues(d).some((i) => (i.target === panel || panel === "cut") && i.top === top)));
      set({ step, offcut: null, pointed: null, view: VIEW_FOR[step], furthest: Math.max(get().furthest, stepNo(step)), refit: get().refit + 1 });
    },
    look: (view) => set({ view, refit: get().refit + 1 }),
    open: (panel, start) => {
      get().close(false);
      const { design, past, refit } = get();
      if (start) get().edit(start);
      set({ panel, guide: false, guideSeen: false, before: { design, past }, view: VIEW_OF[panel], refit: refit + 1 });
    },
    showGuide: (guide) => set({ guide, guideSeen: !guide }),
    close: (keep) => {
      if (!get().before) return;
      // Changing only how two boards join leaves nothing chosen for another worktop.
      const half = keep && get().panel === "joints" ? workOn(get()).features[workTop(get())].joints : null;
      if (half && !half.type && !half.note.trim()) get().edit((d) => withFeature(d, workTop(get()), "joints", null));
      const { before, design, refit, panel } = get();
      if (!before) return;
      const same = design === before.design;
      set({
        panel: null,
        before: null,
        guide: false,
        held: null,
        view: "3d",
        refit: refit + 1,
        ...(keep && !same && panel && panel !== "upstands" ? say(`${TOOL[panel].name} added`) : {}),
        ...(keep ? (same ? {} : { past: [...before.past, before.design], future: [] }) : { design: before.design, past: before.past, future: [], ...tidy(before.design) }),
      });
    },
    pickTop: (top, offcut = null) => set({ top, offcut }),
    zoomBy: (by) => set({ zoom: { by, n: get().zoom.n + 1 } }),
    fit: () => set({ refit: get().refit + 1 }),
    startNew: () => {
      set({ design: newDesign(), past: [], future: [], furthest: 0, top: "A", offcut: null, panel: null, before: null, guide: false });
      get().go("layout");
    },
    startSingle: (product) => {
      set({ design: singleDesign(product), past: [], future: [], furthest: 0, top: "A", offcut: null, panel: null, before: null, guide: false });
      get().go(product ? "measure" : "material");
    },
    load: (d) => {
      set({ design: d, past: [], future: [], furthest: 4, panel: null, before: null, guide: false, ...tidy(d) });
      get().go("review");
    },
    checkSaved: () => set({ hasSaved: readSaved() !== null }),
  };
});

let last: { design: Design; top: TopId; offcut: number; own: Design | null } | null = null;
type Work = Pick<State, "design" | "top" | "offcut">;
/** The piece being worked on: the whole design, or one offcut seen as a worktop of its own. */
export function workOn({ design, top, offcut }: Work): Design {
  if (offcut === null) return design;
  // The same answer for the same design, so nothing is drawn twice.
  if (last?.design !== design || last.top !== top || last.offcut !== offcut) last = { design, top, offcut, own: offcutDesign(design, top, offcut) };
  return last.own ?? design;
}
/** The worktop to change in it. An offcut is always "A". */
export const workTop = (s: Work): TopId => (s.offcut === null || !offcutsOf(s.design, s.top).some((o) => o.id === s.offcut) ? s.top : "A");

/** Picks out a feature on the drawing and in the list, or lets it go again. Then brings the other one into view. */
export function pointAt(piece: string, id: FeatureId, show: "list" | "drawing") {
  const key = `${piece}:${id}`;
  const { pointed, view, look } = useStore.getState();
  if (show === "drawing" && view !== "cut") look("cut");
  else if (pointed === key) return useStore.setState({ pointed: null });
  useStore.setState({ pointed: key });
  if (show === "list") document.getElementById(`line-${piece}-${id}`)?.scrollIntoView({ block: "nearest" });
}

/** The design as it would be ordered: without a feature that is still being filled in. */
export const settled = (s: Pick<State, "design" | "before">) => s.before?.design ?? s.design;

/** The design as a link. It travels after the #, so it is never sent to a server. */
export function toLink(d: Design) {
  const bytes = new TextEncoder().encode(JSON.stringify(slim(d)));
  const code = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
  return `${location.origin}${location.pathname}#d=${code.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}

export function fromLink(hash: string): Design | null {
  const m = /^#d=([A-Za-z0-9_-]{1,60000})$/.exec(hash);
  if (!m) return null;
  try {
    const raw = atob(m[1].replace(/-/g, "+").replace(/_/g, "/"));
    return readDesign(JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0)))));
  } catch {
    return null;
  }
}
