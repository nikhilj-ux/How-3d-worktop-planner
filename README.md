# 3D worktop builder

A 3D builder for House of Worktops. Customers pick a kitchen shape, choose a material, type their
measurements, place sinks and hobs, and see the price change as they go. The plan is for it to
replace the current 2D builder.

**Where it stands:** the designs are finished in Figma. The kitchen flow works as a local prototype, with all 51
worktops that are in stock, and no basket. It is online as a public
prototype. **The work now is making every feature do what live does:** start with the [handover](docs/handover.md).

## Run it

You need Node 24 or newer.

```bash
npm install --prefix prototype
npm run dev --prefix prototype
```

Then open http://localhost:3000.

Tests, code checks and a full build:

```bash
npm test --prefix prototype
npm run lint --prefix prototype
npm run build --prefix prototype
```

### Online, with Cloudflare

**https://how-3d-worktop-planner.nikhil-j-df3.workers.dev/**

Every push to `main` updates it, in a minute or two. A push to any other branch builds a separate preview and leaves
the live page alone. A product page can open it on one worktop: add `?product=oak-worktop`.

The page is **public**, every screen says it is a prototype, and `prototype/public/_headers` asks search engines to stay
away. Nothing that needs a server, such as the cut-list calculator and its key, can run there.

A Cloudflare Worker called `how-3d-worktop-planner` serves the built folder, `prototype/out`. Its settings, under
**Settings > Builds** in the dashboard:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Build command | None |
| Deploy command | `npx wrangler deploy` |
| Root directory | `/` |

`wrangler.jsonc` builds the site, so no build command is needed. Its name must match the Worker's. There is a second one
in `prototype/`, in case the root directory is ever set to that.

### On a Mac

Keep the project outside Desktop and Documents, for example in `~/Developer`. iCloud may sync those two
folders. When the disk is nearly full it offloads files, which makes everything slow. In December 2026
it also left project files empty and broke the git history in a copy kept on the Desktop.

## What is where

| Folder | What it holds |
| --- | --- |
| `prototype/` | The Next.js prototype |
| `prototype/src/lib/` | Sizes, prices and cutting rules, with tests. No 3D code in here |
| `prototype/src/components/scene/` | The 3D kitchen |
| `prototype/src/components/steps/` | The screens |
| `blender/textures/` | Scripts that make each worktop's picture from our own photos |
| `prototype/scripts/` | Reads prices from the shop, and takes pictures for checking |
| `blender/` | Scripts and photos behind the pictures used in the Figma designs |
| `docs/` | Decisions, rules, prices and open questions |

## Read next

- [Handover](docs/handover.md): what we are working on now
- [Matching live](docs/live-parity.md): what live does that ours does not yet
- [How the worktops are made](docs/how-worktops-are-made.md): pictures and cut edges
- [Decisions](docs/decisions.md): what we agreed and why
- [Features on the live builder](docs/live-builder-features.md): every field, option and price to match
- [Cutting rules and prices](docs/cutting-rules-and-prices.md): the numbers the builder uses
- [Open questions](docs/open-questions.md): what the workshop or the team still has to confirm
