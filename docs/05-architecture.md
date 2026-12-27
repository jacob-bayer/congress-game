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
  - the title, the optional `task` (the player's task in one sentence, shown first, in bold), the intro, notes and credits, and the footer "Sources:" list (it must name every source an option uses)
  - `claims`: the `context.json` claim ids the copy relies on
  - the **target rule**: target years, and the goal as a deficit % of GDP. Gaps are *computed* from the baseline facts, not typed in.
  - the box scale rule, and `optionRounding` (the page shows whole billions; facts keep CBO's precision)
  - sections (order, title, intro, and an optional `shortTitle` for the phone jump bar, e.g. "Health")
  - options: a content `id`, the `factId` it uses, title, description, `sourceLabel` (the row's "Source: …" text), section, group, `excludes`
  - exclusive groups
- **`shipped-ids.json`:** an append-only registry of every option id that has ever shipped. Ids appear in share links, so an id is never deleted from it or reused for a different policy.
- **`retired-ids.json`:** every shipped id that has been removed from the game, with what it used to mean.

### 4. Compile: `compileDataset(facts, content)` in `src/engine/`
A pure function that joins facts and content into the `Dataset` the engine already uses. It:
- picks the target-year values from each fact's series and rounds them per `optionRounding`
- computes the gaps from the baseline and the target rule
- carries each fact's `confidence` and source onto its option: the row links `sourceLabel` to the fact's `source.url`, else the manifest entry's URL, and shows an "Estimate" tag when `confidence` isn't `cbo-year`. `method` stays a note for maintainers.
- checks referential integrity and throws precise errors

Changing the target years or the goal (e.g. to 3% of GDP) becomes a one-line content edit.

### 5. Engine (`src/engine/`)
- The engine is pure, and is tested on **fixtures** (the 2010 data and the placeholder), not on real 2026 values, so content edits never break engine tests.
- `index.ts` is the public API and names what it exposes, so the modules' shared helpers stay internal:
  - `types.ts` (the `Dataset`) and `dataset.ts` (`parseDataset`, the `indexDataset` lookup tables)
  - `engine.ts` (selection rules, overlaps and `selectedOverlaps`, totals, split, box counts, `describeDeselections`)
  - `hash.ts` (the share codec), `feasibility.ts` (exact Pareto plans per overlap cluster), `format.ts`
  - `facts.ts`, `content.ts` and `compile.ts` (validation and the join), with `validation.ts` (shared patterns)
  - `template.ts`: the `{name}` / `{name.form}` placeholder pattern, `fillTemplate` and `joinList`. Every sentence the engine fills uses it, and `politics-validate.ts` checks templates with the same pattern, so what validates is what fills.
  - the political layer's `politics*.ts` ("Political layer" below)

### 6. UI (`src/ui/`)
- The UI imports **only** from `src/engine/index.ts` (the public API plus view-model helpers). It never imports JSON or engine internals. A test enforces this, for the UI's own tests too, so they can't use `src/data` fixtures.
- UI changes should never require touching `data/`.
- Vanilla DOM: parts are built once with `h()` / `s()` (`dom.ts`) and patched on each change (`setText`, class toggles). Lists are rebuilt (`replaceChildren`), the costly ones (stance lines, the ledger, the seat chart) only when their display value's fingerprint changes.

**Modules**
- `app.ts` owns the state (`selection`, `view`, `vehicle`, `totals`), builds the page and wires the parts together.
- Page parts:
  - `masthead.ts` (title, task line, the phone "More context" fold), `scoreboard.ts` (the grids, the split, Reset / Copy link, the compact bar) and `waffle.ts` (grid geometry)
  - `sections.ts` (option rows, cover lines, source lines), `option-text.ts` (a row's phrases and the "$0" rule) and `jump-bar.ts` (phone section chips)
  - `completion.ts`, `footer.ts` (notes, credits, sources), `feedback.ts`, `theme.ts` and `theme-toggle.ts`
- Shell services: `history.ts`, `announcer.ts`, `toast.ts`, `clipboard.ts`, `plan-edits.ts` (`removeFromPlan`, behind the layer's `onRemove`), and `sticky.ts` (it sets `--sticky-offset` / `--head-offset`, reveals the compact bar once the scoreboard scrolls away, and keeps keyboard focus clear of the bars). `messages.ts` holds every sentence the shell composes: link notices, tick announcements, progress, the Copy summary text.
- `politics/`, the "Could it pass?" view:
  - `index.ts` builds it and mirrors the app's state in `update()`. It changes the plan, the view or the bill only through the app's callbacks (`onView`, `onVehicle`, `onLoad`, `onAdd`, `onRemove`). On its first update it places the bill picker before "What each side needs", which depends on the bill.
  - `adapter.ts` and `adapter-trades.ts` turn engine results and content wording into the plain values in `display.ts`. The components render those and compose no political copy.
  - The components: `gate-strip.ts` (the strip and the compact bar's row), `vehicle-line.ts` (the bill picker), `wanted-filter.ts`, `stance-line.ts` (one block per option), `stand-table.ts` ("Where they stand" and the glyph key), `ledger.ts` ("What each side needs" and the balance), `seat-chart.ts`, `debrief.ts` (its state and buttons) with `debrief-sections.ts` (the stateless sections), `method.ts` ("How we rate"), and `sheet.ts` with `sheet-drag.ts` (the panels).
  - Shared pieces: `controls.ts` (view toggle, link buttons, disclosures), `parts.ts` (ratings, source links, reasons, lists), `glyphs.ts` (stance and standing shapes) and `text.ts` (fills the short `{name}` copy, formats dates).
- Pure modules (`messages`, `option-text`, `plan-edits`, `waffle`, `theme`, the seat chart's `seatLayout`, the stance words) have unit tests beside them.

**The update loop.** Every change goes through a setter in `app.ts`, then `render()`:
- `setSelection` (a tick, a suggestion chip, Load, Reset, a removal, Undo) replaces the current history entry's link. `setVehicle` does the same. `setView` (the toggle, "Could it pass? ▸") pushes an entry.
- `render()` recomputes the totals and calls `scoreboard.update`, `sections.update`, `completion.update` and the bottom buttons. In "Could it pass?" only, it also calls `layer.update`, which reassesses the plan.
- `hashchange` (a pasted or edited link, Back, Forward) decodes the hash and reconciles (below). `replaceState` fires no hashchange, so the page's own writes never loop back.
- Switching views or bills never changes the plan.

**History and `history.state`.** Ticks and bill changes replace the entry, so Back never steps through clicks. A view switch pushes one, so Back returns to the other view. Two writers share `history.state`, and each keeps the other's keys:
- `fixTheBudget` (`history.ts`) is the page's session id, on every entry the page writes. Stepping Back or Forward onto an entry with this session's id changes only the view, and that entry's link catches up with the plan, so an old entry never undoes later ticks. An entry without it is a link someone pasted or edited: it loads everything it names.
- `panel` (`sheet.ts`): opening a panel pushes an entry with the same URL and `{ ...history.state, panel: <id> }`.
  - Back closes the panel (a capture-phase `popstate` handler that stops the event there).
  - Escape, ×, the backdrop and a drag go back over the entry, so entries never pile up. If the plan changed inside the panel (Load, a chip), the entry below gets the current URL first.
  - A view switch closes panels without touching history.
- A view switch sets `history.scrollRestoration = 'manual'`, so Back and Forward keep the same rows in view.

**Announcements.** One polite, atomic live region (`announcer.ts`) gets each change as a single message: what a tick selected or replaced, the overlap notices, where the plan stands and, in "Could it pass?", the verdict. While a panel is open the page behind it is inert, so the message goes to that panel's own hidden region instead. In the compact bar, the parts that repeat the scoreboard (the years, the split, the "Could it pass?" row) are `aria-hidden`. Its "See your plan ↓" button is not, and neither are the phone jump chips: a `<nav aria-label="Sections">`, the current chip marked `aria-current`. The chips stay out of the tab order (keyboard users have the headings and the skip link), and a jump moves focus to the section's heading.

**Toast (`toast.ts`).** One fading notice at a time, for changes the player might not see: options an overlap deselected elsewhere on the page, problems with a link, a reset or a removal, a copy the clipboard refused, and the first time both gaps close (with **See your plan**, unless the scoreboard's own button is on screen).
- Its text is hidden from screen readers, because the live region says the same.
- It can carry one action. Reset shows "Plan reset." with **Undo** for 8 s (the timer pauses under the pointer or focus), and Undo restores the exact previous plan. The layer's `onRemove` (ids, its own notice, where focus returns) gets the same Undo.
- A Reset or removal from the keyboard moves focus to Undo, and Undo or Escape returns it. One from a mouse or touch leaves focus alone.
- Any other plan change (a tick, a chip, Load, a pasted link) withdraws the Undo (`dismissAction`), so it can't throw that change away.
- A toast without an action is inert: it never takes a click.

**Share links** (`engine/hash.ts`, a public contract). `#s=<ids>`, in page order and joined by `.`, then `&v=law` and `&veh=<vehicle id>` when they aren't the defaults ("Share codec" below).
- Decoding is forgiving: case, spaces, duplicates and `,` separators don't matter.
- It reports `unknown` ids (not in the game any more), `dropped` ids and an `unknownVehicle` (which falls back to "Best available"). A dropped id is one a later id in the same link replaced, from the same exclusive group or an overlapping option: the later one wins, as if they had been clicked in that order.
- `messages.ts` turns the three into one toast and one announcement, e.g. "This link included 2 options that can't be combined with later choices in it; they were skipped."
- A hash with no `s`, `v` or `veh` (e.g. `#options`) is an in-page anchor and never touches the plan. That is also why the skip link moves focus itself.

**Theme.** `theme.ts` decides the theme. An inline script in `index.html` applies a remembered choice before first paint, and `src/ui/theme.test.ts` keeps its storage key and the palettes in step.

**Styles.** `src/styles.css` is only a commented list of `@import`s in cascade order, and Vite inlines them into one stylesheet. Where two selectors tie, the later file wins, so a new file goes where its rules belong in the order:
- the page (`src/styles/`): `tokens.css`, `base.css`, `theme-toggle.css`, `header.css`, `buttons.css`, `scoreboard.css`, `compact.css`, `sections.css`, `completion.css`, `notice.css` (the toast), `feedback.css`, then `narrow.css`;
- "Could it pass?" (`src/styles/politics/`, all hidden in "Your budget"): `base.css`, `gate-strip.css`, `vehicle-line.css`, `stance.css`, `compact-law.css`, `sheet.css` (drawer and bottom sheet), `debrief.css`, `stand-table.css`, `narrow.css`, then `trades.css`.

The two `narrow.css` files hold the narrow- and short-screen overrides for the files before them, at the same specificity, so they only win by coming later. For example, the phone `.btn` padding beats `.cover-btn` in `sections.css` that way. Moving their rules into the component files would change the cascade. The page's `narrow.css` also holds the "Could it pass?" rule that swaps the sticky scoreboard for the compact bar below 1000 px tall. `trades.css` comes after the layer's `narrow.css` and keeps its one phone rule at its own end.

Colors are tokens in `tokens.css`: the light palette and two dark blocks (the system's dark mode and the toggle's), which `theme.test.ts` checks. A new color token goes in all three.

## Tests that guard the boundaries
| Test | Catches |
|---|---|
| Sources (`src/data/sources.test.ts`): every `sourceId` in facts and content exists in the manifest; the footer lists every source an option uses; local copies in `.scratches/`, where present, match the manifest's hashes | uncited numbers |
| Facts: schema; the series covers the target years; `total10` ≈ sum of the years for `cbo-year`; `method` present when estimated; sign sanity | bad or untraceable numbers |
| Content: schema; every `factId` and `excludes` id exists; no active id is in `retired-ids.json`; ids are link-safe | broken references, reused share-link ids |
| Id stability (`src/data/ids.test.ts`): every active id is in `shipped-ids.json`; every registry id is active or retired; no id is both. No snapshot, so nothing can be accepted silently | silently broken share links |
| Compile (`src/data/content.test.ts`): the gaps computed from the baseline match the published targets; the feasibility rule holds | design-rule regressions |
| Engine (`src/engine/*.test.ts`): fixtures only, including the share codec, overlaps, the template filler and the political layer | logic regressions |
| UI import boundary (`src/architecture.test.ts`): `src/ui/**`, tests included, imports only `src/engine/index.ts` | UI coupling to data or internals |
| UI helpers (`src/ui/**/*.test.ts`): the pure parts, i.e. the shell's sentences, a row's phrases, removing options, grid titles and geometry, the theme and its no-flash script, the seat layout, the stance words, the stance block's fingerprint | wording and layout regressions, without a browser |
| Display on shipped data (`src/data/debrief-display.test.ts`, `stance-display.test.ts`): the bill step, reason bullets, "(in your plan)" marks; research notes never rendered; "Publisher, date" link text | display rules drifting from the data |
| Loader (`src/data/load.test.ts`): which dataset and layer each URL gets, in dev and with `DEV` false; the layer is dated by the player's local day; a missing or broken layer drops the view, never the game | dev parameters in production; a bad politics file breaking the game |
| Vocabulary lint (`src/data/ui-copy-lint.test.ts`): `bannedWords` over every string in `data/content/*.json`, and over the copy in `src/ui/**`, `src/main.ts` and `index.html` (literals read with Vite's parser) | coded words in player-facing copy |
| Politics guards (`src/data/politics.test.ts`, `dev-only.test.ts`): see "Political layer" below | unreviewed or inconsistent political records; dev fixtures in the bundle |
| Feedback (`src/net/feedback.test.ts`, `feedback-worker/src/*.test.ts`): the sender's request and its contract with the Worker (length cap, honeypot, body cap); the Worker's handler end to end, with a stand-in D1 | a sender and Worker that disagree; oversize bodies |
| Smoke (`pnpm smoke`, not in `pnpm test`): below | UI wiring broken by redesigns |

**The smoke test** (`scripts/smoke.mjs`) starts its own Vite server (from port 5190, with its own cache, so a running dev server is never touched). It drives the installed Chrome through playwright-core (`channel: 'chrome'`, no downloads), so it needs the Bash sandbox off. It is one function per area, run in order:
- `fixture2010`: exact 2010 numbers;
- `shippedData`: the scoreboard against the engine's own totals, so number edits don't break it;
- `themeToggle`, and `feedback` (the network mocked);
- `politicalLayer`: the view, trades, the cap line, view links, panels and the debrief (on `?politics=fixture` where stances must show), then stances on the shipped data;
- `shell`: resizing, Reset and Undo, view history, linked plans, the compact bar, touch targets, Copy summary;
- `budgetList`: cover lines, sources, "$0", the phone table, the fold, the jump bar;
- `uiRefactorFixes`, then `fixBudget` ("past the target", the phone success moment, 44 px tap targets, the filter-aware and labelled jump bar, a refused copy, each "Use this instead" named) and `fixPolitics` (the named "Needs a trade" states, the empty overlap plan, "Wanted by", chip ink, the bill gate's Remove with Undo and Switch, the phone ledger line, 44 px targets in "Could it pass?", the quick P3s).

Several areas share the first page, in that order. Shared helpers (`newPage` / `watch`, `load`, `tick`, `board`, `checkedIds`, `vehicleButton`) keep each area short, and `watch` fails the run on any page error. New checks go in their own function or block.

## Feedback
The corner "Feedback" button opens a small dialog (`src/ui/feedback.ts`) that sends `{ message, page }` to a Cloudflare Worker in `feedback-worker/` (D1 storage, no IP or user agent kept; see its README). The UI never fetches: `src/net/feedback.ts` holds the endpoint (`VITE_FEEDBACK_URL` overrides it) and the `fetch`, and `main.ts` passes it to `mountApp` as `sendFeedback`. With no endpoint the button is left out. The Worker's request checks (`feedback-worker/src/validate.ts`) and its handler (`index.test.ts`, with a stand-in D1) run in `pnpm test`; `pnpm smoke` drives the dialog with the network mocked.

## Workflows
- **Correct a number:** edit `data/facts/options.json` (values, source locator, confidence, `verifiedOn`), then run `pnpm test`. No content or UI change is needed.
- **Re-extract from CBO:** `uv run --with openpyxl python -I scripts/extract-cbo.py <62259 xlsx> --pb-xlsx <62385 xlsx> --diff data/facts/options.json` regenerates the CBO-sourced fact series and prints every change. Review it, then apply the changes to `options.json` by hand. `--out <file>` writes the extracted series to a separate file; it can't overwrite `options.json`, which also holds the non-CBO facts and the confirmed URLs.
- **Reword an option or reorganize sections:** edit `data/content/game-2026.json` only.
- **Add an option:** add a fact (with its source), then a content entry, then add its id to `shipped-ids.json`. Never reuse an id that is already in the registry.
- **Remove an option:** delete its content entry and add its id to `retired-ids.json`. Leave it in `shipped-ids.json` (append-only). The fact can stay.
- **Redesign the UI:** work in `src/ui/` against the engine API. Data and engine tests are unaffected. Run `pnpm smoke` before committing. For styles, see "Styles" under UI above.
- **Refresh the news framing:** update `data/facts/context.json` (with `asOf`), then the intro copy.

## Docs vs. data
`docs/02` and `docs/04` are narrative and history. Once migrated, **`data/` is the source of truth for every number and claim**. Docs may summarize it but must not be the only home of a fact.

## Political layer ("Could it pass?")
Spec: `docs/politics/00-synthesis.md`. It uses the same layers as the game and never changes a number; it rates a plan's path through Congress. Politics keys on **fact ids**, so rewording or re-sectioning an option never orphans its politics.

```
data/facts/positions.json       areas (area id → fact ids) and stance records (actor, stance, evidence, fit, quote, source, asOf, reviewers,
                                notes; researchNotes for maintainers, never rendered)
data/facts/procedure.json       seats, vacancies, roles, filibuster and budget-resolution status, vehicle rules, eligibility (fact × vehicle)
data/facts/context.json         forcing-event dates (deadlines, expirations), as dated claims
data/content/politics-2026.json labels, rating rule tables, reason templates, windows, the view's copy, staleness thresholds, coverage
                                tolerance, banned words
        │  compilePolitics(facts, content, index) — pure, validated, throws PoliticsError with every problem
        ▼
src/engine/politics*.ts         assessPlan, overlapPlan, whatItWouldTake, windowsFor, coverageAudit, staleCells (fixtures only)
        ▼
src/ui/politics/                the toggle, gate strip, bill picker and filter, stance lines, trades (ledger, balance, seat chart),
                                the panels: debrief, "Where they stand", "How we rate"
```

### Files
- **Engine:** `politics-types.ts` (types and the closed vocabularies: roles, stances, evidence, vehicles, ratings), `politics-validate.ts` (one validator per file, plus the vocabulary lint), `politics-compile.ts` (cross-file checks; areas, overrides, eligibility; vote thresholds computed from seats, vacancies and the VP, never typed in), and the rules: `politics-cells.ts` (ratings, cells, standing), `politics-assess.ts` (gates, `assessPlan`), `politics-debrief.ts` (overlap plan, concessions, windows), `politics-trades.ts` (ledger, balance, seats), `politics-audit.ts` (coverage, staleness) and `politics-describe.ts` (every filled sentence, through `template.ts`). `politics.ts` is the barrel: it re-exports by name what `index.ts` may expose, so the modules' shared helpers stay internal. Tested in `politics.test.ts` on `politics-*.fixture.json`, keyed to the placeholder dataset (p1–p16), including the party-mirror symmetry test.
- **Content:** `politics-2026.json`'s `copy` holds the view's sentences, and the UI fills only short placeholders in them (a date, a rating, a bill's name). A few plain button labels ("Why", "Check my plan", "Load this plan", "Compare") are in the code. The UX pass (Dec 26) added keys next to their area's, all in `copy` except `tradeBases` and `evidenceShort`, which sit beside `ratings` and `evidence`:
  - the rating's state: `tradeBases` (the four states a "Needs a trade" can be) and `ratingBasis` ("{rating} ({basis})"), plus `methodTradeBases` for "How we rate";
  - the bill step: `gateBill`, `gateNotReached`, `removeIneligible*`, `removedNotice*`, `switchVehicle` and `rideTag`. Each rating also has a `short` label for the phone bar;
  - the debrief: `concessionAdded`, `askInPlan`, `overlapEmpty`;
  - the filter: `filterEmpty`, `filterShowAll`;
  - stances: `stanceNoneFound`, `tableIntro`, `tableStale`, and `evidenceShort` for the Why rows;
  - the ledger: `asksExplained`, `ledgerOffset`, `ledgerDivided`, `ledgerReopens`, `ledgerEffect`, the five `ledgerHeld*` lines, `ledgerNotNeeded`, `ledgerScope`, `askCovered`, `keyLabel`, `balanceSplit`, `balanceSplitPart`.

  `standings` now use the glyph key's words ("Wants / Open to", "Trade in place", "Opposes", "Has ruled it out"), and the `asks` reason reads "Wanted by … in this game". The budget view's sentences (link notices, announcements, Copy summary) are in `src/ui/messages.ts` and `option-text.ts`, under the code-copy lint.
- **UI:** `src/ui/politics/`, mapped under "UI" above.
- **Data:** `src/data/politics.ts` loads the files through `import.meta.glob`, so the game builds and runs unchanged while `positions.json` or `procedure.json` is missing. `src/data/load.ts` compiles the layer at startup; a bad politics file logs and drops the view, never the game.
- **Guards** (`src/data/politics.test.ts`, on the real files): each file validates; seats sum to chamber sizes; every shipped option has an area and an eligibility tag for each vehicle; every shipped record has two reviewers; the coverage audit is within tolerance; content, rationales and notes pass the vocabulary lint; the drafts compile; the `check:politics` report has no validation errors.

### Unknowns and notes
- The debrief's most ambitious plan (`overlapPlan`, and the plans behind "what it would take") leaves out every option no role has a coded stance on: an unknown is not a path. `OverlapPlan.leftOut` lists them and the debrief says how many, neutrally (`copy.overlapLeftOut`).
- Trade help (`tradeLedger`, `partyBalance`, `chamberSeats`, `wantedBy`, plus `describe*` helpers) restates the §4.2 trade rule per role as counts. The seat charts shade seats by party standing and are not a vote prediction (00-synthesis §10). `wantedBy` returns the roles that want or are open to an option. The "Wanted by" tags and the filter show only `wants`, the stance the trade rule counts.
- "Needs a trade" covers four states, and every place it shows names which one (`tradeBases` in `politics-assess.ts`: a trade in place, divided or no position found, more asks needed from a side needed only in part, bill rules unsettled). The rating rule itself is unchanged.
- `content.optionNotes` attaches notes to fact ids for the politics view (`optionNotes(p, id)`), e.g. that the President can act on t3 and x6 by executive action. Notes never change a gate or a rating.

### The two-reviewer ship rule
A record ships only when `reviewers` lists **two distinct reviewers**. Records with fewer validate (so a draft is checked as soon as it's written) but `compilePolitics` leaves them out and lists them in `Politics.drafts`. Their cells show "No public position found" until a second reviewer signs off. `includeDrafts: true` keeps them, for dev views and the report only.

### Share codec
The hash gains `v=law` (the political view) and `veh=<vehicle id>` (`funding-bill`, `reconciliation`, `sixty-vote-bill`), e.g. `s=d1.m7&v=law&veh=reconciliation`. Both are omitted at their defaults (budget view, best available vehicle), so a budget-view link is byte-for-byte what it was, and old links open in the budget view. An unknown `veh` falls back to best available, with a notice ("Share links" under UI). Vehicle ids are a public contract like option ids.

### `pnpm check:politics [YYYY-MM-DD]`
Prints, for today (or the given date): what ships, by role; the coverage audit (stance × evidence counts per role, each party's "no public position" share against the tolerance); the drafts held for reviewers, and the audit as it would be if they all shipped; areas no role has coded, drafts included; stale cells, shipped and among drafts. It exits 1 only on validation or compile errors, never on coverage gaps, drafts or staleness. It isn't part of `pnpm test`, because staleness depends on the date. It loads `src/data/politics-report.ts` through Vite (`scripts/check-politics.mjs`, no port opened).

### Dev-only views
- `?politics=fixture`: the placeholder dataset with the politics fixtures plus `src/data/politics-dev.fixture.json` (synthetic, all reviewed), so the view can be seen with shipped-looking stances.
- `?politics=drafts`: the real data with drafts included, as if reviewed.

Both sit behind `import.meta.env.DEV`. `vite.config.ts` fails the build if a module matching `DEV_ONLY_MODULES` (`budget-2010`, `*.fixture.json`, `politics-fixture.ts`) reaches the bundle, and `src/data/dev-only.test.ts` checks that the pattern covers every fixture and that the loader reaches them only through guarded dynamic imports.

### Workflows
- **Add or change a stance:** edit `positions.json` (quote checked against the archived source, `asOf`, `verifiedOn`, add the source to the manifest), then a second reviewer adds their name. Run `pnpm test` and `pnpm check:politics`.
- **Seats, vacancies, roles change:** edit `procedure.json`; thresholds follow.
- **Wording, rules tables, thresholds:** `politics-2026.json` only.
