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

- Shortest worktop: 300mm. Longest wall: 6,000mm.
- Worktop A must carry on at least 300mm past a corner (**assumed**).
- A U-shape needs at least 600mm between its two sides, to stand in (**assumed**).
- The saw takes 4mm, so cutting 1,780mm from a 2,000mm board leaves a 216mm offcut.
- Longer than the longest board: two pieces with one joint, using the cheapest pair of boards.

## Cut-outs and charges

These are the live builder's, so they are listed once, in
[Features on the live builder](live-builder-features.md). The first cut is charged at £17.95 on **each**
worktop, not once for the kitchen.

The kitchen adds a few rules of its own:

| Rule | Least | From |
| --- | --- | --- |
| A sink, hob or hole from a joint, including a corner joint | 50mm | Calculator |
| Between a sink and a hob | 50mm | Calculator |
| Upstand, 3M | £45.00 | |

The calculator has lower limits than live for sinks and hobs: 50mm from an end and 40mm from the front
and back. The prototype follows live.

## Boards

Prime Oak prices and stock are a copy taken on 29 December 2026, in `catalogue.ts`. The live builder
must read them from the shop.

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
