import { describe, expect, it } from "vitest";
import { FEES, sizeName } from "./catalogue";
import { newDesign, defaultSizes, readDesign, slim, withFeature, HOB_SIZE, type Design, type FeatureId, type Features, type Hob, type Shape, type Sink, type TopId } from "./design";
import { EDGES, SERIES } from "./features";
import { at, finishedLength, islandClearance, layout, toLocal } from "./layout";
import { outline } from "./outline";
import { bestSaving, cutTotal, featureLine, planTop, quote, upstandsFor } from "./pricing";
import { issues, nearestLeft, needsJoin, place, ready, roomFor, topOf } from "./rules";

const note = "";
const withSink = (d: Design, top: TopId = "A", p: Partial<Sink> = {}): Design => {
  const spot = place(d, top, "sink", { w: p.w ?? 500, d: p.d ?? 400, front: 85 })!;
  return withFeature(d, top, "sink", { ...spot, later: false, own: true, fit: "under", series: null, model: null, radius: 15, tap: null, grooveLeft: null, grooveRight: null, note, ...p });
};
const withHob = (d: Design, top: TopId = "B", p: Partial<Hob> = {}): Design => withFeature(d, top, "hob", { ...place(d, top, "hob", HOB_SIZE)!, later: false, note, ...p });
const size = (d: Design, id: TopId, length: number, depth = d.sizes[id].depth): Design => ({ ...d, sizes: { ...d.sizes, [id]: { length, depth } } });
const joined = (d: Design) =>
  withFeature(withFeature(d, "A", "joints", { type: "standard", spots: ["bottom-left"], note }), "B", "joints", { type: "standard", spots: ["middle-right"], note });

/** Just an island, the size of the board used to read prices off the live builder. */
const live = (): Design => size({ ...newDesign(), shape: "straight" }, "I", 2000, 1240);
const on = <K extends FeatureId>(id: K, f: Features[K], d = live()) => {
  const next = withFeature(d, "I", id, f);
  return { d: next, line: featureLine(next, topOf(next, "I")!, id)!, titles: issues(next).filter((i) => i.top === "I").map((i) => i.title) };
};
const box = { left: 300, back: 60, w: 560, d: 490, later: false, note };

