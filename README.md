# 3D worktop builder

A 3D builder for House of Worktops. Customers pick a kitchen shape, choose a material, type their
measurements, place sinks and hobs, and see the price change as they go. The plan is for it to
replace the current 2D builder.

**Where it stands:** the designs are finished in Figma. The kitchen flow works as a local prototype,
in Prime Oak only, with no basket.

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

### If it is very slow on a Mac

Desktop and Documents may be synced by iCloud. When the disk is nearly full, iCloud offloads files
from `node_modules`, and every read then waits for a download. Either keep the project outside those
folders, or mark the folder so iCloud ignores it **before** installing:

```bash
mkdir -p prototype/node_modules && xattr -w 'com.apple.fileprovider.ignore#P' 1 prototype/node_modules
```

## What is where

| Folder | What it holds |
| --- | --- |
| `prototype/` | The Next.js prototype |
| `prototype/src/lib/` | Sizes, prices and cutting rules, with tests. No 3D code in here |
| `prototype/src/components/scene/` | The 3D kitchen |
| `prototype/src/components/steps/` | The screens |
| `blender/` | Scripts and photos behind the pictures used in the Figma designs |
| `docs/` | Decisions, rules, prices and open questions |

## Read next

- [Decisions](docs/decisions.md): what we agreed and why
- [Cutting rules and prices](docs/cutting-rules-and-prices.md): the numbers the builder uses
- [Open questions](docs/open-questions.md): what the workshop or the team still has to confirm
