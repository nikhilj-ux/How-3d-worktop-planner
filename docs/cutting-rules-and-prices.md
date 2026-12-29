# Cutting rules and prices

The numbers in the prototype. They come from the cut-list calculator unless marked **assumed**.
The code is in `prototype/src/lib/rules.ts`, `pricing.ts` and `catalogue.ts`. Change both together.

## Finished sizes

| Worktop | Finished length |
| --- | --- |
| Straight run, L or galley, along a wall | Wall length less 5 mm |
| U-shape, longest worktop | Wall length less 10 mm (5 mm at each wall) |
| The worktop that meets the corner | Wall length less 5 mm, less the depth of Worktop A |
| Island | Exactly as typed |

Example: a 3,005 mm wall gives 3,000 mm. A 2,405 mm wall that meets a 620 mm deep worktop gives 1,780 mm.

- Shortest worktop: 300 mm. Longest wall: 6,000 mm.
- Worktop A must carry on at least 300 mm past a corner (**assumed**).
- A U-shape needs at least 600 mm between its two sides, to stand in (**assumed**).
- The saw takes 4 mm, so cutting 1,780 mm from a 2,000 mm board leaves a 216 mm offcut.
- Longer than the longest board: two pieces with one joint, using the cheapest pair of boards.

## Cut-outs

| Rule | Least |
| --- | --- |
| Wood in front of a sink or hob | 40 mm |
| Wood behind it | 40 mm |
| From an end | 50 mm |
| From a joint, including a corner joint | 50 mm |
| Between two cut-outs | 50 mm |
| Around a tap or cable hole | 40 mm (**assumed**) |
| Between a hole and a cut-out | 20 mm (**assumed**) |
| Behind a sink that has a tap hole | 75 mm (**assumed**) |
| Smallest cut-out | 200 × 200 mm (**assumed**) |

Usual distance from the front: undermount sink 85 mm, overmount sink 60 mm, hob 60 mm. A Belfast sink
sits at an open front edge.

## Charges

| What | Price inc. VAT |
| --- | --- |
| First cut | £17.95 |
| Each further cut | £12.50 |
| Sink or hob cut-out | £65.00 |
| Tap or cable hole | £16.00 |
| Joint, corner or in a long run | £74.00 (**assumed**) |
| Upstand, 3 m | £45.00 |
| Edge profile, per metre | £9.50 |
| Rounded corner, each | £25.00 |
| 3-coat oiling, per metre | £25.20 (**assumed** the same for every depth) |
| Chopping boards from an offcut | from £12.50 |

## Boards

Prime Oak prices and stock are a copy taken on 29 December 2026, in `catalogue.ts`. The live builder
must read them from the shop.

## The example kitchen

An L with a left corner, 40 mm thick: walls of 3,005 and 2,405 mm, both 620 mm deep, and a
1,500 × 930 mm island. The tests check every one of these totals.

| Step | Total |
| --- | --- |
| Boards only | £774.25 |
| With the cut | £792.20 |
| With a hob and a corner joint | £931.20 |
| With a sink and a tap hole | £1,012.20 |
| With upstands | £1,102.20 |