describe("the same prices and wording as the live builder, on 2M x 1240 x 40mm", () => {
  it("names boards the same way", () => {
    expect(sizeName(2000, 1240, 40)).toBe("2M x 1240 x 40mm");
    expect(sizeName(1500, 620, 27)).toBe("1.5M x 620 x 27mm");
  });
  it("cut to size", () => {
    const cut = (l: number, w: number) => featureLine(size(live(), "I", l, w), topOf(size(live(), "I", l, w), "I")!, "cut");
    // 1,900 x 1,100 has to come from this board, so it needs both cuts.
    expect(cut(1900, 1100)).toMatchObject({ price: 3045, detail: "1900 × 1100mm" });
    expect(cut(1900, 1240)).toMatchObject({ price: 1795 });
    expect(cut(2000, 1240)).toBeNull();
  });
  it("custom offcuts cost one more cut each", () => {
    const d = withFeature(size(live(), "I", 1900, 1100), "I", "cut", { keep: true, custom: [{ id: 1, length: 96, width: 1240 }], note });
    // Listed as a piece of its own, as on live. The panel shows both together.
    expect(featureLine(d, topOf(d, "I")!, "cut")!.price).toBe(3045);
    expect(cutTotal(d, topOf(d, "I")!)).toBe(4295);
  });
  it("edge profile", () => {
    expect(on("edge", { profile: "pencil-top", sides: ["face"], note }).line.price).toBe(1900);
    expect(on("edge", { profile: "pencil-top", sides: ["left", "face"], note }).line).toMatchObject({ price: 3078, detail: "Single Pencil Top R3mm · Sides: Face, Left" });
  });
  it("oiling", () => {
    expect(on("oil", { coats: 3, note }).line).toMatchObject({ price: 5040, detail: "3-Coat Oiling" });
    expect(on("oil", { coats: 5, note }).line.price).toBe(7200);
  });
  it("T-bar", () => {
    expect(([1, 2, 3] as const).map((brackets) => on("bar", { brackets, note }).line.price)).toEqual([6500, 9500, 11500]);
    // Read off live at each width on 29 December 2026.
    const at = (width: number) => ([1, 2, 3] as const).map((brackets) => on("bar", { brackets, note }, size(live(), "I", 2000, width)).line.price);
    expect([at(620), at(720), at(930)]).toEqual([[4000, 6500, 7600], [4500, 6800, 7800], [5500, 7500, 9500]]);
  });
  it("ellipse ends", () => {
    expect(on("ellipse", { ends: ["left"], depth: 300, later: false, note }).line).toMatchObject({ price: 5950, detail: "Size: 300mm depth | Position: Left" });
    expect(on("ellipse", { ends: ["left", "right"], depth: 300, later: false, note }).line.price).toBe(11900);
    for (const depth of [50, 621]) expect(on("ellipse", { ends: ["left"], depth, later: false, note }).titles).toEqual(["Ellipse end: depth must be between 100mm and 620mm (half the width)"]);
  });
  it("radius corners", () => {
    const r = (n: number) => on("radius", { corners: ["face-left"], same: true, r: { "face-left": n }, later: false, note });
    expect(r(80).line).toMatchObject({ price: 2500, detail: "Size: R80mm | Position: Face Left" });
    expect(r(3).titles).toEqual(["Radius corner: radius must be between 5mm and 620mm (half the width)"]);
    const both = withFeature(r(80).d, "I", "ellipse", { ends: ["left"], depth: 200, later: false, note });
    expect(issues(both).map((i) => i.title)).toContain("Ellipse end and radius corner can't both be applied to the left end");
  });
  it("hob cutout", () => {
    expect(on("hob", { ...box, left: 1250 }).line).toMatchObject({ price: 6500, detail: "Size: 560 × 490mm | Position: 1250mm from left, 60mm from back" });
    expect(on("hob", box).titles).toEqual([]);
    expect(on("hob", { ...box, left: 99 }).titles).toEqual(["Hob cutout: must sit at least 100mm from the left edge"]);
    expect(on("hob", { ...box, left: 1400 }).titles).toEqual(["Hob cutout: move it left or reduce its length to keep 100mm clearance from the right edge"]);
    expect(on("hob", { ...box, back: 20 }).titles).toEqual(["Hob cutout: must sit at least 50mm from the top edge"]);
    expect(on("hob", { ...box, back: 900 }).titles).toEqual(["Hob cutout: move it up or reduce its width to keep 50mm clearance from the bottom edge"]);
    expect(on("hob", { ...box, w: 40 }).titles).toEqual(["Hob cutout: length must be at least 50mm"]);
    expect(on("hob", { ...box, left: 0, later: true })).toMatchObject({ titles: [], line: { price: 6500, detail: "Hob cut measurements to be confirmed before fabrication" } });
  });
  it("sink cutout, with a sink from the collection and every addon", () => {
    const me500 = SERIES.micro.models[2];
    const s: Sink = { left: 700, back: 100, w: me500.w, d: me500.d, later: false, own: false, fit: "under", series: "micro", model: "me500", radius: 15, tap: { center: true, later: false, left: 0, back: 0, dia: 35 }, grooveLeft: 400, grooveRight: 400, note };
    const { line, titles } = on("sink", s);
    expect(titles).toEqual([]);
    expect(line).toMatchObject({
      price: 26650,
      detail:
        "Type: Undermount | Model: Sink ME500 | Size: 500 × 400 × 215mm | Position: 700mm from left, 100mm from back | Corner radius: R15mm | Addons: Tap hole (35mm, centred on sink), Drainage groove left: 400mm, Drainage groove right: 400mm",
    });
    expect(on("sink", { ...s, left: 300 }).titles).toEqual(["Sink drainage groove (left): reposition the sink or shorten the groove to keep 100mm clearance from the left edge"]);
    expect(on("sink", { ...s, tap: { ...s.tap!, dia: 0 } }).titles).toEqual(["Sink tap hole: diameter must be between 20mm and 100mm"]);
    expect(on("sink", { ...s, fit: "belfast" }).line.detail).toContain("700mm from left, 840mm from back");
  });
  it("tap and cable holes", () => {
    const h = (p: object) => on("holes", { items: [{ id: 1, left: 500, back: 80, dia: 35, later: false, ...p }], note });
    expect(h({}).line).toMatchObject({ price: 1600, detail: "Type: Hole 1 | Diameter: 35mm | Position: 500mm from left, 80mm from back" });
    expect(h({ back: 5 }).titles).toEqual(["Hole 1: must sit at least 10mm from the edge"]);
    expect(h({ back: 12 }).titles).toEqual(["Hole 1: move it or reduce the diameter so it stays within the piece's width"]);
    expect(h({ back: 20 }).titles).toEqual([]);
    expect(h({ dia: 150 }).titles).toEqual(["Hole 1: diameter must be between 20mm and 100mm"]);
  });
  it("butt joints", () => {
    const j = (type: "standard" | "cookie" | "combo") => on("joints", { type, spots: ["middle-right"], note }).line;
    expect(j("standard")).toMatchObject({ price: 3700, detail: "Type: Butt joint | Position: Middle Right" });
    expect([j("cookie").price, j("combo").price]).toEqual([3000, 5800]);
  });
  it("irregular cuts", () => {
    const c = (p: object) => on("irregular", { items: [{ id: 1, shape: "rectangle", left: 200, back: 300, w: 60, d: 30, r: 50, later: false, ...p }], note });
    expect(c({}).line).toMatchObject({ price: 4800, detail: "Type: Rectangle | Size: 60 × 30mm | Position: 200mm from left, 300mm from back" });
    expect(c({ shape: "circle", r: 200, left: 1000, back: 500 }).line.detail).toBe("Type: Circle | Radius: 200mm | Position: 1000mm from left, 500mm from back");
    expect(c({ w: 10 }).titles).toEqual(["Cut-out 1: length and width must be at least 22mm"]);
  });
  it("angled cuts", () => {
    expect(on("angled", { items: [{ id: 1, edge: "right", corner: "back-right", depth: 60, later: false }], note }).line).toMatchObject({ price: 4500, detail: "Size: 60mm taper | Position: Back Right" });
  });
  it("charges the first cut price on every worktop", () => {
    const d = size(newDesign(), "I", 1400, 930);
    const cuts = quote(d).groups.flatMap((g) => g.lines.filter((l) => l.id === "cut").map((l) => l.price));
    expect(cuts).toEqual([FEES.firstCut, FEES.firstCut]);
  });
});

