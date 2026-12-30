import { describe, expect, it } from "vitest";
import { newDesign, noFeatures, readDesign, singleDesign, slim, withFeature, withJoin, type Design, type Features } from "./design";
import { boxOfDot, boxOfLabel, drawing, drawings, hits, sheet } from "./drawing";
import { layout } from "./layout";
import { barsAt } from "./outline";
import { featureLine, joinPrice, joinWays, planOf, quote } from "./pricing";
import { issues, ready, topOf } from "./rules";

const note = "";
const oak = { product: "prime-oak-worktop", thickness: 40 };
const long = (length = 6000, product = "black-ash-worktop", f: Partial<Features> = {}, depth = 620): Design => {
  const d = singleDesign(product);
  return { ...d, thickness: 40, boards: {}, sized: true, sizes: { ...d.sizes, A: { length, depth } }, features: { ...d.features, A: { ...noFeatures(), ...f } } };
};
const lengths = (d: Design) => {
  const p = planOf(d, topOf(d, "A")!);
  return p.ok ? p.pieces.map((x) => x.length) : [];
};

describe("a worktop made from two boards", () => {
  it("comes to the total the user saw, with each board priced", () => {
    const q = quote(long());
    expect(q.total).toBe(91400);
    expect(q.groups[0].pair!.map((x) => [x.board.length, x.board.price])).toEqual([[4000, 55000], [2000, 29000]]);
    expect(q.groups[0].lines).toEqual([{ edit: "joints", label: "Butt Joints", detail: "Type: Butt joint | Joins your two boards", price: 7400 }]);
  });
  it("offers every pair of boards once, cheapest first", () => {
    const ways = joinWays(6000, 620, oak);
    expect(ways.map((w) => w.pieces.map((p) => p.length))).toEqual([[3000, 3000], [4000, 2000]]);
    expect(ways.map((w) => w.cost)).toEqual([52250, 60925]);
    expect(joinWays(9000, 620, oak)).toEqual([]);
  });
  it("uses the pair they pick, either way round, and the cheapest when that no longer works", () => {
    const d = long(6000, "prime-oak-worktop");
    expect(lengths(d)).toEqual([3000, 3000]);
    expect(lengths(withJoin(d, "A", { at: 4000 }))).toEqual([4000, 2000]);
    expect(lengths(withJoin(d, "A", { at: 2000 }))).toEqual([2000, 4000]);
    expect(quote(withJoin(d, "A", { at: 2000 })).total).toBe(quote(withJoin(d, "A", { at: 4000 })).total);
    // A pair that no longer works is forgotten.
    expect(lengths({ ...withJoin(d, "A", { at: 2000 }), sizes: { ...d.sizes, A: { length: 6500, depth: 620 } } })).toEqual([4000, 2500]);
  });
  it("charges the first cut on each board, as on live", () => {
    // 3,000 x 600 is one cut. 2,205 x 600 is two.
    const d = long(5205, "prime-oak-worktop", {}, 600);
    expect(featureLine(d, topOf(d, "A")!, "cut")!.price).toBe(1795 + 1795 + 1250);
  });
  it("lets the joint be changed, and the button works straight away", () => {
    const price = (type: "standard" | "cookie" | "combo") => joinPrice(withJoin(long(), "A", { type }), "A");
    expect([price("standard"), price("cookie"), price("combo")]).toEqual([7400, 6000, 11600]);
    const open = { ...noFeatures(), joints: { type: null, spots: [], note } };
    expect(ready(open, "joints", true)).toBe(true);
    expect(ready(open, "joints")).toBe(false);
    // Joining it to another worktop as well still needs a side.
    expect(ready({ ...open, joints: { type: "cookie", spots: [], note } }, "joints", true)).toBe(false);
  });
  it("keeps a comment about the joint, through a link too", () => {
    const d = long(6000, "black-ash-worktop", { joints: { type: null, spots: [], note: "Please keep it tight" } });
    const back = readDesign(JSON.parse(JSON.stringify(slim(d))))!;
    for (const x of [d, back]) expect(quote(x).groups[0].lines).toMatchObject([{ detail: "Type: Butt joint | Joins your two boards | Comment: Please keep it tight", price: 7400 }]);
  });
  it("travels in a link", () => {
    const d = withJoin(long(6000, "prime-oak-worktop"), "A", { at: 2000, type: "combo" });
    const back = readDesign(JSON.parse(JSON.stringify(slim(d))))!;
    expect(back.joins.A).toEqual({ at: 2000, type: "combo" });
    expect(quote(back).total).toBe(quote(d).total);
    expect(readDesign({ shape: "single" })!.joins).toEqual({});
  });
  it("keeps cut-outs and steel bars off the joint", () => {
    const d = long(6000, "prime-oak-worktop", { irregular: { note, items: [{ id: 1, shape: "rectangle", left: 2960, back: 100, w: 100, d: 100, r: 50, later: false }] }, bar: { brackets: 1, note } });
    expect(issues(d).map((i) => i.title)).toEqual(["Cut-out 1: must sit at least 50mm from the joint"]);
    expect(barsAt(d, topOf(d, "A")!)).toEqual([2850]);
  });
});

