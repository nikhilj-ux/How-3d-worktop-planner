# Upstands and splashbacks

Read from the shop and the cut-list calculator on 30 December 2026. **Nothing here is built yet.** The approach is
waiting for the user.

## What the shop sells

- Each worktop's upstand page also sells its **splashbacks**. `scripts/read_shop.py` skips them.
- Upstands: solid wood 80 x 20mm, compact 95 x 12mm, laminate 100 x 18 or 20mm, solid surface 100 x 12mm. Mostly 3M.
  16 of our worktops also have one of 4M or more in stock. Full Stave Deluxe Oak and Rustic Oak have a 2M one.
- Splashbacks: 33 of our 51 worktops have one in stock, 20 compact, 12 laminate and one solid surface. Most are
  3M x 600mm, 6 or 12mm thick. Greek Marble is 4.1M x 640 x 10mm. Volcanic Gold is only 345mm high.
- **No solid wood worktop has a matching splashback.**
- Athena Marble's say 2mm thick (3M x 645 and 3M x 1300). That may be a mistake for 12mm.

## The calculator's rules

- It takes lengths, and finds the cheapest full lengths to cut them from. One length can make several.
- Longer than the longest: it comes in parts, with a join.
- Uncut, or cut to size: £17.95 for the first cut, then £12.50 each, once for the whole order.

## What ours gets wrong

- It buys full lengths for each wall on its own. Two 1,400mm walls in Prime Oak: ours £90.00, the calculator £45.00.
- It only knows one length. Gold Vein on walls of 4,000 and 2,400mm: ours £256.50 with a join, the calculator £225.00
  without.
- It is every wall or none, there is no cutting to size, and there are no splashbacks.

## Fitting, from the shop's guide for wooden upstands

- They cover the 4 to 5mm gap at the wall. They are glued to the wall, not the worktop.
- Leave 2mm at each end between two walls. The calculator does not allow for this.
