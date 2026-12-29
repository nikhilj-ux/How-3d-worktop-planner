import { describe, expect, it } from "vitest";
import { productOf, PRODUCTS } from "./catalogue";
import { apart, isMixed, newDesign, readDesign, singleDesign, slim, stuffOf, topName, withFeature, withOther, withProduct, withShape, withThickness, type Design } from "./design";
import { layout, nameTogether, topIds } from "./layout";
import { featureLine, quote, upstandsFor } from "./pricing";
import { issues, topOf } from "./rules";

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
    const d = { ...withProduct(withOther(withProduct(withShape(newDesign(), "galley"), "prime-oak-worktop"), true), "walnut-worktop", "B"), upstands: true };
    expect([stuffOf(d, "A").product, stuffOf(d, "B").product]).toEqual(["prime-oak-worktop", "walnut-worktop"]);
    const want = [d.product, d.other!.product].filter((p) => productOf(p).upstand).length;
    expect(upstandsFor(d)).toHaveLength(want);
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
  it("has no island, corners, second material or upstands, even from a link", () => {
    const d = readDesign({ ...slim(singleDesign("oak-worktop")), island: true, upstands: true, other: { product: "walnut-worktop", thickness: 40 } })!;
    expect([d.island, d.upstands, d.other, topIds(d)]).toEqual([false, false, null, ["A"]]);
  });
});
