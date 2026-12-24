# Congress Game

An interactive web game about closing the US federal budget gap at the end of 2026. The player picks spending cuts and tax increases based on their own values, and sees the tradeoffs.

Inspired by the New York Times' 2010 interactive "You Fix the Budget" puzzle (a reference screenshot is kept locally in `.scratches/nyt-example.jpg`; it is not committed). Design docs live in `docs/`.

## Running it

Needs Node 20.19+ (or 22.12+) and pnpm. `pnpm smoke` also needs Google Chrome installed (it drives it through playwright-core; nothing is downloaded).

```sh
pnpm install
pnpm dev          # dev server at http://localhost:5173/
pnpm test         # unit tests and data guards (Vitest)
pnpm typecheck    # tsc --noEmit
pnpm build        # typecheck + production build into dist/
pnpm preview      # serve dist/ locally
pnpm smoke        # headless-Chrome smoke test on its own dev server (not part of pnpm test)
```

In dev, `http://localhost:5173/?data=2010` loads the 2010 NYT puzzle as a test fixture. It proves the engine reproduces the original. The fixture is NYT text, so it is never shipped: production builds always use the 2026 data, and the build fails if `budget-2010.json` or any `*.fixture.json` ends up in the bundle.

## Where things live

The full spec is [`docs/05-architecture.md`](docs/05-architecture.md). Each layer has one job and a test that guards its boundary.

| Path | What it holds |
|---|---|
| `data/sources/manifest.json` | Every source document: URL, Wayback `id_` link, SHA-256 of our local copy |
| `data/facts/` | The numbers and dated claims, each citing a manifest source: `baseline.json`, `options.json` (full FY2027–2036 series), `context.json` |
| `data/content/` | What players read: `game-2026.json` (wording, sections, groups, overlaps, the target rule), `shipped-ids.json`, `retired-ids.json` |
| `src/engine/` | Pure game rules and `compileDataset(facts, content)`. Tested on fixtures only |
| `src/ui/` | Rendering. Imports only `src/engine/index.ts` (a test enforces it) |
| `src/data/` | The loader (`load.ts`), `shipped.ts` (compiles the shipped dataset) and the data guard tests |
| `scripts/` | `smoke.mjs` and `extract-cbo.py` |

## How to change things

- **Correct a number:** edit `data/facts/options.json` (values, source locator, confidence, `verifiedOn`), then `pnpm test`.
- **Re-extract from CBO:** `uv run --with openpyxl python -I scripts/extract-cbo.py <62259 xlsx> --pb-xlsx <62385 xlsx> --diff data/facts/options.json` prints every change against the committed facts. Apply them to `options.json` by hand; `--out <file>` writes the extracted series to a separate file.
- **Reword an option, or reorganize sections or groups:** edit `data/content/game-2026.json` only.
- **Change the goal or target years:** edit `targets` in `data/content/game-2026.json`. The gaps are computed from `data/facts/baseline.json`.
- **Add an option:** add a fact with its source, then a content entry, then its id to `data/content/shipped-ids.json`.
- **Remove an option:** delete its content entry and add its id to `data/content/retired-ids.json`. Never delete an id from `shipped-ids.json`, and never reuse one: ids are share links.
- **Redesign the UI:** work in `src/ui/` against the engine API, then `pnpm smoke`.

`compileDataset` reports every problem at once, with the file and entry to fix.

## Share links

The selection lives in the URL hash as short option ids in page order, e.g. `#s=d1.m7.h3`. Unknown ids are skipped with a notice.
