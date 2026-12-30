# 3D worktop builder

A 3D builder for House of Worktops. Customers pick a kitchen shape, choose a material, type their
measurements, place sinks and hobs, and see the price change as they go. The plan is for it to
replace the current 2D builder.

**Where it stands:** the designs are finished in Figma. The kitchen flow works as a local prototype, with all 51
worktops that are in stock, and no basket. The [handover note](docs/handover.md) says how the worktops are made.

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

The build is a plain folder, `prototype/out`. A Cloudflare Worker called `how-3d-worktop-planner` serves it, and builds
it from GitHub on every push. `prototype/wrangler.jsonc` tells it what to serve, and its name must match the Worker's.
The build works whether Cloudflare starts at the top of the repo or in `prototype/`, and with or without a build
command: there is a `wrangler.jsonc` in both places, and each one builds the site itself. These are the tidiest settings,
in the dashboard under the Worker's **Settings > Build**:

| Setting | Value |
| --- | --- |
| Git branch | `main` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Root directory | `prototype` |

`prototype/.node-version` sets the Node version, and `prototype/public/_headers` asks search engines to stay away. The
page is **public**, and every screen says it is a prototype. Nothing that needs a server, such as the cut-list
calculator and its key, can run there.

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

- [Decisions](docs/decisions.md): what we agreed and why
- [Features on the live builder](docs/live-builder-features.md): every field, option and price to match
- [Cutting rules and prices](docs/cutting-rules-and-prices.md): the numbers the builder uses
- [Open questions](docs/open-questions.md): what the workshop or the team still has to confirm
