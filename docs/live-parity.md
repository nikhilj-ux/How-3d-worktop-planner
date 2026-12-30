# Matching live, tool by tool

The aim: every feature works the way it does on the live Custom Worktop Builder (CWB),
https://builder.houseofworktops.co.uk. Fields, options and prices are in
[Features on the live builder](live-builder-features.md). This page is about **how things behave**, and what ours is
missing. Tick things off here as they are done.

Issues: [Cut to size](https://github.com/nikhilj-ux/How-3d-worktop-planner/issues/20), [the other tools](https://github.com/nikhilj-ux/How-3d-worktop-planner/issues/21), [several worktops](https://github.com/nikhilj-ux/How-3d-worktop-planner/issues/22).

## Where each tool stands

"Fields copied" means names, options, limits and prices were read from live on 29 December 2026. It does **not** mean
the behaviour was compared. Expect to find gaps in every row that says "Not compared".

| Order | Tool | Fields copied | Behaviour compared with live |
| --- | --- | --- | --- |
| 1 | Cut to size | Yes | **Yes, 30 December 2026. Gaps below** |
| 2 | Edge profile | Yes | Look only, not every step |
| 3 | Oiling | Yes | Not compared |
| 4 | Steel reinforcement (T-bar) | Yes | Prices only |
| 5 | Ellipse ends | Yes | Not compared |
| 6 | Radius corners | Yes | Not compared |
| 7 | Hob cutout | Yes | Not compared |
| 8 | Sink cutout | Yes | Not compared |
| 9 | Tap/cable holes | Yes | Not compared |
| 10 | Butt joints | Yes | Placement and look only |
| 11 | Irregular/scribe cuts | Yes | Not compared |
| 12 | Angled cuts | Yes | Not compared |
| 13 | Bevel edge (compact, solid surface) | Compact only | Not compared |
| 14 | Order summary | Part | Drawing only |
| 15 | Several worktops, names, saving | No | Gaps below |

## Cut to size

Walked through on live on 30 December 2026: Prime Oak, 2M x 1240 x 40mm (£500.00), cut to 1500 x 620mm.

### What live does

1. The customer picks a board, and it **stays that board**. Cut to size works on it. The panel title says which piece:
   "Add Cut to size - 2M x 1240 x 40mm".
2. Length and Width start at the board's size. Minimum 20mm. "Add feature to worktop" is off until something changes.
3. One size changed is £17.95. Both changed is £30.45.
4. "Offcut Available: Do you want to receive the offcut?" starts on **No**.
5. **As it is** is free. It gets no tab, and neither the selection nor the summary mentions it.
6. **Custom size** is £12.50 for each offcut, even one trimmed both ways (300 x 300mm was £12.50).
   - A note gives the limits: "Each offcut can be up to 496mm long at full width, or up to 616mm wide at full length.
     All kept offcuts must fit on the board together."
   - The first one starts at the biggest end piece, 496 x 1240mm. More start at 0 x 0, and block the button until typed.
   - Too big: "Offcut 2: doesn't fit in the material remaining from the stock board after this cut (max 496mm long at
     full width, or max 616mm wide at full length)". The button is off.
   - Board used up: "Add another offcut" is off, with "No material is left on the board for another offcut."
   - The main Length and Width are locked while custom offcuts are chosen.
   - A bin removes each offcut.
7. **Each custom offcut becomes its own piece**, with a tab beside the main cut: "Main cut: 1.5M x 620 x 40mm",
   "Offcut 1: 0.496M x 1240 x 40mm", "Offcut 2: 1.5M x 600 x 40mm".
   - An offcut has its own drawing, its own list of features, and **every tool except Cut to size**. Its button says
     "Add to Offcut".
   - Its list starts with "Offcut: £12.50". The total is still for everything.
8. The selection says "1500 × 620mm · Offcuts kept: 2". The pencil opens Edit and Delete.
9. The drawing keeps the whole board as a dashed outline, so what was cut away is clear.
10. The tool list shows an "Added" tick, and a message says "Cut to size added".

### What ours is missing

Build these for **kitchen layouts and "Just one worktop"**, in this order.

- [ ] **Keep the board the customer picked.** Ours always works out the cheapest board again (`bestBoard` in
      `lib/pricing.ts`), and a design has nowhere to store a board. Checked: a 2M x 1240 cut to 1500 x 620 quietly
      becomes a 1.5M x 620 board at £190.00, with no cut and no offcut. Everything below depends on this.
- [ ] **Custom offcuts become pieces** with their own tab, drawing, price list and features. Ours only stores a length
      and width (`OffcutPiece` in `lib/design.ts`). Features are kept by worktop A, B, C or I, so offcuts need their
      own ids.
- [ ] **Check that offcuts fit together** on what is left, allowing 4mm for each cut. Ours checks nothing: it accepted
      two of 1900 x 1200mm from a 1500 x 930mm board. Use live's messages.
- [ ] The note with the limits, "No material is left…", and the lock on the main size.
- [ ] New offcuts start at 0 x 0 on live. Ours start at 20 x 20, and stop at six.
- [ ] Show the pieces in 3D, in the cutting drawing and in the summary, each with its own features.
- [ ] Offcuts under 100mm are never offered by ours. Find out live's limit.
- [ ] Shared links and saved designs must still open, with the board and the pieces in them.
- [ ] Our smallest worktop is 300 x 200mm and live's is 20 x 20mm. This was on purpose for kitchens. Ask if "Just one
      worktop" should follow live.

### To decide with the user first

A kitchen layout starts from wall sizes, and there we choose the cheapest board for them. Suggested rule: **if they
picked a board, keep it. If they typed sizes, we choose, show which board it is, and let them change it.** "Save £…" can
still suggest a cheaper one.

### Not looked at yet on live

- What happens to features already on a worktop, or on an offcut, when the cut is changed or deleted
- A cut in one direction only, and turning an offcut round
- The summary with custom offcuts and their features
- Cut to size on compact laminate and solid surface
- Cut to size on a phone

## Several worktops, names and saving

Seen on live on 30 December 2026.

- [ ] **Any number of worktops.** "Add Worktop", or "Customise another worktop" on the summary, starts again at
      material, worktop and size, with a tab for each. Ours has up to four, set by the kitchen shape, or just one.
- [ ] **A different material for any of them.** In a kitchen ours allows it only for the piece that stands apart,
      because joined worktops must sit level. That decision stands for joined worktops.
- [ ] **Rename a worktop**, with the pencil on its tab.
- [ ] **Save** keeps a draft. It was not opened, so what it asks for is not known. Ours makes a link to share.
- [ ] The summary has a tab for each worktop, Edit Worktop, a quantity column and "Total for all worktops".

Live sells three materials: solid wood, compact laminate and solid surface. Laminate is ours only, agreed for launch.

## How to compare a tool

1. Open live in a clean tab and choose the same worktop, board and size in both. [Reading live](how-worktops-are-made.md#reading-live)
   has the traps.
2. Try each choice, then: the smallest and biggest sizes, one step past each, empty boxes, adding, editing, deleting,
   "I'll confirm later", and two features that clash.
3. Write down exact messages, when the button is off, the price at each step, and what the selection and summary say.
4. Do it again on an offcut, on compact laminate and at phone size.
5. List the gaps here, build them with tests, then compare once more.

**Never press "Finalise and Add to basket" on live.**