describe("the example kitchen", () => {
  const d = newDesign();
  it("boards only", () => expect(quote(d).boards).toBe(77425));
  it("measurements", () => expect(quote(d).total).toBe(79220));
  const features = joined(withHob(d));
  it("hob and corner joint", () => expect(quote(features).total).toBe(93120));
  it("own sink with a tap hole", () => {
    const tap = { center: true, later: false, left: 0, back: 0, dia: 35 };
    expect(quote(withSink(features, "A", { tap })).total).toBe(100970);
    const q = quote({ ...withSink(features, "A", { tap }), upstands: true });
    expect(q.total).toBe(109970);
    expect(q.offcuts[0]).toEqual({ length: 216, width: 620, top: "B" });
  });
  it("a 4,600 mm worktop without an island", () => {
    const long = { ...size(d, "A", 4605), island: false };
    const q = quote(long);
    expect(q.total).toBe(80115);
    const p = q.plans.A!;
    expect(p.ok && p.pieces.map((x) => x.length)).toEqual([3000, 1600]);
    expect(needsJoin(long)[0]).toMatchObject({ over: 600, longest: 4000 });
    expect(needsJoin({ ...long, joinOk: ["A"] })).toHaveLength(0);
  });
});

describe("finished sizes", () => {
  const d = newDesign();
  it("takes the wall gap and worktop A off", () => {
    expect(finishedLength(d, "A")).toBe(3000);
    expect(finishedLength(d, "B")).toBe(1780);
    expect(finishedLength(d, "I")).toBe(1500);
  });
  it("leaves a gap at both walls in a U", () => {
    const u = { shape: "u" as Shape, sizes: defaultSizes("u") };
    expect(finishedLength(u, "A")).toBe(4000);
  });
});

