# Political layer: build status (handoff)

As of Dec 24, 2026. Branch `politics-mvp` (pushed), worked in the worktree `.work/politics` of the main checkout. Spec: `00-synthesis.md` (approved, every §8 recommendation accepted). `pnpm test` (268 tests) and `pnpm typecheck` pass. Several commits are labeled WIP.

## Done
- **Engine** (`src/engine/politics*.ts`):
  - `compilePolitics` and the three validators
  - the standing rules, including the trade rule and the `net-tax-increase` scope
  - the gates per vehicle, with thresholds computed from seat counts
  - the override, capped at Long shot, the eligibility caps and "Best available"
  - `overlapPlan` (via `paretoPlans`), `whatItWouldTake` (in pairs), `windowsFor`
  - the coverage audit and staleness functions
  - the share codec (`v=law`, `veh=`); old links still work
- **Engine tests:** 22, on synthetic fixtures, including the party-mirror symmetry test and the vocabulary lint. Also 9 guard tests on the real data files.
- **Content:** `data/content/politics-2026.json` (labels, rule tables, reason templates, 24 areas).
- **Procedure facts:** `data/facts/procedure.json`.
  - seats (Senate 54 D + 2 I + 44 R; House 260–175), roles, filibuster and budget-resolution status, vehicle rules
  - **eligibility for all 64 options × 3 vehicles**, each with a citation
  - 4 forcing-event claims added to `context.json`
- **Stances:** `data/facts/positions.json` holds **42 draft records**. Every quote was checked against its archived copy. Report: `scout-2026-12.md`; resume notes: `scout-notes-wip.md`.
- **UI** (`src/ui/politics/`):
  - the toggle, the gate strip (including the phone bar), and stance lines with "Why ▸", in light and dark
  - the debrief, "Where they stand" and "How we rate" panels are written but untested
  - a layout preview runs on placeholder data: `/.work/preview/politics.html`

## Not done
1. **Mirror review** (fact-checker): one pass over positions.json. Records still list only `["scout"]` as reviewer, so they validate as drafts but **don't ship** (the engine needs two reviewers).
2. **Uncoded areas:** 11 of 24 have no stance for any role, among them Medicare, the payroll-tax cap, business and energy taxes, VAT, itemized deductions, farm subsidies and veterans. "No public position found" is a valid result; check before coding inferences.
3. **UI on the real engine:** ui's screenshots used stand-in rules. Re-run the view on the engine and the real data, test the debrief and the panels, and add smoke checks for the new view.
4. **Engineer leftovers:** the `pnpm check:politics` script (its functions exist), a dev-only `?politics=fixture` loader, the politics section of `docs/05`, and the remaining boundary tests.
5. **After Jan 3:** confirm seats, vacancies (MN-03) and roles from the Clerk and Senate.gov. Then the Klobuchar and Blackburn Senate appointments.

## Decisions for the user
- **Intro wording (main branch):** the scout notes that the March 19 deadline covers most of government, not all of it (VA, military construction and Congress are funded for the full year). It suggests "Funding for most of the government runs out…". The current wording is a docs/03 decision.
- **SNAP cost-share (main branch):** the farm bill signed Dec 23 delays SNAP's state cost-share to Oct 1, 2029. That may change option x3 and `docs/02` §1.5. A number check is needed.
- **Tariff options t3 and x6:** the President can act on these without Congress (e.g. USTR action after the Jan 25 hearings). The gate model assumes legislation, so decide how to show executive action.
- **Coding calls listed in `scout-notes-wip.md`:**
  - one inference rule, applied to both parties
  - whether `pres-ss-benefits` should be `opposes` (now) or `rules-out`
  - thin quotes behind `pres-tariff-repeal` and `hmaj-defense-increase`

## Spec readings the engineer chose (flag any you disagree with)
- Records with fewer than two reviewers validate but don't ship.
- A minority role joins a gate only when the computed need is above zero.
- "Per party" in "what it would take", and in the coverage audit, counts the President with his party.
- The House majority's party comes first in paired rows.
- Staleness countdowns need ISO dates: "FY2028" and "late 2032" don't tighten them.

## Team (named subagents; resume by name with SendMessage)
| Name | Owns |
|---|---|
| engineer | `src/engine/**`, `src/data/` loader and guards, `data/content/politics-2026.json` |
| ui | `src/ui/**`, `src/styles.css`, `scripts/smoke.mjs` |
| scout | `data/facts/positions.json`, scout docs |
| fact-checker | `data/facts/procedure.json`, `context.json` claims, the mirror review |
| synthesizer | the spec (`00-synthesis.md`) |

`data/sources/manifest.json` is shared: append-only, with small edits.
