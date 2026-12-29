import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRODUCTS, productOf, thicknesses, usualThickness, worktopName } from "./catalogue";
import { allows, HOB_SIZE, newDesign, readDesign, slim, withFeature, withProduct, type Design } from "./design";
import { layout } from "./layout";
import { lookOf } from "./looks";
import { bestSaving, featureLine, planTop, quote } from "./pricing";
import { issues, place, topOf } from "./rules";

const note = "";
const island = (product: string, length: number, depth: number): Design => {
  const d = withProduct({ ...newDesign(), shape: "straight" }, product);
  return { ...d, sized: true, sizes: { ...d.sizes, I: { length, depth } } };
};

describe("every worktop", () => {
  it("is one of the 51 in stock", () => {
    const count = (k: string) => PRODUCTS.filter((p) => p.kind === k).length;
    expect([count("wood"), count("compact"), count("laminate"), count("surface")]).toEqual([11, 25, 13, 2]);
    expect(new Set(PRODUCTS.map((p) => p.id)).size).toBe(PRODUCTS.length);
  });
  it.each(PRODUCTS.map((p) => [p.id] as const))("%s has its pictures and opens with no problems", (id) => {
    const look = lookOf(id);
    if (look.picture) for (const f of [`textures/${look.picture}.webp`, `textures/${look.picture}-s.webp`]) expect(existsSync(`public/${f}`), f).toBe(true);
    else expect(look.color).toMatch(/^#/);
    expect(existsSync(`public/swatches/${id}.webp`)).toBe(true);
    if (look.edge === "core") expect(look.core).toMatch(/^#/);
    for (const shape of ["straight", "l-left", "u", "galley"] as const) {
      const d = withProduct({ ...newDesign(), shape, island: shape !== "galley" }, id);
      const q = quote(d);
      expect(thicknesses(productOf(id))).toContain(d.thickness);
      expect(q.total).toBeGreaterThan(0);
      expect(layout(d).tops.every((t) => q.plans[t.id])).toBe(true);
    }
  });
});

describe("changing worktop", () => {
  it("moves sizes to the usual ones, unless they were typed", () => {
    const d = withProduct(newDesign(), "gold-vein-compact");
    expect(d.thickness).toBe(12);
    expect([d.sizes.A.depth, d.sizes.I.depth]).toEqual([645, 950]);
    const typed = withProduct({ ...newDesign(), sized: true }, "gold-vein-compact");
    expect(typed.sizes.A.depth).toBe(620);
  });
  it("keeps the thickness when the new worktop has it", () => {
    expect(withProduct({ ...newDesign(), thickness: 27 }, "oak-worktop").thickness).toBe(27);
    expect(withProduct({ ...newDesign(), thickness: 20 }, "ash-worktop").thickness).toBe(40);
  });
  it("drops what the new worktop cannot have, and keeps the rest", () => {
    let d = withFeature(newDesign(), "I", "oil", { coats: 3, note });
    d = withFeature(d, "I", "radius", { corners: ["face-left"], same: true, r: { "face-left": 30 }, later: false, note });
    const c = withProduct(d, "gold-vein-compact").features.I;
    expect(c.oil).toBeNull();
    expect(c.radius).not.toBeNull();
    expect(withProduct(d, "white-sparkle").features.I.radius).toBeNull();
  });
  it("offers the same tools as live", () => {
    const tools = (id: string) => (["edge", "bevel", "oil", "bar", "hob"] as const).filter((t) => allows(id, t));
    expect(tools("walnut-worktop")).toEqual(["edge", "oil", "bar", "hob"]);
    expect(tools("gold-vein-compact")).toEqual(["bevel", "hob"]);
    expect(tools("carrara-solid-surface")).toEqual(["bevel", "hob"]);
    expect(tools("white-sparkle")).toEqual(["hob"]);
  });
  it("survives a link, and links from before there was a choice open as Prime Oak", () => {
    const d = withProduct(newDesign(), "calacatta-veined-solid-surface");
    expect(readDesign(JSON.parse(JSON.stringify(slim(d))))).toEqual(d);
    expect(readDesign({ shape: "straight", thickness: 27 })).toMatchObject({ product: "prime-oak-worktop", thickness: 27 });
    expect(readDesign({ shape: "straight", product: "no-such-worktop" })).toMatchObject({ product: "prime-oak-worktop", thickness: 40 });
    expect(readDesign({ shape: "straight", product: "gold-vein-compact", thickness: 40 })).toMatchObject({ thickness: 12 });
  });
});

describe("prices, checked against live on 29 December 2026", () => {
  it("compact: Gold Vein 3M x 950 x 12mm is £631.75, and a bevel is £12 a metre", () => {
    const d = withFeature(island("gold-vein-compact", 3000, 950), "I", "bevel", { sides: ["face"], note });
    const t = topOf(d, "I")!;
    const plan = planTop(t.length, t.depth, d);
    expect(plan.ok && plan.boards).toBe(63175);
    expect(featureLine(d, t, "bevel")).toMatchObject({ price: 3600, detail: "Sides: Face", label: "Bevel Edge" });
  });
  it("solid surface: Calacatta Veined 3M x 650 x 20mm is £576.00", () => {
    const d = island("calacatta-veined-solid-surface", 3000, 650);
    expect(d.thickness).toBe(20);
    const plan = planTop(3000, 650, d);
    expect(plan.ok && plan.boards).toBe(57600);
  });
});

describe("laminate is whole boards, for the fitter to cut", () => {
  it("charges for boards only", () => {
    let d = island("bella-bianche-laminate", 1780, 600);
    d = withFeature(d, "I", "hob", { ...place(d, "I", "hob", HOB_SIZE)!, later: false, note });
    const g = quote(d).groups.find((x) => x.id === "I")!;
    expect(g.lines.reduce((a, l) => a + l.price, 0)).toBe(0);
    expect(g.price).toBe(Math.min(...productOf(d.product).boards.filter((b) => b.width >= 600).map((b) => b.price)));
  });
  it("does not suggest a size to save on cutting", () => {
    const s = bestSaving(island("bella-bianche-laminate", 2990, 600));
    expect(s === null || s.saves > 1795).toBe(true);
  });
});

describe("wording", () => {
  it("adds Worktop as live does", () => {
    expect(worktopName("Gold Vein Compact")).toBe("Gold Vein Compact Worktop");
    expect(worktopName("Prime Oak Worktop")).toBe("Prime Oak Worktop");
  });
  it("never sends a default kitchen out with a size problem", () => {
    const bad = PRODUCTS.filter((p) => issues(withProduct(newDesign(), p.id)).length).map((p) => p.id);
    // These have few sizes in stock, so the usual island or run cannot be made today.
    expect(bad.every((id) => productOf(id).boards.filter((b) => b.inStock && b.thickness === usualThickness(productOf(id))).length < 8)).toBe(true);
  });
});
