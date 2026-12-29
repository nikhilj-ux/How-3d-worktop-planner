# Handover: how the worktops are made

Written on 29 December 2026, when the other products went in. Read this before changing or adding a worktop.

- Work in `~/Developer/How-3d-worktop-planner`. **Do not use the copy on the Desktop**: iCloud damaged it.
- This Mac has 8 GB of memory. Run the picture scripts two at a time at most, which they do by themselves. More than
  that fills the disk with swap.

## Where things are

| What | Where |
| --- | --- |
| Names, sizes, prices, stock, upstands | `prototype/src/lib/products.json`, made by `prototype/scripts/read_shop.py` |
| How each one looks: picture, size, core, front edge, shine | `prototype/src/lib/looks.ts` |
| Which tools each material has | `NOT_FOR` in `prototype/src/lib/design.ts` |
| Drawing the surface and the cut edges | `prototype/src/components/scene/surface.ts` |
| Wrapping the pattern over the edges | `solid()` in `prototype/src/components/scene/geometry.ts` |
| The pictures | `prototype/public/textures`, full size and `-s` for phones and first load |
| The scripts that make them | `blender/textures` |
| Where every photo came from | `blender/photos/sources.json`. Get them with `blender/textures/fetch.py` |

## How the pictures are made

Everything comes from our own photos: the shop, and the "Marc Photoshoot" and "Wooden" folders in Drive. The scripts
need Python with `numpy`, `opencv-python-headless` and `pillow`.

- **Staves (`wood.py`).** Finds the rows of staves in straight-down photos, and lays whole rows out at 40mm. The
  staves and joints are real. `ROWS_DEBUG=<folder>` draws the lines it found, to check them.
- **Full stave (`planks.py`).** Cuts whole planks out of photos of whole boards, and carries each one on lengthways.
  It prints where each plank starts, which goes into `PLANKS` in `looks.ts` so the end grain lines up.
- **Marble, stone and plain (`pattern.py`).** The straight-down sink photos show about 1,250 x 850mm of a real board.
  The sharp close-ups are matched onto them, which also gives their true scale: the sink opening is 404mm. The rest
  of the board is carried on in large real pieces, joined where the veins meet.
- **Colour** is taken from the shop's photo of the same worktop.

**What is real, and what is not.** The surface, scale and colour are from real boards. The *layout* across a full 3M
or 4M is not one real board: rows, planks or pieces are used more than once. Supplier scans of full boards would fix
this for the marbles. [The request is still open](https://github.com/nikhilj-ux/How-3d-worktop-planner/issues/19).

## Cut edges

- **Solid wood:** ends show rings in each stave's own colour. The front carries on down the same stave.
- **Compact laminate:** the solid core, black or white, at every edge and cut-out.
- **Laminate:** the pattern rolls over a round front or turns a square one. Cut-outs show chipboard.
- **Solid surface:** the same all the way through.

## Checking one

1. Run the prototype and open http://localhost:3000/compare. It shows a corner in the kitchen's own light.
2. For all of them: `node scripts/capture.mjs <folder> corner` from `prototype/`. Views: corner, end, top, slab.
3. Hold each beside its shop photo. Compare colour, scale, pattern, core and shine.

The room's light makes a surface lighter than its picture. `BALANCE` in `surface.ts` takes that back, so match what
is on screen, not the picture file.

## Adding one

1. Add its shop name to `scripts/read_shop.py` and run it.
2. Add its photos to `sources.json`, and an entry to `wood.py`, `planks.py` or `pattern.py`. Run that for it.
3. Add it to `looks.ts`. Run `blender/textures/swatches.py` for its small picture in the list.
4. Run the tests. They fail if a picture is missing.

## Reading live

- Live remembers the last choice, and ignores the product in the link. Choose it through the screens.
- Going back from solid surface to compact laminate kept showing solid surface. Start with a clean browser.
- It keeps hidden copies of earlier screens in the page, so only read what is visible.
- Panels fade in: wait a second before reading them.
- Never press "Finalise and Add to basket".
