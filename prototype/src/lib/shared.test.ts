import { describe, expect, it } from "vitest";
import { newDesign, offcutDesign, offcutsOf, pickedBoard, readDesign, slim, withBoard, withFeature, withoutCut, withProduct, withShape, type Design, type TopId } from "./design";
import { layout } from "./layout";
import { BLADE, fit } from "./offcuts";
import { cutsOf, cutTotal, isExtra, keepsOffcut, ownerOf, planOf, quote, withOffcuts } from "./pricing";
import { issues, topOf } from "./rules";

const wall = (id: "A" | "B", length: number, depth = 620) => ({ [id]: { length, depth } });
/** An L whose worktops finish at these lengths. */
const L = (a: number, b: number): Design => ({ ...newDesign(), shape: "l-left", island: false, sized: true, sizes: { ...newDesign().sizes, ...wall("A", a + 5), ...wall("B", b + 625) } });
const T = (d: Design, id: TopId) => topOf(d, id)!;
const keep = (d: Design, from: TopId, length: number, width: number) => withOffcuts(d, T(d, from), true, [{ id: 1, length, width }]);
const sizes = (d: Design) => quote(d).groups.map((g) => [g.title, g.size ?? g.from, g.price]);

describe("offcuts from a board that several worktops share", () => {
  // 2,400 and 1,200mm from one 4M: 392mm is left, less a blade.
  const d = L(2400, 1200);
  it("starts from two worktops on one board", () => {
    expect(isExtra(planOf(d, T(d, "B")), "B")).toBe(true);
    expect(sizes(d)[1]).toEqual(["Worktop B", "Cut from the same board as Worktop A", null]);
  });
  it.each(["A", "B"] as const)("can be kept in a custom size from Worktop %s, for one more cut and nothing else", (from) => {
    const k = keep(d, from, 390, 600);
    expect(quote(k).total - quote(d).total).toBe(1250);
    expect(sizes(k)).toEqual([sizes(d)[0], ["Worktop A, Offcut 1", "390mm x 600 x 40mm", 1250], sizes(d)[1]].map((x, i) => (i === 1 ? [x[0], expect.any(String), x[2]] : x)));
    expect(issues(k)).toEqual([]);
    expect(offcutDesign(k, "A", 1)).not.toBeNull();
    // Both panels show the same answer, and count it.
    expect([keepsOffcut(k, planOf(k, T(k, "A")), "A"), keepsOffcut(k, planOf(k, T(k, "B")), "B")]).toEqual([true, true]);
    expect(cutTotal(k, T(k, "B")) - cutTotal(d, T(d, "B"))).toBe(1250);
  });
  it("counts the other worktop when it checks the size", () => {
    // It would fit if only Worktop A were cut from this board.
    const k = keep(d, "A", 1000, 600);
    const [i] = issues(k);
    expect([i.top, i.target, i.item]).toEqual(["A", "cut", 1]);
    expect(i.title).toBe("Offcut 1: doesn't fit in the material remaining from the stock board after this cut (the biggest left is 392 × 620mm)");
  });
  it("goes back to our choice of board without them", () => {
    const k = keep(d, "B", 390, 600);
    for (const custom of [true, false]) {
      const back = withOffcuts(k, T(k, "A"), custom, null);
      expect([back.boards, back.shared, sizes(back)]).toEqual([{}, {}, sizes(d)]);
    }
    const gone = withoutCut(k, "A");
    expect([gone.sizes, sizes(gone)]).toEqual([d.sizes, sizes(d)]);
  });
  it("stays on the board when a size changes, and leaves it when it no longer fits", () => {
    const k = keep(d, "A", 100, 600);
    const at = (b: number) => ({ ...k, sizes: { ...k.sizes, ...wall("B", b + 625) } });
    expect(isExtra(planOf(at(1300), T(at(1300), "B")), "B")).toBe(true);
    const long = at(2000);
    expect(planOf(long, T(long, "B"))).toMatchObject({ ok: true, pieces: [{ board: { length: 2000 } }] });
    expect(offcutsOf(long, "A")).toHaveLength(1);
    expect(pickedBoard(long, "A")!.length).toBe(4000);
  });
  it("lets either worktop have a board of its own", () => {
    const k = keep(d, "A", 100, 600);
    const b = withBoard(k, "B", { length: 1500, width: 620 });
    expect(b.shared).toEqual({});
    expect(quote(b).groups.map((g) => g.price)).toEqual([39425, 1250, expect.any(Number)]);
    expect(withBoard(k, "A", { length: 3000, width: 620 }).shared).toEqual({});
  });
  it("keeps what is left as it is, whichever worktop asked", () => {
    const k = withOffcuts(d, T(d, "B"), true, null);
    expect(quote(k).total).toBe(quote(d).total);
    expect(quote(k).groups[0].lines[0].detail).toContain("Offcut: Receive as it is");
    const no = withOffcuts(k, T(k, "A"), false, null);
    expect(quote(no).groups[0].lines[0].detail).not.toContain("Offcut");
  });
  it("travels in a link, and lets go when the shape or worktop changes", () => {
    const k = keep(d, "A", 390, 600);
    const back = readDesign(JSON.parse(JSON.stringify(slim(k))))!;
    expect(sizes(back)).toEqual(sizes(k));
    expect(withShape(k, "u").shared).toEqual({});
    for (const p of ["gold-vein-compact", "walnut-worktop", "pure-white-laminate"]) expect(() => quote(withProduct(k, p))).not.toThrow();
    // A link that says something impossible is just ignored.
    expect(quote(readDesign({ ...slim(d), shared: { A: ["A", "Z", "B"], B: ["A"] } })!).total).toBe(quote(d).total);
  });
});