describe("layouts", () => {
  for (const shape of ["straight", "l-left", "l-right", "u", "galley"] as Shape[]) {
    const d: Design = { ...newDesign(), shape, sizes: defaultSizes(shape) };
    it(`${shape}: worktops do not overlap and stay in the room`, () => {
      const l = layout(d);
      const boxes = l.tops.map((t) => {
        const a = at(t, 0, 0);
        const b = at(t, t.length, t.depth);
        return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z) };
      });
      boxes.forEach((a, i) => {
        expect(a.x0).toBeGreaterThanOrEqual(l.room.x0);
        expect(a.x1).toBeLessThanOrEqual(l.room.x1);
        expect(a.z1).toBeLessThanOrEqual(l.room.z1);
        boxes.slice(i + 1).forEach((b) => {
          const over = a.x0 < b.x1 - 0.01 && b.x0 < a.x1 - 0.01 && a.z0 < b.z1 - 0.01 && b.z0 < a.z1 - 0.01;
          expect(over).toBe(false);
        });
      });
      for (const t of l.tops) {
        const p = at(t, 123, 45);
        const back = toLocal(t, p.x, p.z);
        expect(back.u).toBeCloseTo(123);
        expect(back.v).toBeCloseTo(45);
      }
      const gap = islandClearance(l);
      if (gap !== null) expect(gap).toBeGreaterThan(800);
    });
    it(`${shape}: starts with no problems, and takes a sink and a hob`, () => {
      expect(issues(d)).toEqual([]);
      const full = withHob(withSink(d, "A"), shape === "straight" ? "I" : "B");
      expect(issues(full)).toEqual([]);
    });
  }
  it("counts upstands in 3 m lengths", () => {
    expect(upstandsFor(newDesign())[0].count).toBe(2);
    expect(upstandsFor({ ...newDesign(), shape: "u", sizes: defaultSizes("u") })[0].count).toBe(4);
  });
});

