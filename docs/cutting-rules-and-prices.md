# Cutting rules and prices

The numbers in the prototype. Cut-outs and charges come from the
[live builder](live-builder-features.md). Boards, gaps and joints come from the cut-list calculator.
Anything marked **assumed** is neither.
The code is in `prototype/src/lib/rules.ts`, `pricing.ts` and `catalogue.ts`. Change both together.

## Finished sizes

| Worktop | Finished length |
| --- | --- |
| Straight run, L or galley, along a wall | Wall length less 5mm |
| U-shape, longest worktop | Wall length less 10mm (5mm at each wall) |
| The worktop that meets the corner | Wall length less 5mm, less the depth of Worktop A |
| Island | Exactly as typed |

Example: a 3,005mm wall gives 3,000mm. A 2,405mm wall that meets a 620mm deep worktop gives 1,780mm.

- Shortest worktop: 300mm in a kitchen, 20mm on its own. Longest wall: 6,000mm.
- Worktop A must carry on at least 300mm past a corner (**assumed**).
- A U-shape needs at least 600mm between its two sides, to stand in (**assumed**).
- The saw takes 4mm, so cutting 1,780mm from a 2,000mm board leaves a 216mm offcut. Offcuts are offered from 20mm.
- Kept offcuts must all fit on what is left, 4mm apart, sawn straight across each time, and never turned round.
- An ellipse end or a rounded corner cannot be deeper than the piece is long, or half of it when both ends have one.
- Longer than the longest board: two pieces with one joint, using the cheapest pair of boards unless they pick another.
  Each board has its own first cut. The joint is charged for both sides: bolts £74, dowels £60, both £116.
- Holes, sinks, hobs and scribe cuts stay 50mm from that joint. T-bars stay 150mm from it (**assumed**).

## Cut-outs and charges

These are the live builder's, so they are listed once, in
[Features on the live builder](live-builder-features.md). The first cut is charged at £17.95 on **each**
worktop, not once for the kitchen.

The kitchen adds a few rules of its own:

| Rule | Least | From |
| --- | --- | --- |
| A sink, hob or hole from a joint, including a corner joint | 50mm | Calculator |
| Between a sink and a hob | 50mm | Calculator |
| Upstand | The shop's price for that worktop | Shop |

The calculator has lower limits than live for sinks and hobs: 50mm from an end and 40mm from the front
and back. The prototype follows live.

## Boards

Prices, sizes and stock for all 51 worktops in stock are a copy of the shop, in `prototype/src/lib/products.json`.
Refresh it with `python3 scripts/read_shop.py` from the `prototype` folder. The live builder must read them from
the shop.

**Laminate** is sold as whole boards. We charge for the boards and nothing for cutting or joining. A sink we sell
is still charged. Sinks, hobs and holes are a guide for the fitter.

**Upstands** use the shop's matching upstand for each worktop: its own length, height and price. Five worktops have
none in stock, so the choice is not shown for them.

Usual depths, until a size is typed (**assumed**, from the narrowest common board):

| | On a wall | Island |
| --- | --- | --- |
| Solid wood | 620mm | 930mm |
| Compact laminate | 645mm | 950mm |
| Solid surface | 650mm | 900mm |
| Laminate | 600mm | 900mm |

## The example kitchen

An L with a left corner, 40mm thick: walls of 3,005 and 2,405mm, both 620mm deep, and a
1,500 × 930mm island. The tests check every one of these totals.

| Step | Total |
| --- | --- |
| Boards only | £774.25 |
| With the cut | £792.20 |
| With a hob and a butt joint on both worktops | £931.20 |
| With your own sink and a tap hole | £1,009.70 |
| With upstands | £1,099.70 |