describe("every kitchen", () => {
  const any = (i: number): Design => {
    const shape = (["l-left", "l-right", "u", "galley"] as const)[i % 4];
    const len = (n: number, lo: number, hi: number) => lo + ((i * n) % (hi - lo));
    const d = withProduct(newDesign(), ["prime-oak-worktop", "gold-vein-compact", "walnut-worktop"][i % 3]);
    const depth = d.sizes.A.depth;
    return { ...d, shape, island: shape !== "galley" && i % 2 === 0, sized: true, sizes: { A: { length: len(397, 2400, 3900), depth }, B: { length: len(211, 1000, 2900), depth }, C: { length: len(131, 1000, 2900), depth }, I: { length: len(173, 600, 1500), depth: 700 } } };
  };
  it("offers a custom size wherever something is left, from every worktop, for £12.50 and on the same boards", () => {
    let shared = 0;
    for (let i = 0; i < 80; i++) {
      const d = any(i);
      for (const t of layout(d).tops) {
        const plan = planOf(d, t);
        if (!plan.ok || plan.pieces.length > 1) continue;
        const owner = ownerOf(plan, t.id);
        const cuts = cutsOf(plan, t);
        const [first] = fit(cuts, []).rest;
        if (!first) continue;
        if (plan.share) shared++;
        const k = withOffcuts(d, t, true, [{ id: 1, ...first }]);
        expect(offcutsOf(k, owner), `${i} ${t.id}`).toHaveLength(1);
        expect(quote(k).total - quote(d).total, `${i} ${t.id}`).toBe(1250);
        expect(issues(k).filter((x) => x.target === "cut")).toEqual([]);
        // Nothing overlaps, and everything is inside the board.
        const [c] = cutsOf(planOf(k, t), t);
        const boxes = [{ x: 0, y: 0, ...c.main }, ...fit([c], offcutsOf(k, owner)).spots!.map((s) => ({ x: s.x, y: s.y, ...(s.id < 0 ? c.also![-2 - s.id] : offcutsOf(k, owner)[0]) }))];
        expect(boxes).toHaveLength(2 + (c.also?.length ?? 0));
        boxes.forEach((a, n) => {
          expect(a.x + a.length <= c.board.length && a.y + a.width <= c.board.width).toBe(true);
          for (const b of boxes.slice(n + 1)) expect(a.x + a.length + BLADE <= b.x || b.x + b.length + BLADE <= a.x || a.y + a.width + BLADE <= b.y || b.y + b.width + BLADE <= a.y).toBe(true);
        });
      }
    }
    expect(shared).toBeGreaterThan(20);
  });
  it("leaves an offcut kept before this change where it was", () => {
    const d = withFeature(L(2400, 1200), "A", "cut", { keep: true, custom: [{ id: 1, length: 300, width: 620 }], note: "" });
    expect(quote(d).groups.map((g) => g.price !== null)).toEqual([true, true, true]);
  });
});
