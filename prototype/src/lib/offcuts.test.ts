import { describe, expect, it } from "vitest";
import { FEES, productOf } from "./catalogue";
import { newDesign, noFeatures, offcutDesign, offcutsOf, pickedBoard, readDesign, singleDesign, slim, withBoard, withFeature, withOffcut, withoutCut, withProduct, withShape, withThickness, type Design, type Features, type OffcutPiece } from "./design";
import { boxOfDot, boxOfLabel, drawing, hits, sheet } from "./drawing";
import { SERIES } from "./features";
import { layout } from "./layout";
import { asTheyAre, firstOffcut, fit, mostLeft, type Cut } from "./offcuts";
import { outline } from "./outline";
import { barPrice, bestSaving, cutTotal, planOf, quote } from "./pricing";
import { issues, topOf } from "./rules";

const note = "";
const of = (...all: [number, number, Partial<Features>?][]): OffcutPiece[] => all.map(([length, width, f], i) => ({ id: i + 1, length, width, ...(f ? { features: { ...noFeatures(), ...f } } : {}) }));
/** Prime Oak, 2M x 1240 x 40mm, cut down: the board used to read live on 30 December 2026. */
const cutTo = (length: number, depth: number, custom: OffcutPiece[] | null = null, keep = !!custom): Design => {
  const d = singleDesign();
  const sized = withBoard({ ...d, thickness: 40, sized: true, sizes: { ...d.sizes, A: { length, depth } } }, "A", { length: 2000, width: 1240 });
  return withFeature(sized, "A", "cut", { keep, custom, note });
};
const cut = (length: number, width: number): Cut[] => [{ board: { length: 2000, width: 1240 }, main: { length, width } }];
const titles = (d: Design) => issues(d).map((i) => i.title);
const hob = (left: number, w = 400): Features["hob"] => ({ left, back: 300, w, d: 400, later: false, note });

describe("the board stays the one that was picked", () => {
  it("is not swapped for a cheaper one when it is cut", () => {
    const d = cutTo(1500, 620);
    const q = quote(d);
    expect(q.groups[0]).toMatchObject({ price: 50000, size: "2M x 1240 x 40mm" });
    expect(q.total).toBe(53045);
    expect(quote(withBoard(d, "A", null)).total).toBe(19000);
  });
  it("offers the cheaper board as a saving, at the same size", () => {
    const s = bestSaving(cutTo(1500, 620))!;
    expect(s).toMatchObject({ saves: 34045, length: 1500, depth: 620, from: { length: 1500, width: 620 } });
    expect(quote(s.design).total).toBe(19000);
    // Not while offcuts are being kept from it.
    expect(bestSaving(cutTo(1500, 620, of([496, 1240])))).toBeNull();
  });
  it("says so in live's words when the size is bigger than the board", () => {
    expect(titles(cutTo(2500, 1240))).toEqual(["Cut to size: length (2500mm) exceeds the stock board's length (2000mm)"]);
    expect(titles(cutTo(2000, 1300))).toEqual(["Cut to size: width (1300mm) exceeds the stock board's width (1240mm)"]);
    const [i] = issues(cutTo(2500, 1240));
    expect(pickedBoard(i.fix!.design, "A")).toBeNull();
    expect(issues(i.fix!.design)).toEqual([]);
  });
  it("cuts one worktop down to 20mm, as live does, but not in a kitchen", () => {
    expect(titles(cutTo(20, 20))).toEqual([]);
    expect(titles(cutTo(19, 1240))).toEqual(["That is too short"]);
    expect(titles({ ...newDesign(), sizes: { ...newDesign().sizes, I: { length: 299, depth: 620 } } })).toContain("That is too short");
  });
  it("starts one worktop as a whole board, and deleting the cut goes back to it", () => {
    expect(pickedBoard(singleDesign(), "A")).toMatchObject({ length: 2000, width: 620 });
    const back = withoutCut(cutTo(1500, 620, of([496, 1240])), "A");
    expect(back.sizes.A).toEqual({ length: 2000, depth: 1240 });
    expect(quote(back).total).toBe(50000);
    expect(offcutsOf(back, "A")).toEqual([]);
  });
  it("is kept only while the new material or thickness comes in that size", () => {
    const d = cutTo(1500, 620);
    expect(pickedBoard(withThickness(d, 27, "A"), "A")).toMatchObject({ length: 2000, width: 1240, thickness: 27 });
    expect(withProduct(d, "calacatta-marble-compact").boards).toEqual({});
    expect(withShape(d, "straight").boards).toEqual({});
  });
  it("prices the T-bar by the width after cutting", () => {
    const d = cutTo(1500, 620);
    expect(barPrice(1, topOf(d, "A")!)).toBe(4000);
    expect(barPrice(1, topOf(cutTo(1500, 1240), "A")!)).toBe(6500);
    // Live's own steps: each price starts at its width, so 719mm is still the first.
    const at = (w: number) => ([1, 2, 3] as const).map((n) => barPrice(n, topOf(cutTo(1500, w), "A")!) / 100);
    expect([621, 719, 720, 929, 930, 1239, 1240].map(at)).toEqual([[40, 65, 76], [40, 65, 76], [45, 68, 78], [45, 68, 78], [55, 75, 95], [55, 75, 95], [65, 95, 115]]);
  });
});

