# Decisions

What has been agreed so far. If one changes, edit it here and say why.

## Scope

- **The worktop is the hero, not the room.** Units and walls are plain, and customers cannot change
  them. The units always show: there is no button to hide them (changed on 29 December 2026).
- **Kitchen first.** Bathroom, Desk and Something else follow. They are on the start screen, with
  "Just one worktop".
- **Just one worktop** (29 December 2026): for someone who needs a single piece. No kitchen and no Layout step. It
  starts as a whole stock board, about 2 metres long, and its sizes are finished sizes. A product page can open it with
  that worktop picked: `/?product=oak-worktop`.
- **Kitchen shapes:** straight, L with a left corner, L with a right corner, U-shape and galley.
  Then we ask about an island. A galley has no room for one.
- **Extras:** upstands and splashbacks, yes. Cabinets, no. Only those in stock are shown, chosen wall by wall, and we show
  how the lengths are cut (30 December 2026). See [Upstands and splashbacks](upstands.md).
- **Who it is for:** homeowners, contractors and keen DIYers.
- **Everything works on a phone.** 3D on top, options below. Anything you can drag, you can also type.
- **UK wording throughout:** worktop, hob, tap, millimetres, inc. VAT.

## Worktops

- Only worktops that are on live **and in stock** (29 December 2026). That is 51: 11 solid wood, 25 compact laminate,
  13 laminate and 2 solid surface. This replaces the plan of starting with 8.
- Each one is made from House of Worktops' own photos, and checked beside its shop photo.
- Changing worktop keeps the kitchen, moves untyped sizes to that material's usual ones, and drops features it
  cannot have.
- **Mixing worktops** (29 December 2026): the Material screen offers "Same for every worktop" or "Choose for each
  worktop". Worktops that join always share a material and a thickness, or the tops would not sit level. So only the
  island, or the second wall of a galley, can differ. The design keeps it in `other`, and `stuffOf(d, id)` says what
  any worktop is made of. **Never read `d.product` or `d.thickness` for one worktop.**

## Match the live builder

Agreed on 29 December 2026: field names, options, wording, limits and prices are **the same as the live
builder**. [Features on the live builder](live-builder-features.md) is the record of them, and lists
the few places the prototype differs. Features belong to one worktop at a time, as they do on live.

## Sizes

- Customers pick a stock size **or** type wall measurements. Stock sizes are the first tab, and the one that shows
  (30 December 2026).
- Thickness is chosen on the measurements screen, for both routes, not with the material. It is the same
  for every worktop that shares a material.
- We tell them when a slightly smaller size saves money, and what offcut they will get.
- **The board** (30 December 2026): if they picked a board, we keep it, even when a cheaper one would do. If they typed
  sizes, we choose the cheapest, show which it is, and let them change it.
- **Sharing a board** (30 December 2026): when we choose, worktops of the same material come from one board if that costs
  less, as in the cut-list calculator. The screen says which, and what it saves. Picking a board for a worktop, or
  keeping offcuts from it in a custom size, gives it a board of its own.
- Longer than one board: offer a joint, or shortening it to one piece.
- **One worktop, two boards** (30 December 2026). A worktop too long for one board stays one worktop, with one set of
  features. Live makes two worktops of it. Everywhere else it shows as the two boards it is:
  - Measurements list each pair of boards that would do, with its price, and "Swap the boards round". Being too long is
    not a mistake, so nothing is red.
  - 3D and Plan show the boards apart, named Board 1 and Board 2. The gap is only for show.
  - Butt joints starts with the joint between the boards: bolts, dowels or both, always for both sides. Joining the
    worktop to another one is a separate switch below.
  - Each board has its own cutting drawing, measured from its own left end.
  - Laminate shows the boards the same way. The joint is for the fitter, so it has no price and no choice.
- **Offcuts** (30 December 2026), the same as live, **for kitchen layouts and for "Just one worktop"**:
  - *As it is*: free. They get what is left, with no features on it.
  - *Custom size*: £12.50 for each offcut. Each one becomes its own piece, and can have features added to it.

## Sinks, taps and hobs

- Sinks House of Worktops sells get accurate models. "I have my own" resizes a general model.
- Taps and hobs are general models. Customers can set the length and width of the hob cut.

## The 3D view

- Two views: 3D and Plan. Close-up is no longer a button (30 December 2026). Opening a sink, an edge or a hole still
  moves the 3D view in close by itself.
- An open hand over the view, a closed hand while dragging it, and four arrows over anything that can be moved. In 3D
  a drag turns the view and a right-drag slides it. In Plan a drag slides it.

## The options panel

- **Spacing** (30 December 2026): 8px from a label to what it names, 16px from one group to the next. Labels that name a
  group all look the same: 14px, semi-bold, grey. The tools are labelled "Custom Tools", as on live.

## How worktops stand out

Agreed on 29 December 2026, after white worktops got lost on the cream floor.

- The room is a plain grey-green, darker than white worktops and lighter than black ones. It is **the same for
  every worktop**, so customers compare colours fairly. Colours are at the top of `scene/Room.tsx`.
- Every worktop has a thin line round it: dark, or light on a dark worktop. The plan adds a soft shadow. Both are
  in `scene/Standout.tsx`.
- A worktop's own colour is never changed to make it stand out. It must match the real product.
- Names move out of the way of measurements, never the other way round.

## Ordering

- The review screen has Add to basket, Save and share, and Get a quote.
- The review screen opens on the **cutting drawing**, as live's summary does: one flat, to-scale drawing per worktop.
  3D and Plan are one tap away. It is drawn from the same numbers as the 3D and the price.
  - Sizes sit outside the worktop, measured from the left and the back, the way customers type them.
  - Numbers on the drawing match the priced list. Picking one highlights the other.
  - Solid lines are cuts, dashed lines are on the underside, red is a size the customer still has to confirm. A size
    that is not confirmed is never drawn as a cut.
  - Labels must never overlap. `lib/drawing.ts` places them, and `drawing.test.ts` checks crowded worktops.
  - Next: a printable PDF for the workshop, one page per worktop.
- We send a drawing for the customer to approve before anything is cut.

## Technology

- Next.js, React and Tailwind, to match houseofworktops.co.uk.
- React Three Fiber for the 3D. Worktops are drawn in code from their measurements, so they are always
  the right size.
- Rules and prices live in `prototype/src/lib`, apart from the 3D code, so they can be tested alone and
  reused on a server.
- A shared design travels after the `#` in its link, so it is never sent to a server.
- **The cut-list calculator's API key must stay on a server.** Never put it in website code, Figma or
  this repo.

## Designs

Figma file `zbV1jcJ4cTyUbtpWkI7Jca`, section "ikea room planner flow". Inside it:

- **v1:** the seven kitchen screens, on desktop and phone
- **v1 other routes:** bathroom, desk, something else, laminate and own sink
- **v1 errors:** what happens when something does not fit
