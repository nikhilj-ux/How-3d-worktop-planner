import { describe, expect, it } from "vitest";
import { PRODUCTS } from "./catalogue";
import { apart, isMixed, newDesign, readDesign, singleDesign, slim, stuffOf, topName, withBoard, withFeature, withOther, withProduct, withShape, withThickness, type Design } from "./design";
import { layout, nameTogether, topIds } from "./layout";
import { featureLine, planTop, quote } from "./pricing";
import { issues, topOf } from "./rules";
import { stripGroups } from "./strips";

const note = "";
/** Marble effect on the walls, oak on the island. */
const mix = (d: Design = newDesign()) => withProduct(withOther(withProduct(d, "calacatta-marble-compact"), true), "oak-worktop", "I");
const price = (d: Design, id: string) => quote(d).groups.find((g) => g.id === id)!;

describe("a different worktop for the island", () => {
  it("changes only the island, with its own thickness and sizes", () => {
    const d = mix();
    expect([stuffOf(d, "A"), stuffOf(d, "B")].map((s) => s.product)).toEqual(["calacatta-marble-compact", "calacatta-marble-compact"]);
    expect(stuffOf(d, "I")).toEqual({ product: "oak-worktop", thickness: 40 });
    expect(d.thickness).toBe(12);
    expect(d.sizes.I.depth).toBe(930);
    expect(issues(d)).toEqual([]);
  });
  it("costs the same as each worktop would in a kitchen of its own kind", () => {
    const d = mix();
    const oak = { ...d, product: "oak-worktop", thickness: 40, other: null };
    const marble = { ...d, other: null };
    expect(price(d, "I")).toEqual(price(oak, "I"));
    expect(price(d, "A")).toEqual(price(marble, "A"));
    expect(quote(d).total).toBe(quote(d).groups.reduce((a, g) => a + (g.price ?? 0) + g.lines.reduce((b, l) => b + l.price, 0), 0));
  });
  it("never lets worktops that join be made of different things", () => {
    for (const shape of ["l-left", "l-right", "u"] as const) {
      const d = mix(withShape(newDesign(), shape));
      const [a, b] = [stuffOf(d, "A"), stuffOf(d, "B")];
      expect(a).toEqual(b);
      expect(apart(d)).toBe("I");
      expect(stuffOf(withProduct(d, "walnut-worktop", "B"), "A").product).toBe("walnut-worktop");
      expect(stuffOf(withThickness(withProduct(d, "walnut-worktop", "B"), 27, "B"), "A").thickness).toBe(27);
    }
  });
  it("lets the two walls of a galley differ, and gives each its own upstands", () => {
    const d = { ...withProduct(withOther(withProduct(withShape(newDesign(), "galley"), "prime-oak-worktop"), true), "walnut-worktop", "B"), walls: { A: { cover: "upstand" as const, height: 80 }, B: { cover: "upstand" as const, height: 80 } } };
    expect([stuffOf(d, "A").product, stuffOf(d, "B").product]).toEqual(["prime-oak-worktop", "walnut-worktop"]);
    expect(stripGroups(d).map((g) => g.product)).toEqual(["prime-oak-worktop", "walnut-worktop"]);
  });
  it("drops only the features the new worktop cannot have", () => {
    let d = withOther(newDesign(), true);
    d = withFeature(withFeature(d, "I", "oil", { coats: 5, note }), "A", "oil", { coats: 5, note });
    d = withProduct(d, "gold-vein-compact", "I");
    expect([d.features.I.oil, d.features.A.oil?.coats]).toEqual([null, 5]);
  });
  it("goes back to one worktop, and forgets the island's when the island is not there", () => {
    expect(withOther(mix(), false).other).toBeNull();
    expect(isMixed({ ...mix(), island: false })).toBe(false);
    expect(withShape(mix(), "galley").other).toBeNull();
  });
  it("survives a saved link, and ignores a product we do not sell", () => {
    const d = mix();
    expect(readDesign(JSON.parse(JSON.stringify(slim(d))))).toEqual(d);
    expect(readDesign({ ...slim(d), other: { product: "made-up", thickness: 40 } })!.other).toBeNull();
    expect(readDesign({ ...slim(d), other: { product: "oak-worktop", thickness: 999 } })!.other).toEqual({ product: "oak-worktop", thickness: 40 });
  });
  it("names the worktops that share a material together", () => {
    const d = mix();
    expect([nameTogether(d, "A"), nameTogether(d, "I")]).toEqual(["Worktops A and B", "Island"]);
    expect(nameTogether(mix(withShape(newDesign(), "u")), "C")).toBe("Worktops A, B and C");
    expect(nameTogether(mix(withShape(newDesign(), "straight")), "A")).toBe("Worktop A");
  });
});

