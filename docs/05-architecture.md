# 05 — Architecture: Facts, Content, Engine, UI

Owner: team lead. Goal: we will iterate a lot, especially on the UI, so changes in one layer must not break the others. Each layer has one job, one owner and a test that guards its boundary.

```
data/sources/manifest.json      WHERE every number comes from (documents, URLs, hashes)
data/facts/*.json               WHAT is true (numbers and dated claims, each with a source ref)
data/content/*.json             HOW the game presents it (wording, sections, groups, overlaps, targets rule)
        │  compileDataset(facts, content) — pure, validated
        ▼
src/engine/                     game rules on a compiled Dataset (pure, no DOM, no JSON imports)
        │  public API: src/engine/index.ts only
        ▼
src/ui/                         rendering and interaction (free to change)
```

## Layers

### 1. Sources: `data/sources/manifest.json`
One entry per source document:
- `id` (e.g. `cbo-options-2026`), `title`, `publisher`, `date`
- `url`, `archiveUrl` (Wayback `id_` link), `sha256`, `retrieved`
- the expected local filename

Source files themselves are **not committed**. They live in `.scratches/` and can be re-fetched from `archiveUrl`; the hash proves it's the same file.

### 2. Facts: `data/facts/`
Facts are what we'd defend in a footnote. They contain no wording meant for players.
- **`baseline.json`:** CBO baseline series by fiscal year (deficit, GDP, plus anything the target rule needs). It also holds adjustments (e.g. the July 2026 tariff update), each with a source ref.
- **`options.json`:** one record per policy, keyed by a stable **fact id**. Each record has:
  - `kind` (`spending` | `tax`) and optional `taxShare`
  - `values`: the deficit effect **for every fiscal year available**, normally FY2027–2036, not just the two target years. Positive means the deficit goes down.
  - `total10`
  - `source`: `{ sourceId, locator, url? }`. `locator` starts with the CBO option number (the primary reference) or gives the sheet and row. `url` is the option's own CBO page, stored only when confirmed.
  - `confidence`: `cbo-year` | `cbo-10yr-estimated-years` | `secondary` | `scaled` | `rough`
  - `method` (required unless `cbo-year`), `verifiedOn`, `notes`
- **`context.json`:** dated factual claims the copy relies on, such as the March 19 funding deadline, which party controls Congress, and deficits as a % of GDP. Each claim has `asOf`, a value and a source. When copy changes, its claims here must still hold.

### 3. Content: `data/content/`
Content is the game design and the words players read.
- **`game-2026.json`:**
  - the title, intro, notes and credits, and the footer "Sources:" list (it must name every source an option uses)
  - the **target rule**: target years, and the goal as a deficit % of GDP. Gaps are *computed* from the baseline facts, not typed in.
  - the box scale rule, and `optionRounding` (the page shows whole billions; facts keep CBO's precision)
  - sections (order, title, intro)
  - options: a content `id`, the `factId` it uses, title, description, section, group, `excludes`
  - exclusive groups
- **`shipped-ids.json`:** an append-only registry of every option id that has ever shipped. Ids appear in share links, so an id is never deleted from it or reused for a different policy.
- **`retired-ids.json`:** every shipped id that has been removed from the game, with what it used to mean.

### 4. Compile: `compileDataset(facts, content)` in `src/engine/`
A pure function that joins facts and content into the `Dataset` the engine already uses. It:
- picks the target-year values from each fact's series and rounds them per `optionRounding`
- computes the gaps from the baseline and the target rule
- checks referential integrity and throws precise errors

Changing the target years or the goal (e.g. to 3% of GDP) becomes a one-line content edit.

### 5. Engine (`src/engine/`) and UI (`src/ui/`)
- The engine is pure, and is tested on **fixtures** (the 2010 data and the placeholder), not on real 2026 values, so content edits never break engine tests.
- The UI imports **only** from `src/engine/index.ts` (the public API plus view-model helpers). It never imports JSON or engine internals. A test enforces this.
- UI changes should never require touching `data/`.

## Tests that guard the boundaries
| Test | Catches |
|---|---|
| Sources: every `sourceId` in facts and content exists in the manifest; the footer lists every source an option uses | uncited numbers |
| Facts: schema; the series covers the target years; `total10` ≈ sum of the years for `cbo-year`; `method` present when estimated; sign sanity | bad or untraceable numbers |
| Content: schema; every `factId` and `excludes` id exists; no active id is in `retired-ids.json`; ids are link-safe | broken references, reused share-link ids |
| Id stability: every active id is in `shipped-ids.json`; every registry id is active or retired; no id is both. No snapshot, so nothing can be accepted silently | silently broken share links |
| Compile: the gaps computed from the baseline match the published targets; the feasibility rule holds | design-rule regressions |
| Engine: fixtures only | logic regressions |
| UI import boundary: `src/ui/**` imports only `src/engine/index.ts` | UI coupling to data or internals |
| Smoke (optional, `pnpm smoke`, not in `pnpm test`): headless Chrome loads the page, ticks options, and checks the scoreboard totals | UI wiring broken by redesigns |

## Workflows
- **Correct a number:** edit `data/facts/options.json` (values, source locator, confidence, `verifiedOn`), then run `pnpm test`. No content or UI change is needed.
- **Re-extract from CBO:** `uv run --with openpyxl python -I scripts/extract-cbo.py <62259 xlsx> --pb-xlsx <62385 xlsx> --diff data/facts/options.json` regenerates the CBO-sourced fact series and prints every change. Review it, then apply the changes to `options.json` by hand. `--out <file>` writes the extracted series to a separate file; it can't overwrite `options.json`, which also holds the non-CBO facts and the confirmed URLs.
- **Reword an option or reorganize sections:** edit `data/content/game-2026.json` only.
- **Add an option:** add a fact (with its source), then a content entry, then add its id to `shipped-ids.json`. Never reuse an id that is already in the registry.
- **Remove an option:** delete its content entry and add its id to `retired-ids.json`. Leave it in `shipped-ids.json` (append-only). The fact can stay.
- **Redesign the UI:** work in `src/ui/` against the engine API. Data and engine tests are unaffected. Run `pnpm smoke` before committing.
- **Refresh the news framing:** update `data/facts/context.json` (with `asOf`), then the intro copy.

## Docs vs. data
`docs/02` and `docs/04` are narrative and history. Once migrated, **`data/` is the source of truth for every number and claim**. Docs may summarize it but must not be the only home of a fact.