describe("what is left of the board", () => {
  it("allows for the blade, and offers nothing under 20mm", () => {
    expect(asTheyAre(cut(1976, 1240))).toEqual([{ length: 20, width: 1240 }]);
    expect(asTheyAre(cut(1977, 1240))).toEqual([]);
    expect(mostLeft(cut(1500, 620))).toEqual({ length: 496, width: 616 });
    expect(mostLeft(cut(1500, 1240))).toEqual({ length: 496, width: 0 });
  });
  it("starts the first custom offcut where live does", () => {
    expect(firstOffcut(cut(1500, 620))).toEqual({ length: 496, width: 1240 });
    expect(firstOffcut(cut(1500, 1240))).toEqual({ length: 496, width: 1240 });
    expect(firstOffcut(cut(2000, 620))).toEqual({ length: 2000, width: 616 });
    expect(firstOffcut(cut(2000, 1240))).toBeNull();
  });
  it("fits them together the way live does", () => {
    const works = (c: Cut[], ...all: [number, number][]) => fit(c, of(...all)).bad;
    expect(works(cut(1500, 620), [496, 1240], [1500, 616])).toBeNull();
    expect(works(cut(1500, 620), [2000, 616], [496, 620])).toBeNull();
    expect(works(cut(1500, 1240), [240, 1240], [252, 1240])).toBeNull();
    expect(works(cut(1500, 1240), [240, 1240], [253, 1240])).toEqual({ at: 1, alone: false });
    expect(works(cut(1500, 620), [496, 1240], [1500, 700])).toEqual({ at: 1, alone: true });
    // The grain runs along the length, so a piece is never turned round to fit.
    expect(works(cut(1500, 1240), [1240, 400])).toEqual({ at: 0, alone: true });
  });
  it("never lets two pieces share the same bit of board", () => {
    const all = of([300, 500], [180, 500], [496, 300], [496, 400], [700, 200], [700, 300], [400, 616], [350, 616]);
    const c = cut(1500, 620);
    const { spots } = fit(c, all);
    expect(spots).toHaveLength(all.length);
    const boxes = [{ x: 0, y: 0, w: 1500, h: 620 }, ...spots!.map((s) => ({ x: s.x, y: s.y, w: all[s.id - 1].length, h: all[s.id - 1].width }))];
    boxes.forEach((a, i) => {
      expect(a.x + a.w <= 2000 && a.y + a.h <= 1240).toBe(true);
      // Apart by the width of the blade.
      for (const b of boxes.slice(i + 1)) expect(a.x + a.w + 4 <= b.x || b.x + b.w + 4 <= a.x || a.y + a.h + 4 <= b.y || b.y + b.h + 4 <= a.y).toBe(true);
    });
  });
  it("knows when there is nothing left for another", () => {
    expect(fit(cut(1500, 620), of([496, 1240])).more).toBe(true);
    expect(fit(cut(1500, 620), of([496, 1240], [1500, 600])).more).toBe(false);
    expect(fit(cut(1500, 1240), of([240, 1240], [250, 1240])).more).toBe(false);
  });
  it("answers quickly even when ten awkward offcuts do not fit", () => {
    const t = performance.now();
    expect(fit(cut(1000, 620), of(...Array.from({ length: 10 }, (_, i): [number, number] => [331 + i * 7, 299 + i * 5]))).bad).not.toBeNull();
    expect(performance.now() - t).toBeLessThan(1500);
  });
});

