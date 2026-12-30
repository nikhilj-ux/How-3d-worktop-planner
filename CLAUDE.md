# 3D worktop builder

Read these before changing anything:

- @docs/handover.md: start here. What we are working on now, and what comes next
- @docs/live-parity.md: what live does that ours does not yet, tool by tool
- `docs/how-worktops-are-made.md`: how each worktop's picture and cut edges are made. Read it before changing or adding one
- @README.md: what this is, how to run it, where things are
- @docs/decisions.md: what is agreed. Do not reopen these without asking
- @docs/live-builder-features.md: the names, fields, limits and prices to match
- @docs/cutting-rules-and-prices.md: sizes, spacing and prices, and which ones are assumed
- @docs/open-questions.md: what is not settled, with links to the GitHub issues

## Keep these true

- Field names, options and wording must match the live builder. Check live before adding or renaming one.
- Change a rule or price in the code and in `docs/cutting-rules-and-prices.md` together.
- Track new problems and questions as GitHub issues, and add them to `docs/open-questions.md`.
- Never put the cut-list calculator's API key in this repo, in website code or in Figma.
- Write for UK customers: worktop, hob, tap, millimetres, inc. VAT.
- Check every screen at desktop and phone width.
- Before pushing, run the tests, lint and build in `prototype/`.
