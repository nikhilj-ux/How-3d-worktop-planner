import { describe, expect, it } from "vitest";
import { PRODUCTS } from "./catalogue";
import { newDesign, readDesign, singleDesign, slim, withProduct, withShape, type Cover, type Design, type TopId } from "./design";
import { quote } from "./pricing";
import { coversOf, cutFee, piecesOn, planStrips, stripGroups, stripsOf, wallsOf } from "./strips";

const need = (...lengths: number[]) => lengths.map((length, i) => ({ wall: (["A", "B", "C"] as TopId[])[i], length }));
/** Lengths bought, what they cost and what cutting them costs, in pounds. */
const plan = (product: string, cover: Cover, lengths: number[], cutting = true) => {
  const height = stripsOf(product, cover)[0].height;
  const p = planStrips(need(...lengths), stripsOf(product, cover).filter((s) => s.height === height), cutting);
  return [p.lengths.reduce((a, l) => a + l.strip.price, 0) / 100, cutFee(p.cuts) / 100];
};
const kitchen = (product: string, a: number, b: number, cover: Cover = "upstand"): Design => {
  const d = withProduct(newDesign(), product);
  const depth = d.sizes.A.depth;
  const height = stripsOf(product, cover)[0]?.height ?? 0;
  return { ...d, island: false, sized: true, sizes: { ...d.sizes, A: { length: a + 5, depth }, B: { length: b + 5, depth } }, walls: { A: { cover, height }, B: { cover, height } } };
};

describe("what is offered", () => {
  it("is only what the shop has in stock", () => {
    const by = (c: Cover) => PRODUCTS.filter((p) => coversOf(p.id).includes(c)).length;
    // Counted on the shop's page of 57 on 30 December 2026.
    expect([by("upstand"), by("splashback")]).toEqual([46, 33]);
    expect(PRODUCTS.filter((p) => !coversOf(p.id).length).map((p) => p.id)).toEqual(["prime-beech-worktop", "black-oak-worktop", "beech-worktop", "grey-crystal-compact"]);
    expect(coversOf("prime-oak-worktop")).toEqual(["upstand"]);
    expect(coversOf("trebbia-stone-laminate-worktop")).toEqual(["splashback"]);
  });
  it("has a sensible size and price for every one", () => {
    for (const p of PRODUCTS)
      for (const [cover, all] of [["upstand", p.upstands], ["splashback", p.splashbacks]] as const)
        for (const s of all) {
          expect(s.length, `${p.id} ${cover}`).toBeGreaterThanOrEqual(2000);
          expect(cover === "upstand" ? s.height >= 80 && s.height <= 100 : s.height >= 345, `${p.id} ${cover} ${s.height}mm`).toBe(true);
          expect(s.price).toBeGreaterThan(4000);
        }
  });
  it("forgets a choice the new worktop does not come with", () => {
    const d = kitchen("gold-vein-compact", 3000, 2400, "splashback");
    expect(withProduct(d, "prime-oak-worktop").walls).toEqual({});
    // Greek Marble's is 640mm, not 600mm.
    expect(withProduct(d, "greek-marble-laminate").walls.A).toEqual({ cover: "splashback", height: 640 });
    expect(quote(withProduct(d, "beech-worktop")).groups.some((g) => g.id === "finish")).toBe(false);
  });
});

describe("the same lengths, prices and cutting as the cut-list calculator", () => {
  // Read from it on 30 December 2026: worktop, kind, walls, then the lengths and the cutting in pounds.
  const same: [string, Cover, number[], number, number][] = [
    ["prime-oak-worktop", "upstand", [3000, 2400], 90, 17.95],
    ["prime-oak-worktop", "upstand", [1400, 1400], 45, 30.45],
    ["prime-oak-worktop", "upstand", [5600, 2385], 135, 30.45],
    ["gold-vein-compact", "splashback", [3000, 2400], 412.2, 17.95],
    ["gold-vein-compact", "upstand", [4000, 2400], 225, 30.45],
    ["gold-vein-compact", "upstand", [3990, 2385, 2385], 310.5, 42.95],
    ["gold-vein-compact", "upstand", [3500], 139.5, 17.95],
    ["gold-vein-compact", "upstand", [2000, 2000], 139.5, 30.45],
    ["gold-vein-compact", "upstand", [1400, 1400, 1300], 139.5, 42.95],
    ["pure-white-laminate", "upstand", [3000, 2400], 99, 17.95],
    ["volcanic-gold-compact", "splashback", [1900, 1900], 408.5, 30.45],
    ["volcanic-gold-compact", "splashback", [2400, 1500], 408.5, 30.45],
    ["volcanic-gold-compact", "upstand", [3000, 1000], 118.75, 30.45],
    ["full-stave-deluxe-oak-worktop", "upstand", [1800, 900], 77.04, 30.45],
    ["full-stave-deluxe-oak-worktop", "upstand", [4000, 1900], 162, 17.95],
    ["greek-marble-laminate", "splashback", [3000, 1050], 124.44, 30.45],
    ["athena-marble-compact", "splashback", [2900], 184.5, 17.95],
  ];
  it.each(same)("%s %s for %j", (product, cover, walls, bars, cutting) => {
    expect(plan(product, cover, walls)).toEqual([bars, cutting]);
  });
  it("allows for the blade, which the calculator does not", () => {
    // It gets two 1,500mm pieces out of one 3,000mm length. The saw takes 4mm.
    expect(plan("prime-oak-worktop", "upstand", [1500, 1500])[0]).toBe(90);
    expect(plan("prime-oak-worktop", "upstand", [1500, 1496])[0]).toBe(45);
  });
  it("never joins a wall that one length would cover, which the calculator does to save £7.50", () => {
    const p = planStrips(need(4200, 4150), stripsOf("bella-bianche-compact", "upstand"), true);
    expect(p.lengths.map((l) => l.strip.length)).toEqual([4200, 4200]);
    expect(p.joins).toBe(0);
  });
});

