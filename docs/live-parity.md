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
| 1 | Cut to size | Yes | **Done, waiting for the user to test it** |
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

### More of what live does

Read on 30 December 2026, second visit.

- A leftover is offered from 20mm: cutting 2000 to 1976mm offers one, 1977mm does not.
- Bigger than the board: "Cut to size: length (2500mm) exceeds the stock board's length (2000mm)".
- Under 20mm offcuts: "Offcut 1: length and width must be at least 20mm".
- They fit one by one but not together: "Offcut 2: doesn't fit in the material left after the main cut and the earlier
  kept offcuts. Make it smaller, remove it, or decline an earlier offcut".
- No more than ten: "You can keep up to 10 offcuts from one board."
- Offcuts are never turned round to fit. The grain runs along the length.
- **A cut that would spoil a feature already on the worktop is stopped**, with that feature's own message.
- The same goes for shrinking an offcut that has a feature: "Offcut 1: Hob cutout: move it left or reduce its length…".
- Removing an offcut removes its features, without asking. The rest are renumbered and keep theirs. So does choosing
  "As it is" or "No", and deleting Cut to size, which goes back to the whole board.
- An offcut's errors are the same as a worktop's. Its button says "Add to Offcut".
- T-bars are priced by the width **after** cutting: £40 for 620mm cut from a 1240mm board.
- The summary lists each offcut as "Additional cut", then its features, and gives each one its own drawing.

### Built

All of the above, for kitchen layouts and "Just one worktop". The user's own order on live, a 3M board with two offcuts
and five features on them, comes to the same £1,317.05. It is one of the tests in `lib/offcuts.test.ts`.

- [x] Keep the board the customer picked. Typing a size asks us to choose again. "Cut from" shows the board and changes it
- [x] Custom offcuts are pieces with their own tab, 3D view, prices, drawing and features
- [x] Offcuts are checked for fit, with live's messages, limits, ten at most and the locked size
- [x] The rest of the board shows dashed, with the offcuts drawn on it
- [x] A cut that would spoil a feature is stopped
- [x] Links made before this still open
- [x] "Just one worktop" can be cut down to 20mm, as on live. Kitchens keep 300 x 200mm

**Different from live, on purpose**

- Live says "or up to 0mm wide at full length" when there is no strip. We leave that half out.
- Live allows a 600mm curve on both ends of a 150mm offcut. Ours stops curves and corners that would run past each other.
- Live shows "Cut to Size £98.95" with the offcuts' features inside. Our list always shows each line at its own price.
  The panel's "Adds to your total" includes everything, as live's does.
- Under each offcut, the panel says how many features go with it if it is removed.
- "Save £…" can suggest a cheaper board for the same size. Not while offcuts are being kept.
- In a kitchen, one board can make several worktops. What is left of it is offered from each of them, as it is or in a
  custom size. The offcuts are listed with the worktop the board is counted with, and the board stays shared, so each
  one adds only £12.50.
- In a kitchen, the cut cannot be deleted, because the size comes from the wall.

### Not looked at yet on live

- Cut to size on compact laminate and solid surface, and on a phone

## Several worktops, names and saving

Seen on live on 30 December 2026.

- [ ] **Any number of worktops.** "Add Worktop", or "Customise another worktop" on the summary, starts again at
      material, worktop and size, with a tab for each. Ours has up to four, set by the kitchen shape, or just one.
- [ ] **A different material for any of them.** In a kitchen ours allows it only for the piece that stands apart,
      because joined worktops must sit level. That decision stands for joined worktops.
- [ ] **Rename a worktop**, with the pencil on its tab.
- [ ] **Save** asks for an email address, and sends a link to carry on. Ours makes a link to share.
- [ ] The summary has a tab for each worktop, Edit Worktop, a quantity column and "Total for all worktops".

Live sells three materials: solid wood, compact laminate and solid surface. Laminate is ours only, agreed for launch.

## Prices

Checked against the price list inside the live builder on 30 December 2026: 646 boards, 22 charges and every sink.
`prototype/scripts/check_live.py` does it again. Fixed that day:

- T-bars go up **at** 720, 930 and 1240mm. Ours went up just after each stock width, so 800mm was £10 too much
- Ash 4M x 720 x 40mm was missing
- Sinks we sell have their own corner radius, not 15mm for all
- Two holes cannot overlap, and a piece can have two angled cuts at most

Live adds up unrounded prices, and we round each line to a penny, so a total could differ by a penny.

## The cut-list calculator

Compared on 30 December 2026. "Enter my measurements" now shares boards between worktops the same way. Two differences:

- **Cutting charge.** The calculator charges £17.95 once for the whole order. The live builder, and ours, charge it once
  for each board. For a U in two 4M boards that is £831.45 or £836.90.
- **Blade.** The calculator says two 2,000mm worktops come from one 4,000mm board. The saw takes 4mm, so ours says no,
  and so does the live builder.

Ours also joins worktops longer than 4M, which the calculator will not price.

## How to compare a tool

1. Open live in a clean tab and choose the same worktop, board and size in both. [Reading live](how-worktops-are-made.md#reading-live)
   has the traps.
2. Try each choice, then: the smallest and biggest sizes, one step past each, empty boxes, adding, editing, deleting,
   "I'll confirm later", and two features that clash.
3. Write down exact messages, when the button is off, the price at each step, and what the selection and summary say.
4. Do it again on an offcut, on compact laminate and at phone size.
5. List the gaps here, build them with tests, then compare once more.

**Never press "Finalise and Add to basket" on live.**
