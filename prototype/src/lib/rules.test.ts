import { describe, expect, it } from "vitest";
import { newDesign, defaultSizes, readDesign, SINK_FIT, HOB, type Design, type Shape } from "./design";
import { at, finishedLength, islandClearance, layout, toLocal } from "./layout";
import { bestSaving, planTop, quote, upstandLengths } from "./pricing";
import { issues, nearestLeft, needsJoin, place, roomFor, topOf } from "./rules";

const withSink = (d: Design, p = {}): Design => ({
  ...d,
  sink: { ...place(d, "sink", SINK_FIT.under)!, fit: "under", own: false, radius: 20, tap: true, ...p },
});
const withHob = (d: Design, p = {}): Design => ({ ...d, hob: { ...place(d, "hob", HOB)!, ...p } });
const size = (d: Design, id: "A" | "B" | "I", length: number, depth = d.sizes[id].depth): Design => ({
  ...d,
  sizes: { ...d.sizes, [id]: { length, depth } },
});

describe("the prices in the Figma screens", () => {
  const d = newDesign();
  it("boards only", () => expect(quote(d).boards).toBe(77425));
  it("measurements", () => expect(quote(d).total).toBe(79220));
  const features = { ...withHob(d), cornerJoint: true };
  it("hob and corner joint", () => expect(quote(features).total).toBe(93120));
  it("sink and tap", () => expect(quote(withSink(features)).total).toBe(101220));
  it("review, with upstands", () => {
    const q = quote({ ...withSink(features), upstands: true });
    expect(q.total).toBe(110220);
    expect(q.offcuts[0]).toEqual({ length: 216, width: 620 });
  });
  it("a 4,600 mm wall worktop without an island", () => {
    const long = { ...size(d, "A", 4605), island: false };
    const q = quote(long);
    expect(q.total).toBe(79570);
    const p = q.plans.A!;
    expect(p.ok && p.pieces.map((x) => x.length)).toEqual([3000, 1600]);
    expect(needsJoin(long)).toHaveLength(1);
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
      const full = withHob(withSink(d));
      expect(issues(full)).toEqual([]);
    });
  }
  it("counts upstands in 3 m lengths", () => {
    expect(upstandLengths(newDesign())).toBe(2);
    expect(upstandLengths({ ...newDesign(), shape: "u", sizes: defaultSizes("u") })).toBe(4);
  });
});

describe("cutting rules", () => {
  const d = newDesign();
  it("keeps 40 mm in front of the sink and offers the usual distance", () => {
    const bad = withSink(d, { front: 35 });
    const [i] = issues(bad);
    expect(i).toMatchObject({ field: "front", title: "The sink is too close to the front edge" });
    expect(i.fix!.design.sink!.front).toBe(85);
    expect(issues(i.fix!.design)).toEqual([]);
    expect(issues(withSink(d, { front: 40 }))).toEqual([]);
  });
  it("keeps 40 mm behind the hob", () => {
    expect(issues(withHob(d, { front: 90 }))).toEqual([]);
    const [i] = issues(withHob(d, { front: 91 }));
    expect(i.title).toBe("The hob is too close to the back");
    expect(issues(i.fix!.design)).toEqual([]);
  });
  it("keeps clear of the corner, where worktop B meets the front of A", () => {
    expect(issues(withSink(d, { left: 670 }))).toEqual([]);
    const [i] = issues(withSink(d, { left: 669 }));
    expect(i.title).toBe("The sink is too close to the corner joint");
    expect(i.fix!.design.sink!.left).toBe(670);
  });
  it("keeps 50 mm at an open end", () => {
    expect(issues(withSink(d, { left: 2450 }))).toEqual([]);
    expect(issues(withSink(d, { left: 2451 }))[0].title).toBe("The sink is too close to the end");
  });
  it("has a smallest cut-out", () => {
    expect(issues(withSink(d, { own: true, w: 199 }))[0]).toMatchObject({ field: "w", title: "That cut-out is too small" });
    expect(issues(withSink(d, { own: true, w: 200, d: 200 }))).toEqual([]);
  });
  it("keeps the sink and hob apart", () => {
    const both = withHob(withSink(d, { left: 1000 }), { top: "A", left: 1500 });
    const found = issues(both);
    expect(found.length).toBeGreaterThan(0);
    expect(issues(found[0].fix!.design)).toEqual([]);
  });
  it("keeps cut-outs off an in-line joint", () => {
    const long = withSink(size(d, "A", 4605), { left: 2800 });
    const [i] = issues(long);
    expect(i.title).toBe("The sink is too close to the joint");
    expect(issues(i.fix!.design)).toEqual([]);
  });
  it("says when nothing fits", () => {
    const top = topOf(size(d, "I", 500), "I")!;
    expect(nearestLeft(roomFor(d, top, "sink"), 500, 0)).toBeNull();
  });
  it("catches a cut-out left on a worktop that was removed", () => {
    const s = withSink({ ...d }, { top: "I", left: 400 });
    expect(issues({ ...s, island: false })[0].title).toBe("Your sink is on a worktop you removed");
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

describe("boards", () => {
  it("never uses a sold out board", () => {
    const p = planTop(1500, 930, 27);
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
    const d = withHob(withSink(newDesign()));
    expect(readDesign(JSON.parse(JSON.stringify(d)))).toEqual(d);
  });
  it("survives rubbish", () => {
    expect(readDesign(null)).toBeNull();
    expect(readDesign({ shape: "hexagon" })).toBeNull();
    const d = readDesign({ shape: "u", sizes: { A: { length: "x", depth: -4 } }, sink: { w: 1e9, top: "Z" }, holes: [null, 4] })!;
    expect(d.sizes.A.length).toBe(4010);
    expect(() => [quote(d), issues(d)]).not.toThrow();
  });
});
