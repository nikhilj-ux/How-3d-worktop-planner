# Handover: the other products

Written on 29 December 2026. Start here in a new chat. The aim is to add every other worktop, and make
each one look like the real product in 3D.

## Where things stand

- The kitchen flow works from start to review, in **Prime Oak only**. No basket yet.
- All 12 live tools are in, with guides. 63 tests pass. Everything is on `main`.
- Work in `~/Developer/How-3d-worktop-planner`. **Do not use the copy on the Desktop**: iCloud damaged it.
- Run it with `npm run dev --prefix prototype`, then open http://localhost:3000.
- Read [CLAUDE.md](../CLAUDE.md) first. It links the decisions, the live builder's rules and the open questions.

## Do first

1. **Ask the user for flat pictures.** See [the issue](https://github.com/nikhilj-ux/How-3d-worktop-planner/issues/19). This decides how accurate marble and stone
   effects can be. Wood can start without them.
2. **Agree the order.** Suggested: the other in-stock woods, then compact laminate, solid surface, laminate.
   The user asked for all the products, which replaces the older plan of starting with 8.
3. **Read compact laminate on live.** Its sizes and tools are **not recorded yet**. See "Reading live" below.

## The products

Read from live on 29 December 2026. Prices and sizes still have to be read for each one.

**Solid wood (13):** Prime Oak (done), Oak, Full Stave Deluxe Rustic Oak, Full Stave Deluxe Oak, Prime
Beech, Walnut, Black Oak, Ash, Iroko, Beech, Black Ash. Out of stock: Deluxe Rustic Oak, Deluxe Oak.

**Compact laminate (26):** Gold Vein, Athena Marble, Beige Gold, Bella Bianche, Bella Bianche Light
Textured, Calacatta Marble, Lucida White, Magma Rodolit, Black Gold, Carrera Marble, Carrera Marble (Dark
Core), Volcanic Gold, Copper Stone, Crystal Spark, Lava Stone, Pure Matt Black, Alpine White, Cloudy
Cement, Creamy Carrara, White Quartz, Distressed Oak, Terra Concrete, Terrazzo, White Terrazzo, Grey
Crystal. Out of stock: Bella Bianche Dark Core.

**Solid surface (5):** Calacatta Veined, Carrara. Out of stock: Pure White, Stardust, Grey Cloud.

**Laminate (13), on the main shop but not in the live builder:** Pure White, White Sparkle, White
Veilstone, Bella Bianche, Full Stave Rustic Oak, Greek Marble, Italian Marble, Black Walnut, Distressed
Oak, Black Granite, Grey Slate, Trebbia Stone, Black Sparkle. Sold as whole boards only, so sinks and hobs
are a guide for the fitter. See houseofworktops.co.uk/categories/laminate-worktops.

## What changes with the material

The prototype assumes wood everywhere. It must not once other materials arrive.

- **Solid surface on live** has *Bevel edge* in place of Edge profile, and no Oiling or T-bar. The other
  tools are there. Its panels have not been read, so check their fields, limits and prices.
- **Solid surface sizes** are also different. Calacatta Veined: 2M x 900 x 20mm £603.00 (was £670.00),
  3M x 650 x 20mm £576.00 (was £640.00), 3.5M x 650 x 20mm £678.60 (was £754.00), 3M x 600 x 12mm £522.00
  (was £580.00).
- **Compact laminate** probably differs as well. The help centre gives it wider gaps than the calculator:
  see [issue 5](https://github.com/nikhilj-ux/How-3d-worktop-planner/issues/5).
- The 5mm wall gap is for solid wood. Check it for the others.
- Copy about wood needs changing: "for the wood to move", the oiling tip, the hob and sink guides.

## Where Prime Oak is fixed in the code

All under `prototype/src/`.

| File | What to change |
| --- | --- |
| `lib/catalogue.ts` | `BOARDS`, `Thickness` (only 20, 27 and 40) and `FEES` are for one product |
| `lib/design.ts` | `Design` has no material. Add one, and read it in `readDesign` so old links still open as Prime Oak |
| `lib/pricing.ts` | `stock()` uses every board. It needs the material |
| `lib/features.ts` | `TOOLS` and `EDGES` are the same for every material |
| `lib/outline.ts`, `components/scene/geometry.ts` | The cut edges use the same picture as the top |
| `components/scene/Worktops.tsx` | `useOak` loads one fixed picture. `OFFSET` picks where on it each worktop starts |
| `components/steps/Material.tsx` | `WOODS` is a fixed list, and the four types cannot be switched |
| `components/steps/Measure.tsx`, `Review.tsx` | "Prime Oak" is written into the text. The thickness buttons are fixed |

## Making the pictures accurate

**How Prime Oak was made.** `oak()` in `blender/kitchen.py` cuts clean staves out of the product photo
(`blender/photos/0_0.jpg`) and lays them out as a 4,000 × 1,000mm board, 40mm staves, 2 pixels to the
millimetre. So the wood is real, but the layout is not one real board. The result is
`prototype/public/textures/oak-8k.jpg`, with a 4k copy for phones. `TILE_U` and `TILE_V` in `geometry.ts`
hold its real size in metres.

**For each wood**, check the real stave width and length first. Full Stave boards have long, wide staves,
so the Prime Oak layout would be wrong for them.

**For marble, stone and terrazzo effects**, use a flat scan at its true size. Never tile a small photo:
repeated veins are the first thing people notice.

**Edges matter as much as the top:**

- Wood: the ends should show end grain. Today they show side grain.
- Compact laminate: a solid core, dark or white, shows at every edge, sink and hob cut-out.
- Laminate: a thin pattern over chipboard. Check how the front edge is finished.
- Solid surface: the same material all the way through.

**Finish:** matt, silky, textured or sparkle changes how it catches the light. The code uses one roughness
(0.52) for everything.

**Check every product side by side** with its shop photo, in 3D and close up, before calling it done.
Compare colour, scale, pattern and shine. The room's light shifts colours, so match what appears on screen,
not just the picture file. Show the user the comparisons.

**Keep it fast.** The oak pictures are 1 MB and 4 MB. Load only the product being shown.

## Where the photos are

Product pages are houseofworktops.co.uk/products/<name>, such as walnut-worktop or
calacatta-marble-compact. Each has about 12 photos at 1000 × 1000. The useful ones are straight down, with
"-01" or "-top" in the name. Ask before downloading, and keep the originals in `blender/photos/`.

## Reading live

- Live remembers the last choice, and ignores the product in the link. Choose it through the screens.
- Going back from solid surface to compact laminate kept showing solid surface. Start with a clean browser,
  or clear that site's data first.
- It keeps hidden copies of earlier screens in the page, so only read what is visible.
- Panels fade in: wait a second before reading them.
- Never press "Finalise and Add to basket".
- Add what you find to [live-builder-features.md](live-builder-features.md).

## Settled with the user

- Fields, options and wording match live exactly, in UK spelling.
- Thickness is chosen on the measurements screen, not with the material.
- The four material types sit two by two, 16px apart, with radio buttons.
- The units always show.
