# Features on the live builder

Read from https://builder.houseofworktops.co.uk on 29 December 2026, with Prime Oak, 2M x 1240 x 40mm.
**The prototype copies these names, fields, options, limits and prices.** If live changes, change this
page, `prototype/src/lib/features.ts` and `prototype/src/lib/catalogue.ts` together.

**This page lists fields. How the tools behave, and what ours is missing, is in [Matching live](live-parity.md).**

Every feature belongs to one piece: a worktop, or an offcut the customer keeps in a custom size. Every panel ends with an optional comment, "Adds to your total",
Cancel, and Add feature to worktop. "Later" means the panel has "I'll confirm my ... measurements later",
which hides the size and position boxes.

| Tool | Fields | Limits | Price |
| --- | --- | --- | --- |
| Cut to size | Length, Width. Then: receive the offcut? As it is, or custom sizes | 4mm blade loss, ±2mm | First cut on each worktop £17.95, then £12.50. Custom offcuts £12.50 each, even when trimmed both ways |
| Edge profile | One of six profiles. Back, Face, Left, Right | | £9.50 per metre of each side |
| Oiling | 3-Coat, or SmoothGuard 5X | | £25.20 or £36.00 per metre of length, whatever the width |
| Steel reinforcement (T-bar) | 1, 2 or 3 brackets | | By the width after cutting. Under 720mm: £40, £65, £76. From 720mm: £45, £68, £78. From 930mm: £55, £75, £95. From 1240mm: £65, £95, £115 |
| Ellipse ends | Left, Right. Later. Depth | 100mm to half the width. Not with a radius corner on the same end | £59.50 per end |
| Radius corners | Back Left, Back Right, Face Left, Face Right. Later. Same radius or per corner: 20, 30, 40, 60, 70, 80, 100, 120, 140 or custom | 5mm to half the width | £25.00 per corner |
| Hob cutout | Later. Position from the left, Position from the back, Length, Width | See below | £65.00 |
| Sink cutout | From the collection (type, series, model) or my own (type). Later. Length, Width, Position from the left, Position from the back, Radius of the cut-out corner. Addons | See below | £65.00, plus the sink |
| Tap/cable holes | For each hole: later, Position of centre from left, from back, Diameter | Centre 10mm from an edge, hole inside the worktop, 20 to 100mm across | £16.00 each |
| Butt joints | Butt joint, Cookie dowels, or both. Eight places around the edge | Add it to both worktops | £37, £30 or £58 per place |
| Irregular/scribe cuts | For each cut: later, Rectangle or Circle, Position from the left, from the back, then Length and Width, or Radius | 22mm or more | £48.00 per cut |
| Angled cuts | For each cut: later, worktop edge, Fixed corner, Depth | 1mm or more | £45.00 per cut |

## Sinks and hobs

- 100mm from the left and right ends, 50mm from the back and front. At least 50 × 50mm.
- Overmount sinks have no corner radius box. Belfast sinks have no position from the back: it is worked
  out from the sink's width. Your own sink's corner radius is 5mm or more. Collection sinks set their own:
  D400, D450 and D500 50mm, ME400 and ME450 20mm, ME500 15mm.
- Addons: Tap Hole £13.50 (centred, or placed, 35mm is usual), Drainage Grooves Left and Right £31.50
  each, 350 or 400mm long, ending 100mm from the end of the worktop.
- Collection: Micro (ME400 £100, ME450 £110, ME500 £125), Undermount (D400 £80, D450 £90, D500 £100),
  Line (LN1000.500.15 £130, LN1000.500 £120, LN860.500 £95, each left or right). Undermount and Belfast
  offer Micro and Undermount. Overmount offers Micro and Line.

## Compact laminate and solid surface

Compact was read from live on 29 December 2026 with Gold Vein Compact, 3M x 950 x 12mm. The tools are the same as
for wood, with the same fields, limits and prices, except:

| Tool | Compact laminate and solid surface |
| --- | --- |
| Edge profile, Oiling, Steel reinforcement (T-bar) | Not offered |
| Bevel edge | "Bevelled edges location": Back, Face, Left, Right. £12.00 per metre of each side |

- Read in full on compact: Cut to size, Bevel edge, Ellipse ends, Radius corners, Hob cutout and Butt joints. The
  other panels were not opened. For solid surface, only the list of tools was read, not its panels.
- Live's own guide says compact boards already have polished bevels, top and bottom. The shop's pages say "Square &
  Unfinished". See the open questions.
- The order of worktops, their names and "Up to 5% off" labels come from live. We show "Sale" instead.

## Where the prototype differs, on purpose

- UK spelling throughout: millimetres and centre. Live mixes these with millimeters and center.
- Fields start with sensible numbers, not 0, so the hob or sink shows up in 3D straight away.
- It also checks things live cannot know: 50mm from a corner or in-line joint, and 50mm between cut-outs.
- Butt joints: it picks the side that meets the next worktop, and offers to add the matching joint.
- Butt joints are drawn on top of the worktop while the panel is open, like the T-bar. Live draws a bar for bolts and
  three dots for dowels. We draw three bolts in their pockets and three dowels, and each worktop shows its own half, so
  a missing matching joint is easy to see. **Three dowels comes from live. Three bolts is the usual number for a
  600mm worktop, not a figure from the workshop.** Sizes and spacing are a guide too: see `lib/joints.ts`.
- Edge profile, oiling and T-bar can be copied to every worktop.
- Picking an edge profile or a bevel takes the camera right up to that edge, at an open end where the shape shows from
  the side. The profile shows on the front before any side is picked. **Shapes are drawn at the size in their name.**
  Live's own small pictures are bigger than that: at 40mm thick they show R3 as about 7mm, R6 as about 11mm, the 6mm
  chamfer as about 8mm and the 12mm one as about 14mm.
- The shortest worktop in a kitchen is 300mm. Live allows 20mm, and so does "Just one worktop".
- Upstands and splashbacks are extra. Live does not have them.
- The "See how it works" guides cover the same points as live, with our own wording and drawings. They
  are in `prototype/src/components/steps/Guides.tsx` and `GuideDrawings.tsx`.

## Claims in the guides to keep true

These come from live. Change them here and there together.

- SmoothGuard 5X: 12 steps, 5 coats, stain proof, 18-month warranty against maintenance.
- 3-Coat: 3 coats. Not stain proof, no maintenance warranty.
- Both: ready to use, no further oiling required, money back if they fail the water test.
- We check measurements with the customer after they order, before making the worktop.