describe("a cutting drawing for each board", () => {
  const full: Partial<Features> = {
    hob: { left: 4500, back: 60, w: 560, d: 490, later: false, note },
    sink: { left: 1000, back: 100, w: 500, d: 400, later: false, own: true, fit: "under", series: null, model: null, radius: 15, tap: null, grooveLeft: null, grooveRight: null, note },
    holes: { items: [{ id: 1, left: 5500, back: 90, dia: 35, later: false }], note },
    edge: { profile: "round-top", sides: ["face", "left"], note },
    radius: { corners: ["face-right"], same: true, r: { "face-right": 60 }, later: false, note },
    bar: { brackets: 2, note },
  };
  const make = (f: Partial<Features>, d = long(6000, "black-ash-worktop", f)) => {
    const { tops } = layout(d);
    return { d, tops, t: tops[0], all: drawings(d, tops, tops[0]) };
  };
  it("measures from the left of the board each thing is on", () => {
    const { all } = make(full);
    expect(all.map((g) => [g.board, g.length])).toEqual([[1, 4000], [2, 2000]]);
    const dims = (i: number, id: string) => all[i].marks.filter((m) => m.id === id).map((m) => m.dims.find((x) => x.side === "top")?.stops);
    expect(dims(0, "sink")[0]).toEqual([0, 1000, 1500]);
    expect(dims(1, "sink")).toEqual([]);
    expect(dims(1, "hob")).toEqual([[0, 500, 1060]]);
    expect(dims(1, "holes")).toEqual([[0, 1500]]);
    expect(all.map((g) => g.edges.map((e) => e.side))).toEqual([["face", "left"], ["face"]]);
    expect(all.map((g) => g.marks.filter((m) => m.id === "radius").length)).toEqual([0, 1]);
    expect(all.map((g) => g.marks.filter((m) => m.id === "bar").length)).toEqual([1, 1]);
    expect(all.map((g) => g.joins.map((j) => [j.side, j.text]))).toEqual([[["right", "Joins board 2"]], [["left", "Joins board 1"]]]);
  });
  it("loses nothing that is on the whole drawing", () => {
    const { d, tops, t, all } = make(full);
    const count = (ms: { id: string | null }[]) => ms.filter((m) => m.id && m.id !== "edge").length;
    expect(all.reduce((a, g) => a + count(g.marks), 0)).toBe(count(drawing(d, tops, t).marks));
    for (const g of all) {
      expect(g.pieces).toHaveLength(1);
      const xs = g.pieces[0].outer.pts.map((p) => p[0]);
      expect([Math.round(Math.min(...xs)), Math.round(Math.max(...xs))]).toEqual([0, g.length]);
      expect(g.under.some((u) => u.id === null && u.shapes.length === 3)).toBe(true);
    }
  });
  it("shows how much a long taper takes off at both ends of each board", () => {
    const { all } = make({ angled: { items: [{ id: 1, edge: "face", corner: "face-left", depth: 90, later: false }], note } });
    const at = (i: number) => all[i].marks.filter((m) => m.id === "angled").flatMap((m) => m.dims.map((x) => [x.side, x.stops.map((s) => Math.round(s))]));
    expect(at(0)).toEqual([["right", [560, 620]]]);
    expect(at(1)).toEqual([["left", [560, 620]], ["right", [530, 620]]]);
  });
  it("draws one worktop that fits one board as before", () => {
    const d = newDesign();
    const { tops } = layout(d);
    expect(drawings(d, tops, tops[0])).toEqual([drawing(d, tops, tops[0])]);
  });
  it("never lets one label cover another", () => {
    const sets = [make(full), make({ angled: { items: [{ id: 1, edge: "face", corner: "face-left", depth: 90, later: false }, { id: 2, edge: "right", corner: "back-right", depth: 60, later: false }], note } })];
    const kitchen = { ...newDesign(), sized: true, sizes: { ...newDesign().sizes, A: { length: 5205, depth: 620 } } };
    const { tops } = layout(withFeature(kitchen, "A", "oil", { coats: 3, note }));
    for (const g of [...sets.flatMap((s) => s.all), ...drawings(kitchen, tops, tops[0])])
      for (const width of [620, 706, 1400]) {
        const s = sheet(g, width);
        const all = [...s.labels.map((x) => ({ what: x.text, r: boxOfLabel(x) })), ...s.dots.map((p) => ({ what: `(${p.n})`, r: boxOfDot(p) }))];
        expect(all.flatMap((a, i) => all.slice(i + 1).filter((b) => hits(a.r, b.r, -0.5)).map((b) => `board ${g.board} at ${width}: ${a.what} on ${b.what}`))).toEqual([]);
        for (const { what, r } of all) expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= s.w && r.y + r.h <= s.h, `board ${g.board} at ${width}: ${what} is off the sheet`).toBe(true);
      }
  });
});
