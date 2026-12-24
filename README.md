# Congress Game

An interactive web game about closing the US federal budget gap at the end of 2026. The player picks spending cuts and tax increases based on their own values, and sees the tradeoffs.

Inspired by the New York Times' 2010 interactive "You Fix the Budget" puzzle (a reference screenshot is kept locally in `.scratches/nyt-example.jpg`; it is not committed). Design docs live in `docs/`.

## Status

Engine and UI are built. The shipped content is `src/data/budget-2026.json`. Tests don't depend on its values: the ones that need known numbers use a frozen dummy dataset, `src/engine/placeholder.fixture.json`. A test fails while the shipped file is still marked as a placeholder.

## Running it

Needs Node 20.19+ (or 22.12+) and pnpm.

```sh
pnpm install
pnpm dev          # dev server at http://localhost:5173/
pnpm test         # unit tests (Vitest)
pnpm typecheck    # tsc --noEmit
pnpm build        # typecheck + production build into dist/
pnpm preview      # serve dist/ locally
```

In dev, `http://localhost:5173/?data=2010` loads the 2010 NYT puzzle as a test fixture. It proves the engine reproduces the original. The fixture is NYT text, so it is never shipped: production builds always use the 2026 data, and the build fails if `budget-2010.json` or any `*.fixture.json` ends up in the bundle.

## Layout

```
src/
  engine/      pure game logic, no DOM: schema types, validation, selection rules,
               totals and split, waffle box counts, share-link encoding, feasibility check
  ui/          vanilla DOM: scoreboard (waffle grids), option sections, completion panel
  data/        budget-2026.json (shipped content), budget-2010.json (dev/test fixture), load.ts
  styles.css
```

## Data format

One JSON file per dataset; the schema is in `src/engine/types.ts` and is checked at load time (`parseDataset` lists every problem at once). In short:

- Dataset metadata: `title`, `intro`, `unit`, two `years` (`[near term, long term]`), `targets` (the gap per year), `boxScale` (billions per waffle box), `notes`, `sources`, `credits`, and `placeholder: true` for dummy data.
- `categories` → `items`, where an item is an `option` or a `group` of options. An `exclusive` group shows "…: choose one or none"; a non-exclusive group is only a visual block.
- Each option has a short, link-safe `id` (lowercase letters, digits, hyphens), `title`, `description`, `savings` per year, and `kind` (`spending` or `tax`; tax expenditures count as `tax`). Optional: `taxShare` (0–1) for hybrids, `source`, `confidence`, and `excludes` (ids of options it overlaps with).
- `excludes` is symmetric: picking either side deselects the other, and the page says why.
- Negative savings mean the option adds to the deficit. Costs lower the totals but are left out of the tax/spending split.
- `boxScale` must follow the rule in `docs/03` #4 (the smallest of 1/5/10/25 that keeps the long-term grid at ≤ 1,500 boxes). A test enforces it, along with the rule that a spending-only plan and a tax-only plan must each be able to close both years.

## Share links

The selection lives in the URL hash as short option ids in page order, e.g. `#s=d1.m7.h3`. Unknown ids are ignored.
