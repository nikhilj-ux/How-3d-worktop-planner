import { describe, expect, it } from "vitest";
import { newDesign, type Design, type Shape } from "./design";
import { fixings, meets, seamOf } from "./joints";
import { at, layout } from "./layout";
import { edgeCorner } from "./outline";

const kitchen = (shape: Shape): Design => ({ ...newDesign(), shape });

describe("butt joints", () => {
  it("go in the corner of an L, both corners of a U, and nowhere else", () => {
    const count = (s: Shape) => layout(kitchen(s)).tops.flatMap(meets).length;
    expect([count("straight"), count("galley"), count("l-left"), count("l-right"), count("u")]).toEqual([0, 0, 2, 2, 4]);
  });
  it("line up on both worktops, so each bolt meets its other half", () => {
    for (const shape of ["l-left", "l-right", "u"] as const) {
      const { tops } = layout(kitchen(shape));
      for (const t of tops)
        for (const m of meets(t)) {
          const o = tops.find((x) => x.id === m.other)!;
          const back = meets(o).find((x) => x.other === t.id)!;
          const mine = seamOf(tops, t, m.spot);
          const theirs = seamOf(tops, o, back.spot);
          for (const k of ["a", "b"] as const) {
            const p = at(t, ...mine[k]);
            const q = at(o, ...theirs[k]);
            expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(0.01);
          }
        }
    }
  });
  it("stay on the worktop when nothing meets it there", () => {
    const { tops } = layout(kitchen("straight"));
    const i = tops.find((t) => t.id === "I")!;
    for (const s of ["top-left", "top-center", "top-right", "bottom-right"] as const) {
      const { a, b } = seamOf(tops, i, s);
      for (const [u, v] of [a, b]) expect(u >= 0 && u <= i.length && v >= 0 && v <= i.depth).toBe(true);
    }
  });
  it("have three dowels a side, as on the live builder, clear of the bolts", () => {
    expect(fixings("cookie")).toMatchObject({ bolts: [], dowels: { length: 3 } });
    expect(fixings("standard")).toMatchObject({ bolts: { length: 3 }, dowels: [] });
    const { bolts, dowels } = fixings("combo");
    expect(dowels).toHaveLength(3);
    for (const b of bolts) for (const d of dowels) expect(Math.abs(b - d) * 600).toBeGreaterThan(60);
  });
});

describe("looking at an edge", () => {
  const tops = (s: Shape) => layout(kitchen(s)).tops;
  const of = (s: Shape, id: string) => tops(s).find((t) => t.id === id)!;
  it("picks an open end that is not shaped, so the end shows the profile from the side", () => {
    expect(edgeCorner(of("l-left", "A"), ["face"])).toEqual({ end: "right", row: "face" });
    expect(edgeCorner(of("l-left", "I"), ["face", "right"])).toEqual({ end: "left", row: "face" });
    expect(edgeCorner(of("l-left", "I"), ["left"])).toEqual({ end: "left", row: "face" });
    expect(edgeCorner(of("l-left", "I"), ["back"])).toEqual({ end: "right", row: "back" });
    expect(edgeCorner(of("l-left", "I"), [])).toEqual({ end: "right", row: "face" });
  });
  it("copes with a worktop between two others, which has no open end", () => {
    expect(edgeCorner(of("u", "A"), ["face"]).end).toBeNull();
  });
});