describe("just one worktop", () => {
  it("starts as a whole board in stock, with nothing to cut, for every worktop we sell", () => {
    for (const p of PRODUCTS) {
      const d = singleDesign(p.id);
      const q = quote(d);
      expect(topIds(d)).toEqual(["A"]);
      expect(issues(d)).toEqual([]);
      expect(q.groups[0].lines.filter((l) => l.id === "cut")).toEqual([]);
      expect(q.total).toBe(q.groups[0].price);
    }
  });
  it("is measured at its finished size, with no gap at a wall", () => {
    const d = { ...singleDesign("oak-worktop"), sizes: { ...singleDesign("oak-worktop").sizes, A: { length: 1850, depth: 600 } }, sized: true };
    const [t] = layout(d).tops;
    expect([t.length, t.depth, t.free]).toEqual([1850, 600, true]);
    expect(featureLine(d, topOf(d, "A")!, "cut")!.detail).toBe("1850 × 600mm");
    expect(topName(d, "A")).toBe("Your worktop");
  });
  it("has no island, corners or second material, even from a link", () => {
    const d = readDesign({ ...slim(singleDesign("oak-worktop")), island: true, other: { product: "walnut-worktop", thickness: 40 } })!;
    expect([d.island, d.walls, d.other, topIds(d)]).toEqual([false, {}, null, ["A"]]);
  });
});

describe("one board for several worktops, against the cut-list calculator", () => {
  // Each total was read from the calculator on 30 December 2026, for Prime Oak at 40mm.
  const kitchen = (shape: "straight" | "l-left" | "u" | "galley", sizes: Partial<Design["sizes"]>, island = false): Design => ({ ...newDesign(), shape, island, sized: true, sizes: { ...newDesign().sizes, ...sizes } });
  /** Wall sizes that finish at these lengths. */
  const L = (a: number, b: number, isle?: [number, number]) => kitchen("l-left", { A: { length: a + 5, depth: 620 }, B: { length: b + 625, depth: 620 }, ...(isle ? { I: { length: isle[0], depth: isle[1] } } : {}) }, !!isle);
  const G = (a: number, b: number) => kitchen("galley", { A: { length: a + 5, depth: 620 }, B: { length: b + 5, depth: 620 } });
  it("comes to the same total", () => {
    expect(quote(L(3000, 1780, [1500, 930])).total).toBe(79220);
    expect(quote(G(1400, 1400)).total).toBe(29170);
    expect(quote(L(2400, 1500)).total).toBe(42470);
  });
  it("charges the first cut on each board, as the live builder does", () => {
    // The calculator charges £17.95 once for the whole order: £831.45 for the U, and £789.60 for the last one.
    const u = quote(kitchen("u", { A: { length: 4000, depth: 620 }, B: { length: 2405, depth: 620 }, C: { length: 2405, depth: 620 } }));
    expect(u.boards).toBe(78850);
    expect(u.total).toBe(78850 + 1795 + 1795 + 1250);
    expect(quote(L(2995, 1475, [1200, 900])).boards).toBe(72165);
  });
  it("counts the board once, and lists the other worktop as one more cut", () => {
    const q = quote(L(2400, 1500));
    expect(q.groups.map((g) => [g.title, g.price, g.size, g.from, g.lines.map((l) => [l.label, l.price, l.detail])])).toEqual([
      ["Worktop A", 39425, "4M x 620 x 40mm", undefined, [["Cut to Size", 1795, "2400 × 620mm"]]],
      ["Worktop B", null, undefined, "Cut from the same board as Worktop A", [["Cut to Size", 1250, "1500 × 620mm | From the same board as Worktop A"]]],
    ]);
  });
  it("allows for the blade, so two 2 metre worktops do not come from 4 metres", () => {
    // The calculator says they do, at £424.70. The saw takes 4mm, so one would be short.
    expect(quote(G(2000, 2000)).groups.map((g) => g.size)).toEqual(["2M x 620 x 40mm", "2M x 620 x 40mm"]);
    expect(quote(G(2000, 1996)).groups.map((g) => g.size)).toEqual(["4M x 620 x 40mm", undefined]);
  });
  it("leaves alone a board that was picked, offcuts being kept, and different materials", () => {
    const d = L(2400, 1500);
    const sizes = (x: Design) => quote(x).groups.map((g) => g.size);
    expect(sizes(withBoard(d, "B", { length: 1500, width: 620 }))).toEqual(["3M x 620 x 40mm", "1.5M x 620 x 40mm"]);
    expect(price(withFeature(d, "A", "cut", { keep: true, custom: [{ id: 1, length: 300, width: 620 }], note: "" }), "B").size).toBe("1.5M x 620 x 40mm");
    const two = { ...G(1400, 1400), other: { product: "walnut-worktop", thickness: 40 } };
    expect(sizes(two).every(Boolean)).toBe(true);
  });
  it("never costs more than a board each, whatever the sizes", () => {
    for (let i = 0; i < 60; i++) {
      const d = L(1200 + ((i * 397) % 2700), 400 + ((i * 211) % 2300), [600 + ((i * 131) % 1500), 600 + ((i * 53) % 600)]);
      // A board each, by picking for every worktop the one we would choose on its own.
      const each = layout(d).tops.reduce((x, t) => {
        const p = planTop(t.length, t.depth, { product: d.product, thickness: d.thickness });
        return p.ok && p.pieces.length === 1 ? withBoard(x, t.id, p.pieces[0].board) : x;
      }, d);
      const alone = quote(each).total;
      expect(quote(d).total).toBeLessThanOrEqual(alone);
    }
  });
});