describe("rules live does not have, because it does not know the kitchen", () => {
  const d = newDesign();
  it("keeps clear of the corner, where worktop B meets the front of A", () => {
    expect(issues(withSink(d, "A", { left: 670 }))).toEqual([]);
    const [i] = issues(withSink(d, "A", { left: 669 }));
    expect(i.title).toBe("Sink cutout: must sit at least 50mm from the corner joint");
    expect(i.fix!.design.features.A.sink!.left).toBe(670);
  });
  it("offers a fix that works", () => {
    for (const bad of [withSink(d, "A", { back: 10 }), withSink(d, "A", { back: 200 }), withHob(d, "B", { left: 0 }), withHob(d, "B", { back: 125 })]) {
      const [i] = issues(bad);
      expect(issues(i.fix!.design)).toEqual([]);
    }
  });
  it("keeps the sink and hob apart", () => {
    const both = withHob(withSink(d, "A", { left: 1000 }), "A", { left: 1500 });
    const found = issues(both);
    expect(found.length).toBeGreaterThan(0);
    expect(issues(found[0].fix!.design)).toEqual([]);
    expect(issues(withHob(withSink(d, "A", { left: 1000 }), "A", { left: 1400 }))[0].title).toBe("Hob cutout overlaps sink cutout, move them further apart");
  });
  it("keeps cut-outs off an in-line joint", () => {
    const [i] = issues(withSink(size(d, "A", 4605), "A", { left: 2800 }));
    expect(i.title).toBe("Sink cutout: must sit at least 50mm from the joint");
    expect(issues(i.fix!.design)).toEqual([]);
  });
  it("keeps holes out of the sink", () => {
    const s = withSink(d, "A", { left: 1000 });
    expect(issues(withFeature(s, "A", "holes", { items: [{ id: 1, left: 1200, back: 300, dia: 35, later: false }], note })).map((i) => i.title)).toEqual(["Hole 1 overlaps sink cutout, move them further apart"]);
  });
  it("says when nothing fits", () => {
    const top = topOf(size(d, "I", 500), "I")!;
    expect(nearestLeft(roomFor(d, top, "sink"), 500, 0)).toBeNull();
  });
  it("ignores features on a worktop that was removed, and keeps them for later", () => {
    const s = withHob(d, "I");
    const gone = { ...s, island: false };
    expect(issues(gone)).toEqual([]);
    expect(quote(gone).groups.map((g) => g.id)).not.toContain("I");
    expect(gone.features.I.hob).not.toBeNull();
  });
  it("only lets a finished feature be added", () => {
    const f = (x: Partial<Features>) => ({ ...d.features.A, ...x });
    expect(ready(f({ edge: { profile: "pencil-top", sides: [], note } }), "edge")).toBe(false);
    expect(ready(f({ edge: { profile: "pencil-top", sides: ["face"], note } }), "edge")).toBe(true);
    expect(ready(f({ radius: { corners: ["face-left"], same: true, r: {}, later: false, note } }), "radius")).toBe(false);
    expect(ready(f({ radius: { corners: ["face-left"], same: true, r: {}, later: true, note } }), "radius")).toBe(true);
    expect(ready(f({ angled: { items: [{ id: 1, edge: "left", corner: "back-left", depth: 0, later: false }], note } }), "angled")).toBe(false);
  });
  it("has no 20 mm board for a 930 mm island", () => {
    const [i] = issues({ ...d, thickness: 20 });
    expect(i).toMatchObject({ top: "I", field: "depth" });
    expect(issues(i.fix!.design)).toEqual([]);
  });
  it("needs room to stand inside a U", () => {
    const u: Design = { ...newDesign(), shape: "u", sizes: { ...defaultSizes("u"), A: { length: 1510, depth: 620 } } };
    const [i] = issues(u);
    expect(i).toMatchObject({ top: "A", field: "length", title: "There is no room to stand in this U" });
    const wider = i.fix!.design;
    expect(wider.sizes.A.length).toBe(1840);
    // The island still does not fit, and taking it off settles it.
    const [island] = issues(wider);
    expect(island).toMatchObject({ top: "I", title: "The island runs into another worktop" });
    expect(issues(island.fix!.design)).toEqual([]);
  });
  it("needs worktop A to carry on past the corner", () => {
    expect(issues(size(d, "A", 919))[0].title).toBe("Worktop A is too short for a corner");
  });
  it("moves an island that a longer worktop runs into", () => {
    const [i] = issues({ ...d, islandAt: { x: 300, z: 1700 } });
    expect(i.fix!.design.islandAt).toBeNull();
    expect(issues(i.fix!.design)).toEqual([]);
  });
  it("checks silly sizes", () => {
    expect(issues(size(d, "A", 6001))[0].title).toBe("That is over 6 metres");
    expect(issues(size(d, "B", 900))[0].title).toBe("That is too short");
    expect(issues(size(d, "A", 0))[0].title).toBe("That is too short");
  });
});

