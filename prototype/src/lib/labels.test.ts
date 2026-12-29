import { describe, expect, it } from "vitest";
import { join, spread, type Tag } from "./labels";

const tag = (id: string, x: number, y: number, p: Partial<Tag> = {}): Tag => ({ id, x, y, w: 66, h: 30, move: "up", ...p });
const hole = (n: number, x: number, y = 100, p: Partial<Tag> = {}) => tag(`h${n}`, x, y, { group: { key: "A-holes", name: "Hole", n }, ...p });

describe("labels", () => {
  it("joins holes that would overlap, and leaves the rest", () => {
    expect(join([hole(1, 100), hole(2, 120), hole(3, 400)]).map((j) => j.text)).toEqual(["Holes 1 and 2"]);
    expect(join([hole(1, 100), hole(2, 200)])).toEqual([]);
  });
  it("joins a chain, in number order", () => {
    expect(join([hole(3, 100), hole(1, 160), hole(2, 220)])[0].text).toBe("Holes 1, 2 and 3");
  });
  it("keeps the warning colour, and never joins different worktops", () => {
    expect(join([hole(1, 100, 100, { bad: true }), hole(2, 110)])[0].bad).toBe(true);
    expect(join([hole(1, 100), tag("b", 110, 100, { group: { key: "B-holes", name: "Hole", n: 1 } })])).toEqual([]);
  });
  it("shows two sides of one joint as one label", () => {
    const g = { group: { key: "joints", name: "Joint" } };
    expect(join([tag("a", 100, 100, g), tag("b", 105, 104, g)])[0].text).toBe("Joint");
  });
  it("turns back down rather than going above the top", () => {
    const y = spread([tag("a", 100, 100), tag("b", 100, 90)], 80);
    expect(y.get("a")).toBe(100);
    expect(y.get("b")).toBe(134);
  });
  it("moves a name off a measurement, which stays on its line", () => {
    const y = spread([tag("Worktop B", 100, 100)], 0, [{ x: 160, y: 100, w: 80, h: 30 }]);
    expect(y.get("Worktop B")).toBe(66);
    expect(y.size).toBe(1);
  });
  it("moves different labels clear of each other", () => {
    for (const move of ["up", "down"] as const) {
      const tags = [tag("a", 100, 100, { move }), tag("b", 120, 95, { move }), tag("c", 140, 105, { move }), tag("d", 400, 100, { move })];
      const y = spread(tags);
      const now = tags.map((t) => ({ ...t, y: y.get(t.id)! }));
      now.forEach((a, i) => now.slice(i + 1).forEach((b) => expect(Math.abs(a.x - b.x) >= 66 || Math.abs(a.y - b.y) >= 30).toBe(true)));
      expect(y.get("d")).toBe(100);
    }
  });
});