describe("offcuts as pieces of their own", () => {
  // The user's own order on live, 30 December 2026: £1,317.05.
  const live = (): Design => {
    const d = singleDesign("full-stave-deluxe-rustic-oak-worktop");
    const whole = withBoard({ ...d, thickness: 40, sized: true, sizes: { ...d.sizes, A: { length: 1500, depth: 1240 } } }, "A", { length: 3000, width: 1240 });
    return withFeature(whole, "A", "cut", {
      keep: true,
      note,
      custom: of(
        [600, 1240, { oil: { coats: 5, note }, bar: { brackets: 1, note }, irregular: { items: [{ id: 1, shape: "circle", left: 163, back: 176, r: 33, w: 100, d: 100, later: false }], note }, angled: { items: [{ id: 1, edge: "face", corner: "face-left", depth: 100, later: false }], note } }],
        [200, 1240, { ellipse: { ends: ["right"], depth: 200, later: false, note } }],
      ),
    });
  };
  it("comes to the same total as live, line by line", () => {
    const q = quote(live());
    expect(q.total).toBe(131705);
    expect(q.groups.map((g) => [g.title, g.price, g.size, g.lines.map((l) => [l.label, l.price, l.detail])])).toEqual([
      ["Your worktop", 103500, "3M x 1240 x 40mm", [["Cut to Size", 1795, "1500 × 1240mm · Offcuts kept: 2"]]],
      ["Offcut 1", 1250, "0.6M x 1240 x 40mm", [
        ["Oiling", 2160, "SmoothGuard 5X Oiling System"],
        ["T-Bar Steel Reinforcement", 6500, "No. of brackets: 1"],
        ["Irregular/Scribe Cut", 4800, "Type: Circle | Radius: 33mm | Position: 163mm from left, 176mm from back"],
        ["Angled Cuts", 4500, "Size: 100mm taper | Position: Face Left"],
      ]],
      ["Offcut 2", 1250, "0.2M x 1240 x 40mm", [["Ellipse Ends", 5950, "Size: 200mm depth | Position: Right"]]],
    ]);
    expect(issues(live())).toEqual([]);
    expect(cutTotal(live(), topOf(live(), "A")!)).toBe(131705 - 103500);
  });
  it("draws the whole 200mm offcut as one curve, as live does", () => {
    const own = offcutDesign(live(), "A", 2)!;
    const [p] = outline(own, layout(own).tops[0]);
    const at = (y: number) => Math.max(...p.outer.pts.filter((q) => Math.abs(q[1] - y) < 30).map((q) => q[0]));
    expect(at(620)).toBeCloseTo(200, 0);
    expect(at(0)).toBeLessThan(80);
  });
  it("charges £12.50 for each, even when it is trimmed both ways", () => {
    expect(quote(cutTo(1500, 620, of([496, 1240], [1500, 600]))).total).toBe(55545);
    expect(quote(cutTo(1500, 620, of([300, 300]))).total).toBe(54295);
    expect(quote(cutTo(1500, 620, null, true)).total).toBe(53045);
  });
  it("uses live's words for each mistake", () => {
    expect(titles(cutTo(1500, 620, of([496, 1240], [1500, 700])))).toEqual(["Offcut 2: doesn't fit in the material remaining from the stock board after this cut (max 496mm long at full width, or max 616mm wide at full length)"]);
    expect(titles(cutTo(1500, 1240, of([240, 1240], [253, 1240])))).toEqual(["Offcut 2: doesn't fit in the material left after the main cut and the earlier kept offcuts. Make it smaller, remove it, or decline an earlier offcut"]);
    expect(titles(cutTo(1500, 1240, of([10, 10])))).toEqual(["Offcut 1: length and width must be at least 20mm"]);
  });
  it("checks an offcut's features the way it checks a worktop's, and says which offcut", () => {
    const d = cutTo(1000, 1240, of([600, 1240, { hob: hob(100) }], [180, 300, { hob: { left: 20, back: 60, w: 100, d: 100, later: false, note } }]));
    expect(titles(d)).toEqual(["Offcut 2: Hob cutout: must sit at least 100mm from the left edge"]);
    expect(issues(d)[0]).toMatchObject({ top: "A", offcut: 2, target: "hob" });
    // Making it smaller spoils the hob that is on it.
    const small = withFeature(d, "A", "cut", { ...d.features.A.cut!, custom: of([450, 1240, { hob: hob(100) }]) });
    expect(titles(small)).toEqual(["Offcut 1: Hob cutout: move it left or reduce its length to keep 100mm clearance from the right edge"]);
  });
  it("puts a fix back on the offcut it came from", () => {
    const d = cutTo(1000, 1240, of([800, 1240, { hob: hob(20) }]));
    const { fix } = issues(d)[0];
    expect(offcutsOf(fix!.design, "A")[0].features!.hob!.left).toBe(100);
    expect(issues(fix!.design)).toEqual([]);
  });
  it("stops curves and corners that would run past each other on a short piece", () => {
    const ends = (l: number, depth: number, both = true) => titles(cutTo(1500, 620, of([l, 1240, { ellipse: { ends: both ? ["left", "right"] : ["left"], depth, later: false, note } }])));
    expect(ends(400, 200)).toEqual([]);
    expect(ends(300, 200)).toEqual(["Offcut 1: Ellipse end: depth must be between 100mm and 150mm (half the length)"]);
    expect(ends(150, 600, false)).toEqual(["Offcut 1: Ellipse end: depth must be between 100mm and 150mm (the length)"]);
    expect(ends(90, 100, false)[0]).toContain("this piece is too small");
    const corner = (r: number) => titles(cutTo(1500, 620, of([100, 1240, { radius: { corners: ["back-left", "back-right"], same: true, r: { "back-left": r, "back-right": r }, later: false, note } }])));
    expect(corner(50)).toEqual([]);
    expect(corner(80)).toEqual(["Offcut 1: Radius corner: radius must be between 5mm and 50mm (half the length)"]);
  });
  it("renumbers the rest when one goes, and each keeps its own features", () => {
    const d = live();
    const next = withFeature(d, "A", "cut", { ...d.features.A.cut!, custom: offcutsOf(d, "A").slice(1) });
    expect(quote(next).groups[1]).toMatchObject({ title: "Offcut 1", offcut: 2, lines: [{ label: "Ellipse Ends" }] });
    expect(offcutDesign(next, "A", 1)).toBeNull();
  });
  it("travels in a link, features and board and all", () => {
    const back = readDesign(JSON.parse(JSON.stringify(slim(live()))))!;
    expect(quote(back).total).toBe(131705);
    expect(pickedBoard(back, "A")).toMatchObject({ length: 3000 });
    // Links made before boards and pieces were kept still open.
    const old = JSON.parse(JSON.stringify(slim(cutTo(1500, 620, of([496, 1240]))))) as Record<string, unknown>;
    delete old.boards;
    expect(readDesign(old)!.boards).toEqual({});
    // Nothing made up gets through, and an offcut cannot be cut again.
    const bad = readDesign({ ...old, boards: { A: { length: 1, width: 1 } }, features: { A: { cut: { keep: true, custom: Array.from({ length: 30 }, () => ({ length: 50, width: 50, features: { cut: { keep: true, custom: [{ length: 1, width: 1 }] } } })) } } } })!;
    expect(bad.boards).toEqual({});
    expect(offcutsOf(bad, "A").length).toBeLessThanOrEqual(10);
    expect(offcutsOf(bad, "A")[0].features!.cut).toBeNull();
  });
  it("drops features a new material cannot have, on the offcuts too", () => {
    const next = withProduct(live(), "calacatta-marble-compact");
    const [a, b] = offcutsOf(next, "A");
    expect([a.features!.oil, a.features!.bar]).toEqual([null, null]);
    expect(a.features!.irregular).not.toBeNull();
    expect(b.features!.ellipse).not.toBeNull();
    expect(withProduct(live(), "full-stave-rustic-oak-laminate").features.A.cut).toBeNull();
  });
});

