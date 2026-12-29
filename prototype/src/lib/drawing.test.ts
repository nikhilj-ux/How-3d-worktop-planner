import { describe, expect, it } from "vitest";
import { newDesign, noFeatures, type Design, type Features, type Shape, type TopId } from "./design";
import { boxOfDot, boxOfLabel, drawing, hits, numbers, sheet, type Mark } from "./drawing";
import { layout } from "./layout";
import { quote } from "./pricing";
import { topOf } from "./rules";

const note = "";
const make = (f: Partial<Features>, top: TopId = "A", more: Partial<Design> = {}): Design => {
  const d = { ...newDesign(), sizes: { A: { length: 3005, depth: 620 }, B: { length: 2405, depth: 620 }, C: { length: 2405, depth: 620 }, I: { length: 2000, depth: 620 } }, ...more };
  return { ...d, features: { ...d.features, [top]: { ...noFeatures(), ...f } } };
};
const draw = (d: Design, top: TopId = "A") => {
  const { tops } = layout(d);
  return drawing(d, tops, tops.find((t) => t.id === top)!);
};
const of = (d: Design, id: Mark["id"], top: TopId = "A") => draw(d, top).marks.filter((m) => m.id === id);
const hob = { left: 1700, back: 70, w: 560, d: 490, later: false, note };

/** Everything at once, as in the live summary the team shared: a curved end, an angled cut, a tap hole and a hob close together. */
const crowded: Partial<Features> = {
  hob: { left: 200, back: 200, w: 100, d: 100, later: false, note },
  holes: { items: [{ id: 1, left: 100, back: 100, dia: 50, later: false }, { id: 2, left: 420, back: 90, dia: 35, later: false }, { id: 3, left: 480, back: 90, dia: 35, later: false }], note },
  joints: { type: "cookie", spots: ["top-left", "top-center", "top-right", "middle-left", "middle-right", "bottom-left", "bottom-center", "bottom-right"], note },
  bar: { brackets: 3, note },
  oil: { coats: 5, note },
  ellipse: { ends: ["left"], depth: 100, later: false, note },
  angled: { items: [{ id: 1, edge: "face", corner: "face-right", depth: 100, later: false }], note },
  edge: { profile: "pencil-top", sides: ["face", "back", "left", "right"], note },
};

