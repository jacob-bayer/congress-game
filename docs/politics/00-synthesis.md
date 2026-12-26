# Political layer: proposed MVP

Owner: synthesizer. Date: Dec 24, 2026. **Status: approved Dec 24, 2026, with every §8 recommendation accepted.** Built on branch `politics-mvp` and merged to main (PR #1). Display changes since: §10 (trade help) and §11 (the Dec 26 UX pass).
Inputs: `vote-modeler.md`, `game-designer.md`, `hill-insider.md` (this folder), `docs/03`, `docs/05`. Seed data: `scout-2026-12.md` (due; not yet landed when this was written).
fact-checker's Dec 24 corrections (seats, overrides, the President's statements, historical tallies and deal sizes, recomputed sums) are folded in. Items still marked **(pending …)** await a source.

## 1. The proposal

An opt-in second view, **"Could it pass?"**, sits beside today's game and leaves it untouched. It judges the player's plan the way a deal is actually judged: first by the **vehicle** (the March 19 funding bill, reconciliation, or a 60-vote bill such as a debt-limit deal), then at three **gates** (House, Senate at 60 or 51, President, with a veto override as the fallback). Each gate is rated from a **sourced, dated "where they stand" table**: five actors (the President, plus each party in each chamber) by about 15 policy areas. The rating has four steps: **Has a path · Needs a trade · Long shot · No path in 2027**. Each rating gives its reasons, and every reason links to a quote and a date. A **debrief** answers the user's question ("why can't it be closed now?") with:
- the most ambitious plan every needed signer is at least open to;
- what each side would have to accept to go further, always shown in pairs;
- when the blocked pieces could plausibly pass.

There are no vote counts, no named-member predictions and no probabilities.