describe("offcuts in a kitchen", () => {
  const kitchen = (): Design => {
    const d = newDesign();
    return withFeature(withBoard(d, "B", { length: 3000, width: 620 }), "B", "cut", { keep: true, note, custom: of([1000, 620, { oil: { coats: 3, note } }]) });
  };
  it("belong to their worktop, and add to the kitchen's total", () => {
    const d = kitchen();
    const g = quote(d).groups;
    expect(g.map((x) => x.title)).toEqual(["Worktop A", "Worktop B", "Worktop B, Offcut 1", "Island"]);
    expect(g[2].lines[0]).toMatchObject({ label: "Oiling", price: 2520 });
    expect(issues(d)).toEqual([]);
    const own = offcutDesign(d, "B", 1)!;
    expect(layout(own).tops).toMatchObject([{ length: 1000, depth: 620, free: true }]);
    expect(planOf(own, layout(own).tops[0])).toMatchObject({ ok: true, boards: 0 });
  });
  it("come in the island's own material when it has one", () => {
    const d = { ...newDesign(), other: { product: "calacatta-marble-compact", thickness: 12 } };
    const kept = withFeature(d, "I", "cut", { keep: true, note, custom: of([100, 100]) });
    expect(offcutDesign(kept, "I", 1)).toMatchObject({ product: "calacatta-marble-compact", thickness: 12, other: null });
  });
  it("save changes to one offcut without touching anything else", () => {
    const d = kitchen();
    const own = offcutDesign(d, "B", 1)!;
    const next = withOffcut(d, "B", 1, { ...own.features.A, oil: null });
    expect(offcutsOf(next, "B")[0].features!.oil).toBeNull();
    expect(next.features.A).toBe(d.features.A);
  });
});