describe("the cutting drawing", () => {
  it("measures the way customers type it: from the left, and from the back", () => {
    const [m] = of(make({ hob }), "hob");
    expect(m.dims).toEqual([{ side: "top", stops: [0, 1700, 2260] }, { side: "right", stops: [0, 70, 560] }]);
    const [h] = of(make({ holes: { items: [{ id: 1, left: 700, back: 90, dia: 35, later: false }], note } }), "holes");
    expect(h).toMatchObject({ n: "1", text: "35 dia.", dims: [{ side: "top", stops: [0, 700] }, { side: "left", stops: [0, 90] }] });
  });
  it("shows the finished length and width of every worktop", () => {
    const d = make({});
    for (const t of layout(d).tops) {
      const texts = sheet(draw(d, t.id), 700).labels.map((l) => l.text.replace(",", ""));
      expect(texts).toContain(String(t.length));
      expect(texts).toContain(String(t.depth));
    }
  });
  it("shows how far an angled cut goes, at the end where it is deepest", () => {
    const [m] = of(make({ angled: crowded.angled }), "angled");
    expect(m.dims).toEqual([{ side: "left", stops: [520, 620] }]);
  });
  it("keeps the T-bars and dowels on the wood that is left after an angled cut", () => {
    const g = draw(make({ bar: crowded.bar, joints: crowded.joints, angled: crowded.angled }, "I"), "I");
    // The cut runs from nothing at the right end to 100mm at the left.
    const front = (x: number) => g.depth - 100 * (1 - x / g.length);
    for (const u of g.under) for (const [x, y] of u.shapes.flat()) expect(y).toBeLessThanOrEqual(front(x) + 3);
    expect(g.under.find((u) => u.id === "bar")!.shapes).toHaveLength(3);
  });
  it("numbers features the same as the priced list, and leaves out oiling and cutting to size", () => {
    const d = make(crowded, "I");
    const num = numbers(d, topOf(d, "I")!);
    const listed = quote(d).groups.find((g) => g.id === "I")!.lines.map((l) => l.id).filter((id) => id && id !== "cut" && id !== "oil");
    expect(Object.keys(num)).toEqual(listed);
    expect(Object.values(num)).toEqual(listed.map((_, i) => i + 1));
  });
  it("never draws a guess as a cut", () => {
    const d = make({ hob: { ...hob, later: true }, holes: { items: [{ id: 1, left: 700, back: 90, dia: 35, later: true }], note } });
    const g = draw(d);
    expect(g.lines).toEqual([]);
    expect(g.pieces[0].holes).toEqual([]);
    expect(g.marks.filter((m) => m.id).map((m) => [m.later, m.dims.length, m.text])).toEqual([[true, 0, "To confirm"], [true, 0, "To confirm"]]);
  });
  it("says which worktop each end or front edge joins", () => {
    const d = make({}, "A", { shape: "u" });
    expect(draw(d).joins.map((j) => j.text)).toEqual(["Joins Worktop B", "Joins Worktop C"]);
    expect(draw(d, "B").joins).toMatchObject([{ side: "right", text: "Joins Worktop A" }]);
  });
  it("shows where a worktop longer than one board is joined", () => {
    const g = draw(make({}, "A", { shape: "straight", sizes: { ...newDesign().sizes, A: { length: 5205, depth: 620 } } }));
    const [m] = g.marks;
    expect(m.text).toBe("Two boards join here");
    expect(m.dims[0].stops).toHaveLength(3);
  });

  it("never lets one label cover another, however crowded or narrow", () => {
    const sets: [string, Design, TopId][] = [
      ["crowded island", make(crowded, "I"), "I"],
      ["crowded L", make(crowded), "A"],
      ["sink with a tap and grooves", make({ hob, sink: { left: 700, back: 135, w: 500, d: 400, later: false, own: true, fit: "under", series: null, model: null, radius: 15, tap: { center: true, later: false, left: 0, back: 0, dia: 35 }, grooveLeft: 350, grooveRight: 400, note } }), "A"],
      ["corners", make({ radius: { corners: ["back-left", "back-right", "face-left", "face-right"], same: false, r: { "back-left": 20, "back-right": 300, "face-left": 100 }, later: false, note } }, "I"), "I"],
      ...(["straight", "l-left", "l-right", "u", "galley"] as Shape[]).map((shape): [string, Design, TopId] => [shape, make({ hob }, "A", { shape }), "A"]),
      ["short", make({}, "I", { sizes: { ...newDesign().sizes, I: { length: 300, depth: 620 } } }), "I"],
    ];
    for (const [name, d, top] of sets)
      for (const width of [620, 700, 930, 1400]) {
        const s = sheet(draw(d, top), width);
        const all = [...s.labels.map((l) => ({ what: l.text, r: boxOfLabel(l) })), ...s.dots.map((p) => ({ what: `(${p.n})`, r: boxOfDot(p) }))];
        const clash = all.flatMap((a, i) => all.slice(i + 1).filter((b) => hits(a.r, b.r, -0.5)).map((b) => `${name} at ${width}: ${a.what} on ${b.what}`));
        expect(clash).toEqual([]);
        for (const { what, r } of all) expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= s.w && r.y + r.h <= s.h, `${name} at ${width}: ${what} is off the sheet`).toBe(true);
      }
  });
  it("says so when there is no room for a size, instead of leaving it out quietly", () => {
    const d = make(crowded, "I");
    const count = (w: number) => {
      const s = sheet(draw(d, "I"), w);
      const named = draw(d, "I").marks.filter((m) => m.text).length;
      const shown = named - s.missed.length;
      expect(s.labels.filter((l) => l.id && !/^[\d,.]+$/.test(l.text)).length).toBe(shown);
      return s.missed.length;
    };
    expect(count(1900)).toBeLessThanOrEqual(count(620));
  });
});