**What the player sees, step by step**
1. **Your budget** stays the default view, unchanged. A quiet link under the split reads "Could it pass? ▸" (the view's own name; "Could this pass?" until Dec 26), and the completion panel gets the same line. The view is stored in the share link (`&v=law`), and old links open in Your budget.
2. In **Could it pass?**, a vehicle line appears above the first section. It defaults to "Best available", which the engine picks. Options that can't ride on the chosen vehicle are dimmed and get a one-line reason. They are never deselected: switching views or vehicles never changes the plan.
3. Each option row gains one **Where they stand** line. Glyphs are shapes, not party colors: ● wants or open to · ◐ divided · ○ opposes · ⊘ has ruled it out · ? no public position found. "Why ▸" expands one row per actor: stance, one-line reason in that side's own framing, evidence type, date, and a source link. It also shows the option's own rating ("On its own: Needs a trade").
4. The sticky scoreboard gets one **gate strip**. It updates on every tick.
5. **Check my plan** (any time) and the completion panel open the **debrief**. A "Where they stand" link opens the full area × actor table, and "How we rate" opens the published rules (§4).

```
 [waffle 2030]   [waffle 2036]   [split]                  ( Your budget | Could it pass? )
 COULD IT PASS?   Vehicle: Best available ▾ (a 60-vote bill)          Positions as of [date]
   House: Has a path  ·  Senate (60): Needs a trade  ·  President: Long shot  →  Long shot   Why ▸
 ───────────────────────────────────────────────────────────────────────────────────────────
 [x] [option title]                                                   $X billion   $Y billion
     [description]
     WHERE THEY STAND  President ○ · House D ● R ○ · Senate D ● R ◐                  Why ▸

 DEBRIEF   Your plan: Long shot in 2027 (60-vote bill)
   Why        1. President: [needs-template reason, source, date]   2. Senate: [...]
   Most ambitious plan with a path   saves $A (2030) / $B (2036), N% of the 2036 gap   [Load] [Compare]
   What it would take   If Republicans accepted [areas] → +$C   ·   If Democrats accepted [areas] → +$D   ·   Both → +$E
   When the rest could pass   [area] → [window, date, source]
```
(Glyphs and labels are illustrative. No cell has been coded yet. Every dollar figure in the debrief is computed by the engine from `data/facts`.)

## 2. Scope

| In the MVP | Why |
|---|---|
| The view toggle (sandbox default) | The values game must never show a red X to a player who only wants to set priorities (game-designer, ground rule 1). |
| Vehicles and gates, including veto and override | This is the least contestable layer, and it carries the central 2027 lesson: the President and the 60th senator decide, not the House. All three docs agree. |
| Eligibility tags (option × vehicle) | Procedural facts. They stop "a tax increase in a CR" or "Social Security in reconciliation". |
| The "where they stand" table (5 actors × ~15 areas, with per-option overrides) | It answers "what Congress wants, what the President wants" directly. Every other output depends on it. |
| Per-option and per-plan ratings with reasons | This is the guidance the user asked for, and it explains instead of predicting. |
| Debrief: overlap plan, paired concessions, windows | It is the antidote to "nothing can pass". Every verdict ends with a non-zero plan and a "when". |
| Neutrality and staleness checks (§4.6, §5) | Without them the layer can't ship credibly. |

| Deferred | Why |
|---|---|
| Member-level predictions, vote counts, vote waffles, ideal-point pivots | These are the most checkable and most often wrong output, and the biggest credibility risk (hill-insider §5). Freshmen have no records. Revisit only if replays beat the party baseline (vote-modeler §4.1). |
| Wings or blocs as separate rows | Caucus lists are partial and asymmetric. In the MVP, blocs appear only as sourced notes inside a cell (§4.1). |
| Weighted scores, salience, "no-deal cost" modifiers | They need calibration we don't have. The MVP uses lexicographic rules a reader can audit. |
| "The 60th vote" move hints, the Deal Room, what-if scenarios, the ambition-vs-odds chart | Each needs a utility model (L effort), and hints risk steering players toward one kind of answer. |
| Real-plan presets (the President's requests, a Democratic agenda) | The mappings need fidelity work and a fact-check, and the brainstorms' sums for them are stale (§7). |
| Durability tags, gimmick flags, process cards (a fiscal commission) | Useful, but the MVP keeps only the funding-bill note ("sets fiscal 2027 only; counts in 2030/2036 only with caps"). |
| Polls, district exposure, vulnerability, donors | Low predictive gain, high selection risk. Donor modeling invites a "bought" inference. |
| A historical backtest (2011–2023 deals) | Phase 4. It is a ship gate for dropping the beta label (Q6). |

## 3. Where it fits the architecture

Layer rules are as in `docs/05`. Politics keys on **fact ids**, so rewording an option never orphans its politics (vote-modeler §7).

**Facts (`data/facts/`): what is true, each record with a source and `asOf`**
- **`positions.json`**
  - `areas`: id → list of fact ids. The scope of a stated position is part of the claim, so it lives in facts. Every fact id belongs to exactly one area.
  - `positions`: each record holds:
    - `actor` (a role, below), `appliesTo` (an area id or fact ids; fact ids override the area)
    - `stance`, `evidence`, `fit` (exact / similar / directional)
    - `quote` (verbatim, short) or, if inferred, `rationale`
    - `source: { sourceId, locator }`, `asOf` (the statement's date), `verifiedOn`, `reviewers` (2)
    - optional `scope` and `notes` (bloc notes and other context, shown in the Why panel), and `researchNotes` (for maintainers: how a record was coded and what would change it; never shown)
- **`procedure.json`**
  - seats by party per chamber; which party holds the presidency, each majority and the VP
  - filibuster and budget-resolution status (dated)
  - vehicle rules with legal citations (Budget Act §310(g), Byrd rule §313)
  - `eligibility`: fact id × vehicle → `eligible | contested | ineligible`, with a citation
  - Seats are settled: House D 260, R 175 (final Dec 15). Senate: 56 in the Democratic caucus (54 D + 2 I), R 44 (AP, Nov 18).
  - January appointments keep the Senate split. They also leave a House vacancy (D 259 + 1) when Rep. Kelly Morrison moves to the Senate.
  - So thresholds are **computed from seats, never typed in**. An override needs 30 House Republicans, or 31 during the vacancy. Procedure facts are still set from the Clerk and Senate.gov after Jan 3, with every vacancy recorded.
- **`context.json`** (existing): add the forcing-event dates as claims. Several are already there (March 19, the debt-limit X-date, trust-fund depletion). Add Dec 31, 2028 (the 2025 law's temporary provisions expire), the Highway Trust Fund in FY2028, the SALT cap reverting at the end of 2029, and Jan 20, 2029.
- **`manifest.json`**: every statement or article gets a Wayback `id_` link and a hash, like the CBO files. News pages change; archives don't.

**Content (`data/content/politics-2026.json`): design choices and words**
- actor labels and order; vehicle names and descriptions ("gets around the filibuster, not the veto"); area labels
- the rating rule tables in §4, as data: the engine applies them, and "How we rate" renders the same table
- reason templates (needs-language only), window wording per area, the method note
- staleness thresholds, the coverage-audit tolerance, and the banned-vocabulary list

**Engine (`src/engine/politics.ts`, a barrel over the `politics-*.ts` modules, exported via `index.ts`; see `docs/05`): pure, tested on synthetic fixtures only**
```ts
type Role = 'president' | 'house-majority' | 'house-minority' | 'senate-majority' | 'senate-minority';
type Stance = 'wants' | 'open' | 'divided' | 'opposes' | 'rules-out' | 'none';
type Vehicle = 'funding-bill' | 'reconciliation' | 'sixty-vote-bill';
type Rating = 'path' | 'trade' | 'long-shot' | 'no-path';
compilePolitics(facts, content, index): Politics          // validates refs, resolves areas + overrides; throws precisely
assessPlan(p, index, selection, vehicle?): Assessment    // { vehicle, overall, gates[{ gate, rating, standings, reasons }], asOf }
overlapPlan(p, index, vehicle): PlanPoint                // §4.5, via the existing paretoPlans()
whatItWouldTake(p, index, vehicle): Concession[]         // per party, then both; §4.5
windowsFor(p, areaIds): Window[]
```
Reasons are structured as `{ template, params, sources }`. The wording comes from content, so the engine never writes copy.

**UI (`src/ui/politics/`)**: the toggle, stance lines, gate strip, vehicle line, debrief, the "Where they stand" table and the method note. The UI imports only `src/engine/index.ts`. The hash codec gains `v` and the vehicle, and stays backward-compatible.

**New boundary tests**
- every position has a source, `asOf`, evidence and two reviewers
- an `inferred` record is never `rules-out`
- every shipped option has an area and an eligibility for every vehicle
- seat counts sum to the chamber sizes (listed vacancies allowed)
- the symmetry test and the coverage audit (§4.6)
- the vocabulary lint
- `pnpm check:politics` reports staleness. It is not part of `pnpm test`, because its result depends on the date.

## 4. Rating rules

**4.1 Stances and evidence.**
- The evidence ladder, strongest first: `formal` (the President's budget, a Statement of Administration Policy (SAP), a signed pledge, a budget resolution or caucus budget, a signed law) > `official` (a statement or press release) > `reported` (on-record remarks reported by two outlets) > `inferred` ("our read", with a rationale).
- `rules-out` requires `formal`, or repeated `official` statements. Inferred stances are capped at `opposes`.
- `none` ("no public position found") is the default and is never filled in by inference.
- `fit` keeps evidence honest about scale. For example, the House's 320–71 site-neutral vote (Dec 11, 2023) covered only a narrow piece (Part B drugs at off-campus hospital clinics), so it is `directional` evidence for h9, not a vote for h9's scope.
- **Bloc notes:** a bloc (SALT-state members, defense hawks, the Progressive Caucus, the Freedom Caucus, etc.) can turn a cell to `divided`, but only with its own public, sourced position: a letter, a caucus budget, a pledge or a recorded vote. The same rule applies in both parties.

**4.2 An actor's standing on a plan.** For each role, over the selected options eligible on the vehicle:
1. Any `rules-out` cell whose scope fires → **ruled out**.
2. Otherwise, count the policy areas containing an `opposes` cell. If the plan also includes at least that many items the role `wants` (cost options x1–x6 and savings options alike), the standing is **offset**; otherwise **opposed**. This is the **trade rule**: *each wanted item offsets opposition in one area*. One sweetener can't buy a whole package, and the pairing is visible.
3. Otherwise, any `divided` or `none` cell → **divided**.
4. Otherwise → **supports**.

*Scope:* the MVP has one scope, `net-tax-increase`, for commitments that, like the Taxpayer Protection Pledge as ATR reads it, apply to a plan's net tax change (vote-modeler P4). Such a cell fires only if the plan's tax-kind savings sum above zero in either target year. So a rate increase paired with x4 can register as the 2012-style trade. Any commitment from either side may use a scope.

**4.3 Gates by vehicle.** Rules name **roles, never parties**. Party labels come from `procedure.json`.

| Vehicle | Can ride | House | Senate | President |
|---|---|---|---|---|
| March 19 funding bill (appropriations or CR) | Discretionary only. Sets FY2027 only; 2030/2036 savings assume later caps (note shown). | majority (whole) | majority (whole) + minority (part), 60 | President, or override |
| Budget reconciliation | Taxes and mandatory spending; no Social Security. s1–s3 are `contested`, treated as 60 until CRS confirms. | majority (whole) | majority (whole), 51; VP Vance breaks ties | President, or override |
| 60-vote bill (debt-limit deal or bipartisan bill) | Anything | majority (whole) | majority (whole) + minority (part), 60 | President, or override |

- **Override:** the majorities (whole) plus both minorities (part), always capped at **Long shot**. Congress has overridden Trump twice, on the FY2021 NDAA (Senate 81–13, Jan 1, 2021) and on the second Epstein files bill (Dec 17, 2026; House 415–5, Senate 98–1), and never on a tax or deficit bill.
- **"Best available":** the engine rates every vehicle the plan fits and shows the best result, breaking ties in table order. Splitting one plan across two bills is deferred.
- **Eligibility:** an `ineligible` selected item gives **No path on this vehicle**, citing the rule. A `contested` item caps the rating at **Needs a trade**. Either way the bill shows as the first step (§11).

**4.4 Standing → gate rating** ("whole" = the gate needs the role nearly united; "part" = it needs only some of its members, e.g. 4 of 44 senators):

| Standing | Whole-role gate | Part-of-role gate |
|---|---|---|
| supports | Has a path | Has a path |
| divided (includes no position) | Needs a trade | Has a path |
| offset | Needs a trade | Needs a trade |
| opposed | Long shot | Needs a trade |
| ruled out | No path in 2027 | Long shot |

- A Senate gate with two roles takes the worse of the two.
- The President step takes the better of the President's rating and the override.
- **Overall** is the worst step on the vehicle's path, after the eligibility caps.
- **Reasons** list every step below Has a path, in fixed institution order (House, Senate, President). Each reason states the need first, then the position: "The Senate needs 60 votes. Democrats hold 56, so at least 4 Republican votes are needed. Senate Republican leaders have said they oppose: [items] ([source], [date]). Their asks in this game: [items]."

**4.5 Debrief computations** (exact, and fast enough to run in the browser):
- **Most ambitious plan with a path** (shown as "Most ambitious plan rated Needs a trade or better" since Dec 26, so its name matches the rating it gets; §11): `paretoPlans(index, include)` keeps only options that rate at least Needs a trade on their own. The engine takes the frontier point with the most long-term savings. Standing is a worst-of rule, and offsets only ever help, so any mix of such options also rates at least Needs a trade. The result is exact for plans without trades.
  - Captioned: "Each option in it rates Needs a trade or better on its own, under these rules. Not a recommendation." ("What every needed signer is at least open to, …" until Dec 26.)
  - Calibration check, not a test: hill-insider judges about **$100–150B a year by FY2030 at best**, with a central case of about $25–75B net of the sweeteners needed (hill-insider §4). Its comparison holds after fact-checking: the last two divided-government deals were about 0.3% of GDP (ATRA, per CBO and JCT) and 0.4–0.5% (FRA, per CBO), as cited in hill-insider §4. If the coded table yields a far larger overlap, review the coding before shipping.
- **What it would take:** for each party, relax that party's `opposes` cells (not `rules-out`) to `open` and rerun. The result shows the added savings, the areas conceded, and that party's asks with their costs. Rows always come in pairs in fixed order, then "both". The verb is "accepted", never "stopped blocking".
- **When the rest could pass:** for each area that stays blocked by a `rules-out`, the first forcing-event window that content maps to it, with its dated claim. Examples: Social Security as the trust fund nears depletion (late 2032 per the Trustees, FY2032 per CBO); revenue at the Dec 31, 2028 expirations.

**4.6 Neutrality and symmetry**
- **One method:** role-based rules, one evidence ladder, one stance scale, one set of templates. Dollars are shown but never weight a rating.
- **Symmetry unit test:** swap the party labels and roles on a mirrored fixture; every rating and reason must mirror exactly. Any asymmetry in the output must trace to coded facts.
- **Coverage audit:** `check:politics` prints stance × evidence counts per role, and the method note publishes them. A test fails if the two parties' "no public position" shares differ by more than the content tolerance without a documented reason. Source asymmetry (the President publishes a budget, the minority usually doesn't) is stated, never padded with weaker evidence.
- **Copy rules:** describe needs, not blockers. Use each side's own framing for its reasons. Quote, don't characterize. Never set past positions beside present ones. A lint fails on the hill-insider §3 list ("entitlements", "loopholes", "tax relief", "giveaway", "slash", "hostage", "blocks", "refuses", the bills' partisan nicknames) and on tone verbs ("attacked", "slammed"). It covers every string in `data/content/`, the copy written in `src/ui/`, `src/main.ts` and `index.html`, and the rationales and notes in `positions.json` (quotes are exempt by design). Source links read "Publisher, date" for every source, never the headline (§11).
- **Display:** shapes carry every stance, so nothing needs color to be read. Party colors (Democrats blue, Republicans red, independents a neutral gray) tint only the seat chart, its legend and the balance bar (user request, Dec 25); option rows, the ledger rows and the gates stay ink, and a suggestion chip's cost is ink with a minus sign, never the budget view's cost red (Dec 26). Fixed actor order (President; House D, House R; Senate D, Senate R; majority first is a fact, not a preference), and every failing step listed, not only the first.

## 5. Sourcing and upkeep

- **Coding.** An LLM drafts a cell only from documents it has fetched, quoting and linking them, and never from memory. A script checks that the quote appears in the archived page. Two reviewers accept it: the user, plus fact-checker answering the mirror question ("would we code the other side's equivalent statement the same way?"). `scout-2026-12.md` is the planned seed.
- **Expected changes:**
  - Jan 3: seats, roles and the House rules package.
  - About Feb 2027: the President's FY2028 budget, the first `formal` source for most of his column (pending), and CBO's new baseline.
  - March 19: SAPs.
  - The debt-limit run-up.
- **Staleness.** Every cell shows its date. `check:politics` flags cells older than the content threshold: proposed 30 days while a mapped deadline is within 60 days, 90 days otherwise (vote-modeler §8.2 proposes 30). A stale cell's rating is **never changed silently**. The Why row says "Last confirmed [date]", and the scoreboard shows the range of statement dates that bear on the plan, oldest to newest, so the oldest date stays visible (lead decision, Dec 24). Release builds run the check. Example: the President called for ending the carried-interest treatment in Feb and May 2025, and no 2026 statement has been found, so that cell starts stale and is a priority for the scout.
- **Weekly scout.** It opens two kinds of PR to `data/`. Neither merges automatically; the user merges per CLAUDE.md.
  1. **Mechanical:** seats, vacancies, roles, calendar dates, X-date updates, new SAP and CBO links. Mergeable once tests pass.
  2. **Judgment:** new or changed stances. Each comes with the quote, the archive link, the hash, the quote check, the mirror note, and a **rating diff** on reference plans ("the overlap plan's Senate step moved from Needs a trade to Long shot because …").
  - A third output is the staleness report.
  - cbo.gov and some news sites block bots: use the Wayback route and don't spoof. Paywalled sources are off-limits.
  - Review load, per vote-modeler: about 1–2 hours a week during negotiations, about an hour a month otherwise.

## 6. Where the three docs disagree

| Topic | The positions | Recommendation |
|---|---|---|
| Member-level votes | VM: Senate member estimates in its top 3, gated by replays. GD: "Ambitious". HI: the single biggest credibility risk. | **Defer** (lead's convergence). No named member appears in the MVP. Revisit only behind VM's replay gate. |
| Rating words | GD: five likelihood bands mapped to probability ranges. VM: five lean words, each used only if ≥ 85% calibrated. HI: four path steps. | **HI's four steps.** They describe paths, not probabilities, so they claim no calibration we lack, and "No path *in 2027*" builds in "not never". |
| Counts | GD: rounded vote ranges ("205–230"). VM: ranges. HI: never a tally. | **No counts.** Show thresholds and needs ("at least 4 Republican votes"), which are facts. |
| Roster | GD: 5 chamber × party blocs. HI: leaders plus named blocs. VM: President + 4 leaders, wings by rule. | **5 role-based actors**, evidenced by their leaders' statements. Blocs only as sourced cell notes (§4.1). |
| Stance scale | GD: −2…+2. VM: priority…red line with weights. HI: hard no / soft no / tradeable / wants. | **Six values** (§4.1). `rules-out` needs formal evidence, which resolves HI's "hard no (inferred)" for the President's tax stance to "opposes (our read)" until a formal source exists (Q4). |
| Aggregation | GD: dollar-weighted lean. VM: stance × salience, red lines lexicographic, not dollar-weighted. HI: a published rule table. | **Lexicographic rule table plus the one-area-per-ask trade rule.** No weights until calibrated. |
| Coding grain | GD: ~300 cells per option. VM: ~600 (10 actors). HI: per policy area. | **Per area, with option overrides**: ~75 core cells, which is a research load we can source and refresh. |
| Vehicle timing | GD: chooser in v2, tags maybe in MVP. VM and HI: top priority. | **MVP**, with "Best available" as the default so the sandbox player isn't forced to choose. |
| Best-plan search | GD: precompute at build time. VM: greedy or exhaustive search. | **The existing exact `paretoPlans()` in the browser.** No build step. A fuller search with trades waits for v2. |
| Payroll tax in reconciliation (s1–s3) | HI: likely barred, confirm with CRS. VM: contested, treat as 60. | `contested`, treated as 60, **pending a CRS source**. |
| Deadlines | VM: a "no-deal cost" term per vehicle. HI: a forcing-event calendar. | **The calendar only** (debrief windows). The deadline modifier is deferred until it can be calibrated. |

GD = game-designer, VM = vote-modeler, HI = hill-insider.

## 7. Risks

| Risk | How the design handles it |
|---|---|
| **The verdict reads as a partisan grade.** Tax-heavy plans fail at the President, cut-heavy plans at the Democrats. | Role-based rules; the symmetry test; needs-language; every failing step listed; concessions always paired; sandbox default. A both-sides reader test before launch (GD's biggest risk). |
| **Cynicism / dead end.** Nearly everything rates Long shot. | Every verdict ends with the non-zero overlap plan, the paired "what it would take", and a "when". The wording is "No path *in 2027*". |
| **Wrong or tilted coding** (VM's biggest risk) | `none` as the default; quotes and dates on every cell; the evidence ladder (inferred is never a red line); two reviewers plus the mirror question; the published coverage audit; unverified items don't ship. |
| **Staleness during negotiations** | `asOf` everywhere; `check:politics`; the weekly scout's staleness report; the refresh calendar (§5); ratings never change without a reviewed PR. |
| **Stale figures carried over from the brainstorms** | Several of their sums were computed on the deleted `src/data/budget-2026.json`. fact-checker recomputed them from `data/facts` on Dec 24 and corrected the docs in place (e.g. GD's o1+d1 and o1+x5, HI's x4+x5 and its feasible frontier). From now on the engine computes every figure, and copy never hard-codes one. |
| **Procedural or framing errors** | Eligibility comes from statute and CRS citations, with `contested` as an honest middle value. Vehicle copy keeps "shutdowns are averted by appropriations or a CR" and "reconciliation gets around the filibuster, not the veto". |
| **Scope creep** | The MVP has no utilities, counts or member data. The deferred list names each idea's later phase. |

## 8. Open questions for the user

1. **Opt-in view or always on?** *Recommend* opt-in ("Your budget | Could it pass?"), with the sandbox as the default and share links carrying the view.
2. **Rating vocabulary.** *Recommend* the four path steps (Has a path · Needs a trade · Long shot · No path in 2027) over likelihood words, until a backtest supports likelihoods.
3. **Name the leaders in the UI, or only institutions?** *Recommend* institution rows ("Senate Republicans"), with leaders named only inside the cited evidence. This lowers staleness risk and keeps the focus off personalities.
4. **The President's tax stance before a formal document.** "Opposes (our read)" rates income-tax options a Long shot, and "Rules out" makes them No path. *Recommend* "opposes (our read)" for broad increases until the FY2028 budget or an SAP states his position, because the evidence rule must not bend for either side. Code the high-end rate items from his confirmed May 9, 2025 post on a higher top rate ("Republicans should probably not do it, but I'm OK if they do!!!"), marked stale until he repeats it.
5. **The trade rule.** *Recommend* the one-area-per-ask offset. Without offsets the layer is simpler, but almost every plan reads No path or Long shot, and the asks (x1–x6) lose their purpose.
6. **Ship gate.** *Recommend* shipping with a "beta" label once the symmetry test, the coverage audit and a both-sides reader test pass. Drop the label after a small backtest (2012 ATRA and 2023 FRA as passes, the 2011 grand bargain as a failure; tallies confirmed by fact-checker).
7. **Timing.** *Recommend* building the engine and UI now on fixtures and seeding the table from the scout report. Launch once the FY2028 President's budget gives his column formal sources (expected about Feb 2027, pending), and aim to launch before March 19.
8. **New asks** (child tax credit, munitions or Iran costs, nondefense parity; HI P5). *Recommend* adding them only where a CBO or JCT score exists. Otherwise, name them in the "what it would take" text.

## 9. Phased build plan

| Phase | Work | Size |
|---|---|---|
| 0. Procedure facts | Schemas and validators for `positions.json` and `procedure.json`. Seats and roles after Jan 3. The eligibility tagging pass from VM §3.2 and HI P2, reviewed by fact-checker. Calendar claims. | S (days) |
| 1. Engine | `compilePolitics`, `assessPlan`, `overlapPlan`, `whatItWouldTake`, `windowsFor`. Synthetic and mirrored fixtures; the symmetry test; the boundary tests. | S–M (about 1 week) |
| 2. Where they stand | Seed from `scout-2026-12.md`: about 15 areas × 5 roles, with overrides. Two-reviewer pass; coverage audit; `check:politics`. Runs in parallel with phase 1. | M (research-heavy, 1–2 weeks) |
| 3. UI | Toggle, stance lines, gate strip, vehicle line, debrief, the table, "How we rate"; phone layout and bottom sheets; smoke-test additions. | M (1–2 weeks) |
| 4. Hardening | Vocabulary lint, the scout PR workflow (quote check, rating diffs), both-sides reader test, backtest-lite. Fold in the fact-checker's corrections. | S–M |
| v2 (later) | Bloc wings, the 60th-vote hints, real-plan presets, yardsticks of past deals, durability tags, a commission card, search with trades. Member-level only behind replays. | M–L |

## 10. Trade help (Dec 24, user request)

The user asked for more help with trades: a balance indicator and a member-by-member breakdown. The MVP adds the parts that follow from the §4.2 rule as it stands, with no new rule and no weights.
- **Ledger** (`tradeLedger`): for each role, its opposed areas, the wanted items in the plan, the shortfall (opposed areas minus wanted items, floored at 0), and any fired rules-out (never offsettable). Rows are marked `needed` when the vehicle's gates count that role. A role the gates don't count (only a minority can be one) gets one muted line after the needed rows, "House Republicans: not needed to pass the House on a bipartisan bill.", rather than vanishing (Dec 25, ux P3 #11). The veto override, which would need it, is covered in the President gate's reasons.
- **Suggestions:** up to three options per role with a shortfall. Each is one the role wants, that the vehicle can carry, and that can be added without dropping a selected option (or firing one of the role's own rules-out cells).
  - Each chip shows its budget effect in short form: the option's own savings in both target years, as on its row ("2030: −$339B · 2036: −$224B"), in ink with its sign (§4.6).
  - Each chip says what adding it would cost every other needed role, in terms of needs: a higher shortfall ("Then Senate Democrats: 1 more ask needed"), a rules-out it would fire, or a slide in standing with no new need (e.g. supports → divided). One rule for every role.
  - A chip that would reopen a gap the plan has closed, in either year, is not hidden: it is listed after the others, under "Would reopen your gap:", with the reopened year in bold.
  - Order: chips that reopen no gap, then chips that cost no other needed role, then the largest FY2036 savings, then page order. (Dec 25, ux P1-1: a chip used to reopen a closed gap and lower another rating with no warning.)
- **No chip, and why** (Dec 25, ux P2-1): when a needed role is short of asks but no chip qualifies, one muted line says what holds each of its asks back, from the same templates for every role:
  - the bill can't carry it: the line names another bill that can, the one that carries the most of the plan, then the most of those asks (table order breaks ties), so the advice never drops the plan's own items;
  - adding it would replace part of the plan: the line names what it would replace;
  - adding it would fire one of the role's own rules-out cells;
  - none left: every option the role wants is already in the plan, or no option in the game is listed as wanted by it.
- **Ledger wording agrees with the gates** (Dec 25, ux P2-2, P3 #10): each row carries its role's step rating (`rules.gate[share][standing]`, share `part` for a minority, before any veto override), and a test checks it equals the gate step. When a row needs no more asks but its step still rates below Has a path, the settled line leads with the glyph key's words for its state ("Trade in place: no more asks needed", or "Divided or no position found on 2 of your choices: no more asks needed"; Dec 26), and the step's rating names the same state (§11). The offset standing is labeled "Trade in place" and has its own glyph, the opposed ring with a dot for the ask that offsets it, in the ledger, its key and the seat chart, so it never reads as "divided" (◐).
- **Asks already covered** (Dec 25, ux P3 #15): in a gate's "Wanted by … in this game" reason ("Asks of …" until Dec 26, ux-retest P2-B), an ask that a selected option already includes (e.g. "Cut foreign aid and diplomacy by a quarter" while "Adopt the president's cuts" is in the plan) is marked "(covered by your plan)". Adding it would replace the bigger option, so the ledger never offers it as a chip.
- **What the bill carries** (Dec 26, lead decision): the ledger, the balance and the seat chart rate only the choices the bill can carry, as the gates do, so when the bill can't carry the whole plan (a verdict of No path, the later steps "not reached") one caption says so above them, wherever they appear: "These rate only the choices in your plan that the funding bill can carry: 2 of 4." One template for every bill; the ratings themselves are unchanged.
- **Balance bar** (`partyBalance`): per party, over its needed roles, with the President counted with his party as in the coverage audit. It holds counts only: opposed areas, wanted items, the shortfall, and roles with a rules-out. When a party's asks are needed in more than one place, its label says where ("Democrats: 5 more asks needed (House 2, Senate 3)"), since one ask can count in both chambers (Dec 26).
- **Tags** (`wantedBy`): the roles that want an option ("Wanted by: House D"). `wantedBy` also returns the roles open to it, but the tags and the "wanted by" filter show only `wants`, the stance the trade rule counts.
- **Seat charts** (`chamberSeats`): seats by party per chamber from `procedure.json` (vacancies counted), the vehicle's threshold computed as for the gates, and each caucus's standing on the plan. Independents count with the caucus they sit with. **The chart shades seats by party standing. It is not a vote prediction:** every seat of a caucus gets the same shade. Member-level modeling stays deferred (§2, v2).
- A party-mirror symmetry test covers the ledger, the balance and the seat shading.
- **Party colors** (Dec 25, user request): the seat dots, their legend glyphs and the balance boxes and labels take the party's color (`--party-d`, `--party-r`, `--party-i` in `src/styles/tokens.css`); the shape still shows the stance. Both parties' colors pass AA as text in both themes, and the threshold line is ink so it stays visible among blue seats. This reverses game-designer.md's "no party colors" for these two charts only.

## 11. UX pass (Dec 26)

A new-player test led to these display decisions (the lead's calls while the user was away). None changes a rule, a rating or a number. §10 has the trade-help details.
- **Every "Needs a trade" names its state** (ux P1-A; the rule is unchanged): "Needs a trade (trade in place)", "(divided or no position found)", "(more asks needed)" or "(bill rules unsettled)". The engine reports the state (`tradeBases`), and content words it, one template for every actor: in the strip and debrief steps, the compact bar, the verdict ("Your plan on a bipartisan bill: Needs a trade (…)"), the bill picker, the compare table, "On its own" and "How we rate". The standings use the glyph key's words (Wants / Open to, Trade in place, Opposes, Has ruled it out), so the ledger, its key, the seat legend and "How we rate" match the key.
- **The bill as the first step.** When the chosen bill can't carry the whole plan, "Bill: [rating]" comes first in the gate strip and the debrief. An ineligible option makes it No path on this bill, and the later steps read "not reached". A contested one caps it at Needs a trade, and the later steps stay rated. It never shows when the bill carries everything. Under the cap line the strip offers **Remove these N** (with Undo in the page's toast) and, when another bill can carry the whole plan, **Switch to [the best-rated such bill]**, which changes only the bill. Each row the bill can't carry gets a "Can't ride [bill]" tag in its stance block (under Best available, only the plan's own rows), and a selected one adds "It stays in your plan but doesn't count on this bill." The phone bar uses short labels ("Senate: Needs trade", "—" for a step not reached). The picker is labeled "Bill", and "Can carry: …" is its own line.
- **Debrief order**, as a non-specialist reads it:
  1. the verdict and its steps, plus the cap line when the bill alone sets the rating;
  2. the balance of asks and the seat charts;
  3. what each side needs (the ledger);
  4. the "Most ambitious plan rated Needs a trade or better" (renamed from "… with a path", the rating it actually gets), its options as a bulleted list. When no option the bill can carry qualifies (the funding bill, today), it says so ("No option the funding bill can carry qualifies on its own, so there is no plan to show.") and offers no Load or Compare;
  5. what it would take: "Then the most ambitious plan rated Needs a trade or better could save $X more in 2030 and $Y more in 2036.", with each ask marked "(in your plan)" or "(covered by your plan)";
  6. Why, one collapsed step each, with its sources inside;
  7. when the rest could pass.
- **The "wanted by" filter** lists each side with its count ("House Republicans (0)") and hides the groups and sections it leaves empty. One empty state serves every side: "No option in this game is listed as wanted by [actor] yet.", with **Show all options**.
- **"Wanted by [actor] in this game:"** heads the asks lists in the gate reasons and "What it would take" ("Asks of …" read as demands made of that side), the same words as the tags and the filter.
- **"Trade in place"** is the offset standing's label. Its glyph is the opposed ring with a dot for the ask that offsets it, in the ledger, its key and the seat chart, so it never reads as Divided (◐).
- **Phones show the inline ledger as one line:** the balance of asks and "What each side needs ▸", which opens the debrief at its ledger. Wider screens keep the whole ledger. The bill picker comes before the ledger everywhere, since the ledger depends on the bill.
- **"Ask" explained once,** under the ledger's heading in the main view: "An ask is an option a side wants. Each ask in your plan can offset that side's opposition in one policy area."
- **Budget-aware chips:** each chip shows its option's savings in both target years and what it would cost the other needed sides. Chips that would reopen a closed gap come last, under "Would reopen your gap:".
- **The scope caption** heads the ledger in the main view, and the balance and seat charts in the debrief, when the bill can't carry the whole plan: "These rate only the choices in your plan that the funding bill can carry: 2 of 4."
- **Stance lines:**
  - the glyph key ends the bill box;
  - a row with no known position for any side shows one muted line, "No public position found for any side";
  - the table shows unknown cells as "?" alone, so all five columns fit;
  - every glyph has a tooltip with the words a screen reader hears, and each row's list is named after its option ("Where they stand: [option]");
  - a Why row uses a short evidence label ("Formal document"; "How we rate" keeps the definitions) and gives the date once;
  - the table explains its italic dates (positions past the staleness threshold, §5).
- **Source links read "Publisher, date"** ("House Budget Committee Democrats, Apr 3, 2026"), the same way for every source. A headline is the publisher's voice, and some are partisan, so it is never the link text. The title is used only when a source has no publisher.
- **`positions[].researchNotes`:** maintainer notes (how a record was coded, what would change it) moved out of `notes` word for word. They are validated and never rendered (`src/data/stance-display.test.ts`).
- **"How we rate"** shows each standing's glyph, each cell as the strip shows it and a line on the four "Needs a trade" states. Its text keeps a 44em measure in the wide drawer.
- **Panels:** at most one is open at a time. Back closes it, and on phones a drag down on its head closes the sheet.

**Open questions for the user (not decided):**
1. **The rating for a fully offset plan.** A plan on which every needed side has a trade in place still rates Needs a trade, now shown as "Needs a trade (trade in place)", because §4.4 maps offset to Needs a trade (approved Dec 24). Whether it should read Has a path is open. The UX pass changed only the words around it.
2. **The Republican wants gap.** No shipped record has House or Senate Republicans wanting any option, so their filter, tags and asks are empty. Their ledger rows say "No option in this game is listed as wanted by Senate Republicans, so there's no trade to suggest." Areas worth researching by the same evidence ladder, without padding: `tax-extension` (x4) and `nondefense-discretionary` (o1–o3, o7), which have no House or Senate Republican record, and `defense-increase` (x5), which has none for House Republicans (Senate Republicans are divided). If nothing qualifies, the method note could say why the list is empty.