it("draws every offcut without labels on top of each other, tall, wide or tiny", () => {
  const f: Partial<Features> = { holes: { items: [{ id: 1, left: 60, back: 60, dia: 35, later: false }], note }, bar: { brackets: 1, note }, ellipse: { ends: ["right"], depth: 100, later: false, note } };
  for (const [l, w] of [[200, 1240], [20, 1240], [2000, 20], [20, 20], [600, 1240], [180, 300]])
    // Only features the piece can take: the rules refuse the rest.
    for (const features of l >= 180 && w >= 300 ? [undefined, f] : [undefined])
      for (const width of [620, 706, 1400]) {
        const own = offcutDesign(cutTo(1500, 620, of([l, w, features && { ...features, ...(l >= 600 ? { hob: hob(100) } : {}) }])), "A", 1)!;
        const { tops } = layout(own);
        const s = sheet(drawing(own, tops, tops[0]), width);
        const all = [...s.labels.map((x) => ({ what: x.text, r: boxOfLabel(x) })), ...s.dots.map((p) => ({ what: `(${p.n})`, r: boxOfDot(p) }))];
        const name = `${l} x ${w}${features ? " with features" : ""} at ${width}`;
        expect(all.flatMap((a, i) => all.slice(i + 1).filter((b) => hits(a.r, b.r, -0.5)).map((b) => `${name}: ${a.what} on ${b.what}`))).toEqual([]);
        for (const { what, r } of all) expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= s.w && r.y + r.h <= s.h, `${name}: ${what} is off the sheet`).toBe(true);
        expect(s.h).toBeLessThan(width * 0.8 + 260);
      }
});

describe("the same limits as live, read from its own rules on 30 December 2026", () => {
  const hole = (id: number, left: number, dia = 60) => ({ id, left, back: 300, dia, later: false });
  const holes = (...items: ReturnType<typeof hole>[]) => titles(withFeature(singleDesign(), "A", "holes", { items, note }));
  it("stops holes from running into each other", () => {
    expect(holes(hole(1, 500), hole(2, 520))).toEqual(["Hole 1 and Hole 2: these two holes overlap, move them further apart"]);
    expect(holes(hole(1, 500), hole(2, 560))).toEqual([]);
  });
  it("allows two angled cuts on one piece", () => {
    const cuts = (n: number) => titles(withFeature(singleDesign(), "A", "angled", { items: Array.from({ length: n }, (_, i) => ({ id: i + 1, edge: "right" as const, corner: "back-right" as const, depth: 20, later: false })), note }));
    expect(cuts(2)).toEqual([]);
    expect(cuts(3)).toEqual(["Angled cut: only 2 cuts are allowed"]);
  });
  it("cuts each sink we sell with its own corners", () => {
    const radius = (series: string, model: string, fit: string) => readDesign({ shape: "single", features: { A: { sink: { fit, series, model, left: 300, back: 100, radius: 15 } } } })!.features.A.sink!.radius;
    expect([radius("undermount", "d400", "under"), radius("micro", "me400", "under"), radius("micro", "me500", "belfast")]).toEqual([50, 20, 15]);
  });
});

it("charges what live's price list says", () => {
  // Copied from the list inside the live builder on 30 December 2026, after its discounts.
  expect(FEES).toMatchObject({ firstCut: 1795, nextCut: 1250, edgePerMetre: 950, bevelPerMetre: 1200, oil: { 3: 2520, 5: 3600 }, ellipseEnd: 5950, radiusCorner: 2500, hobCutout: 6500, sinkCutout: 6500, sinkTap: 1350, groove: 3150, hole: 1600, joint: { standard: 3700, cookie: 3000, combo: 5800 }, irregular: 4800, angled: 4500 });
  expect(Object.values(SERIES).flatMap((x) => x.models.map((m) => [m.id, m.price / 100, m.radius]))).toEqual([
    ["me400", 100, 20], ["me450", 110, 20], ["me500", 125, 15], ["d400", 80, 50], ["d450", 90, 50], ["d500", 100, 50],
    ["ln1000-500-15-left", 130, null], ["ln1000-500-15-right", 130, null], ["ln1000-500-left", 120, null], ["ln1000-500-right", 120, null], ["ln860-500-left", 95, null], ["ln860-500-right", 95, null],
  ]);
  expect(productOf("ash-worktop").boards).toContainEqual({ length: 4000, width: 720, thickness: 40, price: 46800, was: 52000, inStock: true });
});