describe("how much each wall needs", () => {
  it("runs to the corner, less the thickness of what is on the other wall", () => {
    const d = kitchen("prime-oak-worktop", 3000, 2400);
    expect(wallsOf(d).map((w) => [w.id, w.length])).toEqual([["A", 3000], ["B", 2380]]);
    expect(wallsOf({ ...d, walls: { B: d.walls.B } }).map((w) => w.length)).toEqual([3000, 2400]);
  });
  it("covers the back of one worktop on its own", () => {
    const d: Design = { ...singleDesign(), walls: { A: { cover: "upstand", height: 80 } } };
    expect(wallsOf(d)).toMatchObject([{ name: "Back of your worktop", length: 2000 }]);
    expect(quote(d).groups.at(-1)!.lines).toMatchObject([{ label: "Upstand", detail: "1 × 3M x 80 x 20mm | For Your worktop 2000mm", price: 4500 }]);
  });
  it("adds up in the summary, whole or cut to size", () => {
    const d = kitchen("gold-vein-compact", 3990, 2400);
    const lines = (x: Design) => quote(x).groups.find((g) => g.id === "finish")!.lines.map((l) => [l.label, l.price]);
    expect(lines(d)).toEqual([["Upstand", 8550], ["Upstand", 13950]].sort((a, b) => Number(b[1]) - Number(a[1])));
    expect(lines({ ...d, trim: true }).at(-1)).toEqual(["Cut upstands to size", 3045]);
    expect(quote({ ...d, trim: true }).total - quote({ ...d, walls: {} }).total).toBe(22500 + 3045);
  });
  it("keeps every piece inside its length, with nothing lost, whatever the walls", () => {
    for (const product of ["prime-oak-worktop", "gold-vein-compact", "full-stave-deluxe-oak-worktop", "volcanic-gold-compact"])
      for (let i = 0; i < 60; i++) {
        const walls = [400 + ((i * 611) % 5600), 300 + ((i * 397) % 3700), 300 + ((i * 233) % 3700)];
        for (const cutting of [true, false]) {
          const p = planStrips(need(...walls), stripsOf(product, "upstand"), cutting);
          for (const l of p.lengths) expect(l.parts.reduce((a, x) => a + x.length, 0) + 4 * (l.parts.length - 1) + l.rest).toBe(l.strip.length);
          expect(need(...walls).map((n) => p.lengths.flatMap((l) => l.parts).filter((x) => x.wall === n.wall).reduce((a, x) => a + x.length, 0))).toEqual(walls);
          expect(Math.min(...p.lengths.flatMap((l) => l.parts.map((x) => x.length)))).toBeGreaterThanOrEqual(300);
        }
      }
  });
  it("is quick enough to work out while somebody types", () => {
    const t = performance.now();
    planStrips(need(5990, 5380, 5380), stripsOf("full-stave-deluxe-oak-worktop", "upstand"), true);
    expect(performance.now() - t).toBeLessThan(150);
  });
  it("tells the 3D where the pieces go", () => {
    const d = kitchen("prime-oak-worktop", 5600, 2400);
    expect(piecesOn(d, "A")).toEqual([3000, 2600]);
    expect(stripGroups(d)[0].plan.joins).toBe(1);
  });
});

it("travels in a link, and old links with upstands on every wall still open", () => {
  const d = { ...kitchen("gold-vein-compact", 3990, 2400, "splashback"), trim: true };
  const back = readDesign(JSON.parse(JSON.stringify(slim(d))))!;
  expect([back.walls, back.trim, quote(back).total]).toEqual([d.walls, true, quote(d).total]);
  const old = readDesign({ shape: "l-left", product: "prime-oak-worktop", upstands: true })!;
  expect(old.walls).toEqual({ A: { cover: "upstand", height: 80 }, B: { cover: "upstand", height: 80 }, C: { cover: "upstand", height: 80 } });
  expect(readDesign({ shape: "l-left", walls: { A: { cover: "splashback", height: 600 }, B: "x" } })!.walls).toEqual({});
  expect(withShape(d, "single").walls).toEqual({});
});