describe("the shape that gets drawn", () => {
  const areaOf = (d: Design, id: TopId = "I") => {
    const a = (p: [number, number][]) => p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0) / 2;
    return outline(d, topOf(d, id)!).reduce((s, p) => s + a(p.outer.pts) + p.holes.reduce((h, l) => h + a(l.pts), 0), 0);
  };
  const whole = 2000 * 1240;
  it("is the plain worktop to start with", () => expect(areaOf(live())).toBeCloseTo(whole));
  it("loses a triangle to an angled cut, on every edge and corner", () => {
    for (const [edge, corner, long] of [["right", "back-right", 1240], ["right", "face-right", 1240], ["left", "back-left", 1240], ["left", "face-left", 1240], ["back", "back-left", 2000], ["back", "back-right", 2000], ["face", "face-left", 2000], ["face", "face-right", 2000]] as const) {
      const { d } = on("angled", { items: [{ id: 1, edge, corner, depth: 60, later: false }], note });
      expect(areaOf(d)).toBeCloseTo(whole - (long * 60) / 2, 0);
      const sides = outline(d, topOf(d, "I")!)[0].outer.sides;
      expect(sides).toContain(edge);
      expect(sides).not.toContain(null);
    }
  });
  it("loses the corners outside an ellipse end", () => {
    const got = areaOf(on("ellipse", { ends: ["left"], depth: 300, later: false, note }).d);
    expect(Math.abs(got - (whole - 300 * 1240 * (1 - Math.PI / 4)))).toBeLessThan(400);
  });
  it("cuts a notch out of the edge, or a hole in the middle", () => {
    const cut = (left: number, back: number) => on("irregular", { items: [{ id: 1, shape: "rectangle", left, back, w: 100, d: 50, r: 50, later: false }], note }).d;
    for (const [l, b] of [[0, 0], [900, 0], [900, 500], [1900, 1190]]) expect(areaOf(cut(l, b))).toBeCloseTo(whole - 5000, 0);
    expect(outline(cut(900, 0), topOf(live(), "I")!)[0].holes).toHaveLength(0);
    expect(outline(cut(900, 500), topOf(live(), "I")!)[0].holes).toHaveLength(1);
  });
  it("comes in two pieces when there is a joint", () => {
    const d = size(newDesign(), "A", 4605);
    expect(outline(d, topOf(d, "A")!)).toHaveLength(2);
  });
  it("opens the front for a Belfast sink", () => {
    const d = withSink(live(), "I", { fit: "belfast", left: 700, w: 500, d: 400, radius: 0 });
    expect(outline(d, topOf(d, "I")!)[0].holes).toHaveLength(0);
    expect(areaOf(d)).toBeCloseTo(whole - 200000, 0);
  });
  it("has six edge profiles, like live", () => expect(EDGES).toHaveLength(6));
});

describe("boards", () => {
  it("never uses a sold out board", () => {
    const p = planTop(1500, 930, { product: "prime-oak-worktop", thickness: 27 });
    expect(p.ok && p.pieces[0].board).toMatchObject({ width: 1240, price: 36000 });
  });
  it("suggests a saving that really is the price difference", () => {
    const d = { ...size(newDesign(), "I", 1600, 700), island: true };
    const s = bestSaving(d)!;
    expect(s.saves).toBe(quote(d).total - quote(s.design).total);
    expect(s).toMatchObject({ top: "I", length: 1500 });
    expect(bestSaving(newDesign())).toBeNull();
  });
});

describe("opening a shared link", () => {
  it("round trips", () => {
    let d = joined(withHob(withSink(newDesign(), "A", { tap: { center: false, later: false, left: 900, back: 60, dia: 35 }, grooveRight: 350 })));
    d = withFeature(d, "I", "radius", { corners: ["back-left", "face-right"], same: false, r: { "back-left": 40, "face-right": 90 }, later: false, note: "Café side, please" });
    d = withFeature(d, "I", "cut", { keep: true, custom: [{ id: 1, length: 96, width: 200 }], note });
    d = withFeature(d, "I", "angled", { items: [{ id: 1, edge: "left", corner: "face-left", depth: 30, later: false }], note });
    expect(readDesign(JSON.parse(JSON.stringify(slim(d))))).toEqual(d);
  });
  it("survives rubbish", () => {
    expect(readDesign(null)).toBeNull();
    expect(readDesign({ shape: "hexagon" })).toBeNull();
    const d = readDesign({ shape: "u", sizes: { A: { length: "x", depth: -4 } }, features: { A: { sink: { w: 1e9, model: 7, fit: "x" }, holes: { items: [null, 4] }, edge: { sides: "all" }, radius: { r: null } }, B: 3 } })!;
    expect(d.sizes.A.length).toBe(4010);
    expect(() => [quote(d), issues(d)]).not.toThrow();
  });
});
