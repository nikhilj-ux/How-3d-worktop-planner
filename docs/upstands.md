# Upstands and splashbacks

Built on the branch `feature/cut-to-size` on 30 December 2026. Sizes and prices were read from the shop's
[category page](https://houseofworktops.co.uk/categories/upstands-and-splashbacks) (all 57 products) that day.

## What we offer

Each wall has its own choice: nothing, an upstand or a splashback. **Only what is in stock to match that worktop is
shown.** With neither in stock, the whole choice is hidden.

| Of our 51 worktops | |
| --- | --- |
| With an upstand | 46 |
| With a splashback | 33: 20 compact, 12 laminate, one solid surface. No solid wood |
| Splashback only | Trebbia Stone |
| Neither | Prime Beech, Black Oak, Beech, Grey Crystal Compact |

- Upstands: solid wood 80 x 20mm, compact 95 x 12mm, laminate 100 x 18 or 20mm, solid surface 100 x 12mm. Mostly 3M.
  Some also come in 4M or more. Full Stave Deluxe Oak and Rustic Oak have a 2M one.
- Splashbacks: most are 3M x 600mm. Greek Marble is 4.1M x 640mm, Volcanic Gold is 345mm high, and Athena Marble comes
  645 or 1300mm high.
- `scripts/read_shop.py` sorts them: up to 150mm high is an upstand, taller is a splashback.

## How many lengths, and how they are cut

The code is `prototype/src/lib/strips.ts`. The customer sees each length drawn to scale, with the piece for each wall
and what is left over. The same drawing is on the cutting drawing.

1. **What each wall needs.** From its open end to the corner. The second wall is shorter by the thickness of what is on
   the first one.
2. **One length can cover several walls**, with 4mm lost to the blade at each cut.
3. **A wall is joined only when it is longer than our longest length.** No piece of a join is under 300mm.
4. **Of what is left, the cheapest wins.** If we do the cutting, the cutting is part of that sum.
5. **Full lengths or cut to size.** Cutting is £17.95 for the first cut and £12.50 for each one after, for upstands and
   for splashbacks separately.

## Checked against the calculator

17 cases give the same lengths, price and cutting, in `strips.test.ts`. We differ on purpose in two:

- It gets two 1,500mm pieces out of 3,000mm. The blade takes 4mm, so we use two lengths.
- On Bella Bianche Compact walls of 4,200 and 4,150mm it adds joins to save £7.50. We use two 4.2M lengths.

## Not settled

- **Behind a hob.** We ask the customer to call first. May a splashback go there, gas included?
- **Athena Marble's splashbacks** say 2mm thick on the shop. Is that a mistake for 12mm?
- **End gaps.** The shop's guide for wooden upstands leaves 2mm at each end between two walls. We and the calculator do not.
- **The first cut.** The calculator charges it once for the whole order. We charge it for each kind.
- **Side walls.** We cover the wall behind each worktop, not a short side against another wall.
