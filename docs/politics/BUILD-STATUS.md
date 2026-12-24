# Political layer: build status (handoff)

As of Dec 24, 2026. Branch `politics-mvp`, worked in the worktree `.work/politics` of the main checkout. Spec: `00-synthesis.md` (approved). Public preview: https://jacobbayer.dev/congress-game/preview/?v=law (production build of this branch, noindex; every push here redeploys it via `.github/workflows/preview-trigger.yml` → main's `pages.yml`). All four checks pass (`pnpm test`: 300 tests).

## Done
- **Engine** (`src/engine/politics*.ts`): rules, gates, override, eligibility caps, "Best available", `overlapPlan`, `whatItWouldTake`, coverage audit, staleness, share codec (`v=law`, `veh=`). Since the last handoff:
  - The most ambitious plan (and "what it would take") leaves out options no role has a stance on, and says how many.
  - Option notes with cited claims (`optionNotes`); used for the t3/x6 executive-action note.
  - `actorInlineLabels` for mid-sentence labels ("the President").
- **Procedure facts** (`procedure.json`): seats, roles, vehicle rules, eligibility for 64 options × 3 vehicles.
- **Context claims:** statute claims for executive tariff action (`tariff-authority-301-impose`, `-301-terminate`, `-338`).
- **Stances** (`positions.json`): 54 records, 53 with two reviewers (scout + fact-checker) and shipping. Held: `smaj-snap-restoration` (needs a second outlet).
- **Coverage:** 18 of 24 areas coded. No public position found for veterans' disability, Medicare payments, the health-plan tax exclusion, itemized deductions, new broad taxes and energy taxes beyond r19. "No public position" by party: R 75%, D 67% (within the 15% tolerance).
- **UI** (`src/ui/politics/`): runs on the real engine and data. Debrief, "Where they stand", "How we rate", empty-plan prompt, collapsed plan list, option notes with sources, capped-rating reason under the gate strip, phone table at 390px. Smoke checks cover the view.
- **Tooling:** `pnpm check:politics [date]`; dev-only `?politics=fixture` and `?politics=drafts` (build-guard test in `src/data/dev-only.test.ts`); docs/05 "Political layer" section.

## Lead decisions (Dec 24; the user delegated all calls)
- Intro on main: "Funding for most of the government runs out on March 19, 2027."
- SNAP x3: unchanged. CBO hasn't scored the enacted farm bill; both target years fall after cost-sharing starts (Oct 1, 2029). docs/02 updated on main.
- Tariffs t3/x6: gates unchanged; a cited note says the President can also act without Congress.
- `rules-out` needs explicit language, repeated, from the role's leader or a caucus/official document. So `pres-ss-benefits` and `smaj-ss-benefits` stay `opposes`.
- Dropped for thin evidence: `pres-tariff-repeal`, `hmaj-defense-increase`, `pres-gas-tax`.
- Party-line votes count as `reported`/`directional`, for both parties.
- The inference rule (oppose reversing / extending the 2025 law the party enacted / opposed) is confirmed for both parties; the Democrats' medicaid records rest on their stated agenda, labeled separately.
- Two reviewers for the preview are scout + fact-checker. The spec's user sign-off happens at the merge into main.
- `check:politics` stays out of `pnpm build`.

## Not done
1. **Merge into main:** ask the user first.
2. **After Jan 3, 2027:** confirm seats, vacancies (MN-03) and roles from the Clerk and Senate.gov; then the Klobuchar and Blackburn Senate appointments.
3. **Dec 23 farm-bill signing:** once an archived source confirms it, make `pres-farm-subsidies` `formal` and add the counter-signal note to `pres-snap-restoration`.
4. **Leads pending archives:** veterans' disability (Bost bill; Blumenthal release), the Wyden–Schumer data-center depreciation draft, and the unarchived items in `scout-notes-wip.md`.
5. **Staleness:** many records date from Mar–Apr 2026 and pass the 90-day limit; `check:politics` lists them. Refresh as 2027 statements appear.
6. **Calibration:** the most ambitious plan is small (about 9% of the FY2036 gap before the latest records) because many options have no positions. Re-check it as coverage grows.

## Team (named subagents; resume by name with SendMessage)
| Name | Owns |
|---|---|
| engineer | `src/engine/**`, `src/data/**`, `data/content/politics-2026.json`, build and deploy config |
| ui | `src/ui/**`, `src/styles.css`, `scripts/smoke.mjs` |
| scout | `data/facts/positions.json` records, scout docs |
| fact-checker | `procedure.json`, `context.json` claims, reviews of positions |

`data/sources/manifest.json` is shared: append-only, with small edits.
