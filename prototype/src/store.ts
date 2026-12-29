import { create } from "zustand";
import { newDesign, readDesign, defaultSizes, type Design, type Shape, type TopId } from "@/lib/design";
import { topIds } from "@/lib/layout";
import type { Target } from "@/lib/rules";

export type Step = "start" | "layout" | "material" | "measure" | "features" | "review";
export const STEPS: { id: Exclude<Step, "start">; label: string }[] = [
  { id: "layout", label: "Layout" },
  { id: "material", label: "Material" },
  { id: "measure", label: "Measurements" },
  { id: "features", label: "Features" },
  { id: "review", label: "Review" },
];
export type View = "3d" | "plan" | "close";
export type Panel = Target | "joint" | "upstands" | "edge" | "oil" | "rounded" | "new-hole" | null;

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
  showUnits: boolean;
  panel: Panel;
  top: TopId;
  /** Counts up to ask the camera to return to its starting place. */
  refit: number;
  zoom: { by: number; n: number };
  hasSaved: boolean;
  set: (next: Design | ((d: Design) => Design)) => void;
  hold: () => void;
  release: () => void;
  undo: () => void;
  redo: () => void;
  setShape: (s: Shape) => void;
  go: (s: Step) => void;
  look: (v: View) => void;
  open: (p: Panel) => void;
  pickTop: (t: TopId) => void;
  toggleUnits: () => void;
  zoomBy: (n: number) => void;
  fit: () => void;
  startNew: () => void;
  load: (d: Design) => void;
  checkSaved: () => void;
}

const VIEW_FOR: Record<Step, View> = { start: "3d", layout: "3d", material: "3d", measure: "plan", features: "3d", review: "3d" };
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
    localStorage.setItem(KEY, JSON.stringify(d));
    return true;
  } catch {
    return false;
  }
}

export const useStore = create<State>()((set, get) => {
  /** Keep the picked worktop and the open panel valid for this design. */
  const tidy = (d: Design): Partial<State> => {
    const { top, panel } = get();
    const gone =
      (panel === "sink" && !d.sink) ||
      (panel === "hob" && !d.hob) ||
      (typeof panel === "string" && panel.startsWith("hole-") && !d.holes.some((h) => `hole-${h.id}` === panel));
    return { top: topIds(d).includes(top) ? top : "A", ...(gone ? { panel: null } : {}) };
  };
  return {
    design: newDesign(),
    past: [],
    future: [],
    held: null,
    step: "start",
    furthest: 0,
    view: "3d",
    showUnits: true,
    panel: null,
    top: "A",
    refit: 0,
    zoom: { by: 0, n: 0 },
    hasSaved: false,
    set: (next) => {
      const { design, past, held } = get();
      const d = typeof next === "function" ? next(design) : next;
      if (d === design) return;
      set({ design: d, ...(held ? {} : { past: [...past.slice(-60), design], future: [] }), ...tidy(d) });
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
      const { past, design, future } = get();
      const d = past[past.length - 1];
      if (d) set({ design: d, past: past.slice(0, -1), future: [design, ...future], ...tidy(d) });
    },
    redo: () => {
      const { past, design, future } = get();
      const d = future[0];
      if (d) set({ design: d, past: [...past, design], future: future.slice(1), ...tidy(d) });
    },
    setShape: (shape) =>
      get().set((d) =>
        d.shape === shape
          ? d
          : {
              ...d,
              shape,
              island: d.island && shape !== "galley",
              sizes: d.sized ? d.sizes : defaultSizes(shape),
              islandAt: null,
              joinOk: [],
            },
      ),
    go: (step) =>
      set({ step, view: VIEW_FOR[step], panel: null, furthest: Math.max(get().furthest, stepNo(step)), refit: get().refit + 1 }),
    look: (view) => set({ view, refit: get().refit + 1 }),
    open: (panel) => {
      const placing = panel === "sink" || panel === "hob" || !!panel?.startsWith("hole-");
      set({ panel, view: placing ? "close" : "3d", refit: get().refit + 1 });
    },
    pickTop: (top) => set({ top }),
    toggleUnits: () => set({ showUnits: !get().showUnits }),
    zoomBy: (by) => set({ zoom: { by, n: get().zoom.n + 1 } }),
    fit: () => set({ refit: get().refit + 1 }),
    startNew: () => {
      set({ design: newDesign(), past: [], future: [], furthest: 0, top: "A" });
      get().go("layout");
    },
    load: (d) => {
      set({ design: d, past: [], future: [], furthest: 4, ...tidy(d) });
      get().go("review");
    },
    checkSaved: () => set({ hasSaved: readSaved() !== null }),
  };
});

/** The design as a link. It travels after the #, so it is never sent to a server. */
export const toLink = (d: Design) =>
  `${location.origin}${location.pathname}#d=${btoa(JSON.stringify(d)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;

export function fromLink(hash: string): Design | null {
  const m = /^#d=([A-Za-z0-9_-]{1,8000})$/.exec(hash);
  if (!m) return null;
  try {
    return readDesign(JSON.parse(atob(m[1].replace(/-/g, "+").replace(/_/g, "/"))));
  } catch {
    return null;
  }
}
