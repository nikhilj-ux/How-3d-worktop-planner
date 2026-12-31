# Handover

Updated on 30 December 2026. Read this first in a new chat.

## The job now

**Make every feature work the way it does on the live Custom Worktop Builder (CWB), one tool at a time, starting with
Cut to size.** The user's words: focus only on functionality, because a lot that is on live is missing from ours.

- No new looks, products or room work unless a feature needs it.
- The list, the gaps and the order are in [Matching live](live-parity.md). The other tools have the right fields and
  prices, and a short list of differences in how they behave.

**Where it stands:** Cut to size, long worktops from two boards, live's prices, and upstands and splashbacks were merged
into `main` on 30 December 2026, when the user asked. They found no bugs in Cut to size. They have not said they tried
upstands and splashbacks yet. How those work is in [Upstands and splashbacks](upstands.md).

Custom size offcuts from a board that several worktops share were merged the same day, at the user's word.

The other tools were compared with live on 31 December 2026. The gaps are listed in
[Matching live](live-parity.md#the-other-tools), and none is fixed yet. Next is fixing them, once the user picks which. Build that on
`feature/match-other-tools`, give the user its test link, and **merge only when they say so**.

**How offcuts work in the code:** `offcutDesign()` turns one offcut into a design of its own, a single worktop. So every
rule, price, panel, drawing and 3D view works on it without knowing. In the store, `workOn(s)` is the piece being worked
on, `workTop(s)` the worktop in it, and `edit()` changes it. Use those in panels and in the 3D, not `s.design` and
`s.set`. What fits on a board is in `lib/offcuts.ts`.
One board for several worktops is `shares()` in `lib/pricing.ts`, and `planOf` uses it. Change what happens to a board's
offcuts with `withOffcuts()`: it finds the worktop the board belongs to, and `Design.shared` then holds the others on it. A worktop from two boards has two
`pieces` in its plan: `joinWays()` finds them, `Design.joins` keeps the choice, and `drawings()` splits the drawing.

## Where things are

- Work in `~/Developer/How-3d-worktop-planner`. **Do not use the copy on the Desktop**: iCloud damaged it.
- GitHub: `nikhilj-ux/How-3d-worktop-planner`, private. Everything else is on `main`.
- Online: https://how-3d-worktop-planner.nikhil-j-df3.workers.dev/. **Every push to `main` goes live in a minute or
  two**, and the page is public. Build bigger changes on a branch, which gets its own preview. Settings are in the
  [README](../README.md).
- `other-worktops` on GitHub is an old branch that is no longer needed. Ask before deleting it.

## What works today

- Start, layout, material, measurements, features and review, for five kitchen shapes with an island, or one worktop
- 51 worktops, mixing two in one kitchen, and all 13 tools with live's fields and prices
- 3D, Plan and the cutting drawing. T-bars, joints and edge profiles are drawn on the worktop
- Undo, saving in the browser, and a link to share. 243 tests

Not real yet: the basket, quotes, and live prices and stock. Prices are a copy from 29 December 2026.

## Where to change things

| What | Where |
| --- | --- |
| A design, its worktops and features | `prototype/src/lib/design.ts` |
| Choosing boards, offcuts and the price | `prototype/src/lib/pricing.ts` |
| Limits and error messages | `prototype/src/lib/rules.ts` |
| Tool names and options | `prototype/src/lib/features.ts`, prices in `catalogue.ts` |
| Every tool's panel. Cut to size is `CutPanel` | `prototype/src/components/steps/Features.tsx` |
| Sizes and the board list | `prototype/src/components/steps/Measure.tsx` |
| Upstands and splashbacks | `prototype/src/lib/strips.ts`, `components/steps/Strips.tsx` |
| The summary | `prototype/src/components/steps/Review.tsx` |
| The cutting drawing | `prototype/src/lib/drawing.ts`, `components/CuttingDrawing.tsx` |
| The 3D worktops | `prototype/src/components/scene/` |

A worktop's material is read with `stuffOf(d, id)`, never from `d.product` or `d.thickness`.

## How the user likes to work

- Look at live first, then suggest an approach and wait for a yes before a big change. They like a few clear options.
- Plain words. They review on screen and send screenshots.
- Field names, options and wording exactly as live, in UK spelling.
- Keep these notes and the GitHub issues up to date, and push when a piece is finished and tested.

## Before pushing

`python3 scripts/check_live.py` in `prototype/` compares every price, size and sink with the live builder. Run it when
prices may have changed, then `scripts/read_shop.py` to copy the new ones.

Run the tests, lint and build in `prototype/`, and check the screens at desktop and phone width. This Mac has 8 GB of
memory, so do not run many heavy jobs at once. Editing `store.ts` reloads the page and can lose a design the user has
open, so save theirs first.

## Later, not now

- A printable PDF of the cutting drawing, one page for each worktop. The user wants it after the drawing on screen.
- The basket, quotes, live prices and stock, bathroom and desk. See [Open questions](open-questions.md).
- Bolt, dowel and edge profile sizes are waiting for the workshop.
