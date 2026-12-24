# Politics in "Fix the Budget": player-experience proposals

Author: game-designer (brainstorm, one of three). Date: Dec 24, 2026. Status: ideas for evaluation, not decisions.
Inputs: `docs/03-game-design.md`, `docs/05-architecture.md`, `docs/02-fiscal-context-late-2026.md`, `src/data/budget-2026.json`, QA screenshots.

## The problem, in one paragraph

Today the game asks "what would you do?" The user also wants it to answer "what could pass, and why not more?" In 2027 the honest answer is stark. A law needs three signatures: a House majority, 60 senators (51 on reconciliation) and the President. Each of the three has red lines that cover most of the large options. A naive politics layer will therefore tell almost every player "Very unlikely". That is cynical. Because the same names keep showing up in the failure messages, it is also easy to read as partisan. Every proposal below is built around this problem with three habits:

1. Always pair "why not" with "what would it take".
2. Speak in verbal bands and ranges, never in false percentages.
3. Apply one rule set to every bloc.

Expect the first pass of any model to show that **the overlap of all three signers is small**. The design has to present that as the finding, not as a dead end.

---

## Ground rules shared by every proposal

### 1. Two views of one plan (the sandbox stays intact)

- A two-way switch in the sticky scoreboard: **Your budget | Make it law**. Both views use the same checkboxes, and switching never changes the selection.
- **Your budget** (default) is today's game, untouched, with one exception: a quiet text link under the split, "Could this become law? ▸", which flips the view. The completion panel gets the same single line.
- **Make it law** adds the stance line on each row (P1) and the law check in the scoreboard (P2). Deeper layers are opt-in.
- The view is stored in the share link (`#s=…&v=law`). Old links open in Your budget.
- Your budget never shows a pass/fail state. No player who only cares about values ever sees a red X.

### 2. Progressive disclosure in three depths

| Depth | What appears | How you get there |
|---|---|---|
| Glance | three signature "doors" in the scoreboard and one glyph line per option | switch to Make it law |
| Why | reasons, evidence, the "what's in the way" list | one tap on a door or on "Why ▸" |
| Deep | vote waffles, the ambition-vs-odds chart, scenarios, the Deal Room | explicit "More ▸" links, never auto-opened |

### 3. One vocabulary for uncertainty

- **Five verbal bands:** Very likely / Likely / Toss-up / Unlikely / Very unlikely. Internally each maps to a probability range. The UI never shows a single percentage such as "62%".
- **Votes as rounded ranges:** "about 205–230 yes" (House rounded to 5, Senate to whole votes). Never a single point.
- **Evidence type on every stance:** recorded vote > public statement or pledge > party platform > our inference. Inferred stances are drawn differently (a "?" or a dotted outline) and labeled "our read".
- **Dated:** every verdict carries "Positions as of Jan. 2027". A share link recomputes with the current model. If the model changed since the link was made, a one-line note says so.
- **One method note,** "How we rate positions", linked from every verdict and written in the game's plain voice.

### 4. Neutrality rules

- **One rule set:** the same thresholds, weights and copy templates for every bloc.
- **Fixed, symmetric roster and order:** The President; House Democrats, House Republicans; Senate Democrats, Senate Republicans. Institution order, majority first. That ordering is a fact, not a preference. In v2 each party splits into three wings. Use the same number of wings per party, named after their public caucuses.
- **No party colors.** Red and blue would collide with the waffle's navy (= spending) and would read as team colors. Use ink shapes: **● supports, ◐ divided, ○ opposes, ? no clear position.** Shapes also survive forced-colors mode and grayscale printing, which the QA suite already checks.
- **Everybody wants something.** Each bloc has both "wants" and "won't accept", so nobody appears only as a blocker. The six existing cost options (x1–x6) become the wants that make deals possible: x1–x3 and x6 are Democratic asks, and x4–x5 are the President's and Republicans' asks. Content should check that each side has asks of comparable weight.
- **Failure means a missing overlap, never a villain.** Copy says "needs" and "accepts", never "blocks" or "refuses". Each failure message lists every bloc whose condition is unmet.
- **No words in real people's mouths.** Quotes appear only verbatim with a source. Model output is written in the third person as "our read".
- **Members are named only next to a public record** (a recorded vote, a signed pledge, a caucus membership, an on-record statement). Model guesses about named individuals are never shown.
- **Mirror test in review:** swap the party names in each copy template. If the result would read as unfair to either side, rewrite the template.

### 5. Mobile and iPad

- **Phone (< 720px):** the compact bar gets a third row only in Make it law: `Law?  House ◐  Senate ○  Pres ○  ▸`. Detail panels open as bottom sheets.
- **iPad and desktop:** the law check is one line under the waffles. It is not a column, because the sticky header must stay short (about 145px today, about 170px with the extra line). Panels open as a right-side drawer over the list.
- **Stance line:** fits one 343px row using abbreviations.
- **Charts:** keep the waffle idiom (boxes) so they reflow the way the existing grids do.

### 6. Fit with the architecture

- **Facts:** positions are sourced, dated facts (e.g. `data/facts/politics/`).
- **Content:** labels and reason copy.
- **Engine:** the verdict is a pure engine function of the selection.
- **Build time:** heavy search (the best passable plan, the frontier, counterfactuals) is precomputed and shipped as data.
- **UI:** reads only the view model, as today.

---

## What the political model must supply (shared data contract)

Each proposal lists the items it needs by code, so they can be matched against vote-modeler's and hill-insider's ideas.

| Code | Data | Notes |
|---|---|---|
| D1 | **Roster:** blocs (5, later about 9 wings), seat counts, thresholds (218; 60 or 51; signature; override 290/67) | after Jan 3, 2027 |
| D2 | **Option stances:** option × bloc → ordinal (−2…+2), red-line flag, evidence type, source, date, one-line reason | about 61 options × 5 blocs ≈ 300 cells |
| D3 | **Package verdict:** per bloc, a yes-likelihood band; per door, a band plus a vote range; top reasons (which options drive each "no") | must be fast enough to run in the browser on every tick |
| D4 | **Member level:** roster, ideal point (e.g. Voteview scores; freshmen imputed with wide uncertainty), home-state or district presidential margin, pledges and caucuses, per-member yes-probability for a package, simulation intervals | for P4 and the member-level P5 |
| D5 | **Vehicle rules:** per option, eligibility for each vehicle with a reason and a source; thresholds, deadlines, "needs multi-year caps to count in 2030/2036" | procedural facts, mostly hill-insider |
| D6 | **Search:** the largest-savings package at or above each band, per vehicle and per scenario; counterfactuals that relax one bloc's red lines at a time | precomputed at build time |
| D7 | **Marginal effects:** for the current package, the change in each door's band and vote range for each single move (remove, swap within a group, add an ask), with its $ cost | in browser; at most about 70 candidate moves |
| D8 | **Asks and utilities:** what each bloc wants, the relative weights, how much an ask offsets a disliked item | MVP needs asks only; the Deal Room needs weights |
| D9 | **Scenario modifiers:** shifts in thresholds or bloc flexibility for each what-if, with historical analogs and a confidence level | speculative, labeled as such |
| D10 | **Real-plan mappings:** plan → option ids, fidelity (% of the plan covered), missing items, sources | content-heavy |
| D11 | **Calibration and yardsticks:** a backtest of the model on past deals, plus CBO scores of past deals for comparison | supports the "How we rate" note |

**Effort scale:** S ≈ under a week of build once the data exists. M ≈ 1–3 weeks. L ≈ more than a month, or a new interaction model. Research effort is called out where it dominates.

## The proposals at a glance

| # | Name | Effort | Phase |
|---|---|---|---|
| P1 | Where they stand: a stance line on every option | S (research: M) | MVP |
| P2 | Three signatures: the law check plus who's at the table | S–M | MVP |
| P3 | Pick the vehicle | S (tags) / M (chooser) | v2 |
| P4 | Vote waffles | M (blocs) / L (members) | Ambitious |
| P5 | The 60th vote: what would flip it | M | v2 |
| P6 | The debrief: why, the best passable plan, what it would take | S (lite) / M (full) | lite in MVP, full in v2 |
| P7 | Start from a real plan | M | v2 |
| P8 | The Deal Room: negotiate before the deadline | L | Ambitious |
| P9 | When could it pass? Windows and what-ifs | M | Ambitious |
| P10 | Ambition vs. odds | S once D6 exists | v2 |

---

## P1. Where they stand: a stance line on every option

**What the player sees and does.** In Make it law, every option row gains one small-caps line under the source, in the same gray as "CHOOSE ONE OR NONE". "Why ▸" expands a five-row table in place. Nothing else on the row changes, and the numbers stay in their columns.

```
┌────────────────────────────────────────────────────────────────────────────────────────────┐
│ [ ]  Raise only the top two rates by 2 points                        $34 billion  $43 billion│
│      The two highest income tax rates would rise by 2 points. Supporters say …;              │
│      opponents say …                                                                         │
│      Source: Congressional Budget Office (Dec. 2026)                                         │
│      WHERE THEY STAND   President ○   House  Dem ●  Rep ○   Senate  Dem ●  Rep ○    Why ▸     │
└────────────────────────────────────────────────────────────────────────────────────────────┘

   Expanded ("Why ▾"):
      President            ○ Opposes    [one-line reason]                 Statement, 2026 ▸
      House Democrats      ● Supports   [one-line reason]                 Recorded vote ▸
      House Republicans    ○ Opposes    [one-line reason]                 Pledge ▸
      Senate Democrats     ● Supports   [one-line reason]                 Platform ▸
      Senate Republicans   ◐ Divided    [one-line reason]                 Our read ?
      Positions on this option alone, as of Jan. 2027. How we rate positions ▸
```

```
Phone (375px):
│ [ ] Raise only the top two rates…   │
│     …description…                   │
│     2030: $34 billion  2036: $43 b… │
│     Pres ○ · House D● R○ · Sen D● R○ ▸│
```

**Learning goal.** Every option has opponents and most have a supporter. The player sees the red lines *while* choosing, so each checkbox becomes a political choice in real time. Scrolling the list also shows the pattern at a glance: tax rows lose the right side, and benefit rows lose the left.

**Model data.** D1, D2.

**Neutrality risks.**
- Stances cluster by section. Tax rows will look like a Republican "no" list and Medicaid and Social Security rows like a Democratic "no" list. That is accurate, but each section can feel like a list of one party's refusals. Mitigations:
  - Always show both parties on every row.
  - Use ◐ honestly for real intra-party splits (farm subsidies, carried interest, Medicare Advantage).
  - Add one symmetric "where the fight is" sentence to each section intro.
- The President's positions shift. Use dated evidence and "?" where his position is unclear, and re-rate on a schedule.
- "Supports" can read as an endorsement of the option. The legend says these are positions on the option alone, not votes on a package.

**Effort.** S to build. M for research (about 300 sourced cells), which is the real cost.

---

## P2. Three signatures: the law check in the scoreboard, plus who's at the table

**What the player sees and does.** Make it law adds one line under the waffles: three "doors", each with a glyph and a verbal band. Each door updates live as the player ticks options.

```
Desktop / iPad (sticky header):
 Projected 2030 shortfall: $790 billion   Projected 2036 shortfall: $1,370 billion     62% Savings from tax increases
 $412 billion saved                       $540 billion saved                           38% Savings from spending cuts
 [waffle]                                 [waffle]                                     Share of your 2036 savings
 ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 COULD IT BECOME LAW?   House ◐ Toss-up   ·   Senate ○ Unlikely (needs 60)   ·   President ○ Unlikely to sign    What's in the way ▸
```

```
Phone compact bar:
│ 2030 ▓▓▓▓▓░░░░  $378B left     Tax 62% │
│ 2036 ▓▓▓▓░░░░░  $830B left  Spending 38%│
│ Law?  House ◐  Senate ○  Pres ○       ▸ │
```

Tapping a door opens **who's at the table** for that signer. It is a drawer on iPad and desktop and a bottom sheet on phone. It works as a play surface, not just a reading panel: each Add or Remove button toggles the real checkbox.

```
┌ THE PRESIDENT ──────────────────────────────────────── × ┐
│ Our read: Unlikely to sign this plan.  Confidence: medium │
│                                                           │
│ IN YOUR PLAN, OPPOSES                                     │
│   Raise all income tax rates by 2 points  $360B  [Remove] │
│   Cut the Pentagon's budget about 15%     $293B  [Remove] │
│ WANTS, NOT IN YOUR PLAN                                   │
│   Fund defense at the president's requested level        │
│                                   costs $224B   [Add]     │
│   Make the 2025 law's temporary provisions permanent      │
│                                   costs $300B   [Add]     │
│ IN YOUR PLAN, SUPPORTS                                    │
│   Adopt the president's cuts to domestic agencies         │
│ Evidence ▸   How we rate positions ▸                      │
└───────────────────────────────────────────────────────────┘
```

- **Veto line:** when both chambers read Likely or better and the President reads No, a "Veto-proof?" line appears (290 and 67 votes).
- **Empty plan:** the doors read "—" ("Pick options to see").
- **"What's in the way ▸"** lists, door by door, the red-line items in the plan. The same template is used for every door: "Senate: needs about 6 Republican votes. Most Senate Republicans oppose: …" or "Senate: needs Democratic votes. Most Senate Democrats oppose: …".

**MVP model (transparent rules, so they can be explained in the method note):**
- A bloc's lean is its stances on the chosen options, weighted by dollars.
- A red-line item caps a bloc at Unlikely unless its asks are also in the package.
- A chamber's band comes from the bloc leans, the bloc sizes and the threshold.

vote-modeler can replace these internals without touching the UI.

**Learning goal.**
- A law needs three yeses, not one.
- A majority isn't enough in the Senate, and a plan can win both chambers and still die at the veto.
- The cost options are bargaining chips, not just "spending".

**Model data.** D1, D2, D3 (bloc level), D8 (asks only).

**Neutrality risks.**
- In 2027, tax-heavy plans fail the President's door and cut-heavy plans fail the Senate door (Democrats short of 60 without Republican help, Republicans short without Democrats). The symmetric "needs" template and the who's-at-the-table panel, which always shows wants as well as red lines, keep this from reading as blame.
- **Cynicism risk:** high if P2 ships alone, because nearly everything reads ○. Ship it with P6-lite so every verdict ends with a next step.

**Effort.** S–M.

---

## P3. Pick the vehicle

**What the player sees and does.** In Make it law, a short chooser sits between the intro and the first section. Choosing a vehicle dims the options that can't ride on it, with a reason, and changes the door thresholds.

```
HOW WOULD IT BECOME LAW?
( ) Any bill. Just check my plan.                                                       ← default
( ) The March 19 spending bill     Agency budgets only. 60 senators and the President. Due March 19.
( ) A debt-limit deal              Anything can ride. 60 senators and the President. Due late 2027.
( ) Budget reconciliation          Taxes and benefit programs, not Social Security. 51 senators,
                                   but still the President's signature. Needs a budget resolution first.
( ) A bipartisan deficit deal      Anything. 60 senators and the President. No deadline.
```

```
Row when ineligible (dimmed, checkbox disabled):
│ [–]  Raise the corporate tax rate to 28 percent                                $97 billion  $122 billion │
│      Can't ride on a spending bill: it changes tax law.                                                  │
```

Reconciliation's card says it outright: **"gets around the filibuster, not the veto."** The spending-bill card says: "A spending bill funds one year. To count in 2030 and 2036, a cut needs multi-year caps, which past debt-limit laws have carried (2011, 2023)."

**A concrete finding from today's data, before any politics.** The largest spending-bill package is o1 + d1 (exclusions rule out the rest). It saves **$330B in 2030 and $752B in 2036, 42% and 55% of the gaps** (recomputed from `data/facts/options.json`, Dec 24). It also pairs the President's domestic cuts with a 15% Pentagon cut, a combination no bloc supports. So the March 19 fight cannot fix the deficit by itself, and the player discovers this from the arithmetic.

**Learning goal.**
- The "how" limits the "what": shutdown fights cover only the annually appropriated quarter of the budget.
- Debt-limit deals are where caps have historically come from.
- Reconciliation removes one door, not three.
- Social Security sits outside reconciliation.

**Model data.** D5. These are procedural facts, not guesses: eligibility per option and vehicle, with reasons. Open item for hill-insider: Social Security *benefit* changes are barred in reconciliation (Budget Act §310(g) and the Byrd rule). Whether *payroll-tax* changes (s1–s3) are also barred needs a firm answer. Some rows are mixed: o3 (highway grants have mandatory contract authority) and o7 (pay raises are set partly by appropriations and partly by the President's alternative pay plan). Those rows need a judgment and a note.

**Neutrality risks.** Low, because procedure applies equally. Two to watch:
- The copy must not imply that using the debt limit as leverage is good or bad. It describes precedent and avoids words like "hostage".
- Reconciliation is a party-line tool: describe it the same way whichever party holds it.

**Effort.** S for the eligibility tags alone, which could join the MVP as a filter. M for the full chooser with changing thresholds.

---

## P4. Vote waffles

**What the player sees and does.** At the Deep level, under the doors or in the debrief, two grids reuse the existing waffle idiom:
- **House:** 435 boxes. **Senate:** 100 boxes.
- **Order:** by ideology, left to right (column-major), so the coalition's edge is visible.
- **Fill:** filled = likely yes, hatched = uncertain, empty = likely no.
- **Markers:** a rule marks the 218th or 60th box counted from the side where the coalition starts, and a bracket under the grid shows where the party line falls.

```
HOUSE · 218 needed                                              Likely yes: about 205–230
■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■▨▨▨▨▨▨▨□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□
■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■▨▨▨▨▨▨□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□
 … (5 rows on desktop; 15 rows × 29 columns on phone)
more liberal ◄──────────────────────────────────┃218th────────────────────────► more conservative
└──────────── Democrats ──────────────────────┘└──────────── Republicans ────────────────┘
■ likely yes   ▨ uncertain   □ likely no              Tap a box for the member's public record

SENATE · 60 needed (51 on reconciliation)                          Likely yes: about 50–56
■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■■▨▨▨▨▨┃▨▨□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□□
```

Tapping a box shows a member's public record when there is one that bears on the plan ("Signed a no-new-taxes pledge", "Voted yes on [bill], 2025"). Otherwise it shows an unnamed description: "A Republican senator. Ideology rank 52 of 100."

**Learning goal.**
- Votes come from people with different constituencies, and parties are not monoliths.
- The center sets the price.
- A visual rhyme with the budget grids: you need 218 boxes as well as 1,370.

**Model data.** D4: member level, with simulation intervals; ideal points; imputation for freshmen, whose uncertainty is shown as more hatching. A bloc-level version can fill the boxes from wing counts and D3, with no per-member claims.

**Neutrality risks.**
- A one-axis ideology ordering is itself a model. Use a published, widely used measure and say so.
- Naming members invites "the game says Senator X is the problem". Hence the rule: names only next to a public record.
- The grid could be used to target individuals. Keep it descriptive, with no "contact your senator" call to action.

**Effort.** M with bloc-level fills. L with member-level data, the hard part being freshmen after Jan 3 and keeping the roster current.

---

## P5. The 60th vote: what would flip it

**What the player sees and does.** "What's in the way ▸" ends with a card that names the binding constraint (the door furthest from yes, and the bloc or wing holding the deciding votes). It then offers up to three single moves, ranked by effect. Each move shows its effect on votes (as a range) and its cost in dollars. One tap applies it, and Undo is always there.

```
THE 60TH VOTE
Your plan has about 50–54 likely Senate votes. The next votes would come from
Republican senators near the center.

Moves that would help most                               Senate votes     2036 savings
  Swap "Raise all income tax rates by 2 points"
    for "Raise only the top two rates"                    +4 to +8        −$317 billion   [Try]
  Remove "Raise Medicare Part B premiums"                 +1 to +3        −$101 billion   [Try]
  Add "Fund defense at the president's requested level"  +3 to +6        −$224 billion   [Try]
These are estimates. Each move also changes the House and the President ▸
```

The same card also offers two list tools: **"Show only options with support on both sides"** (a filter) and **"Sort: as listed / most support first"**. These serve players who want to build up from the overlap rather than trim down from their ideal plan.

**Learning goal.**
- Laws are made at the margin.
- Every vote has a price in savings: the player learns the exchange rate between ambition and votes.
- Some votes are cheap (small, broadly supported items) and some are expensive (sweeteners that widen the gap).

**Model data.** D7, which must be fast in the browser. D3 for the bands, D4 if the pivot is named at member level (otherwise at wing level), and D8 for the "add an ask" moves.

**Neutrality risks.**
- A hint engine could systematically say "drop the taxes" or "drop the cuts". Rules:
  - When moves have similar effects, show one of each kind where available: remove a tax, remove a cut, add an ask.
  - Rank only by effect per dollar.
  - Never call a move "reasonable" or "moderate".
- Hints appear only on request, so the game never tells the player what to value.

**Effort.** M.

---

## P6. The debrief: why it passed or failed, the best passable plan, and what it would take

**What the player sees and does.** A new section in the existing completion panel (or "Check my plan" at any time), in the same editorial table style:

```
YOUR PLAN IN CONGRESS                                       Positions as of Jan. 2027
Closes both gaps. Could it become law? Very unlikely.

Why
 1. The President: your plan raises $460 billion in 2036 from income tax increases, which he
    opposes. It includes neither of his asks.                                       [details]
 2. The Senate needs about 6 Republican votes. Most Senate Republicans oppose 4 of your items.
 3. The House: most House Democrats oppose your Social Security benefit cuts.

THE MOST AMBITIOUS PLAN THAT COULD PASS TODAY
 Saves $X billion in 2030 and $Y billion in 2036: N% of the long-term gap.   [Load it] [Compare]
 [compact list of its options, grouped by section]
 It's what all three signers' positions have in common, not our recommendation.

WHAT WOULD IT TAKE TO CLOSE THE GAP?
 If the President accepted [his smallest concession that unlocks the most]   → up to $A billion
 If congressional Democrats accepted [their equivalent]                      → up to $B billion
 If both happened                                                             → up to $C billion
                                                                                 (M% of the 2036 gap)

FOR SCALE
 Past deals: the 2011 Budget Control Act and the 2023 Fiscal Responsibility Act
 (CBO: at least $2.1 trillion over 2012–2021, Aug 1, 2011, and about $1.5 trillion
 over 2023–2033, May 30, 2023; both assume appropriations held to the caps).
 The plan above would be [bigger/smaller] than either in 2036.
```

**P6-lite (MVP):** the verdict line and the "Why" list only. It needs no optimizer.

**Learning goal.** This is the user's stated goal: "I understand why the gap can't be closed right now, and what would have to change." The best passable plan gives a number that isn't zero. The paired concessions show the shape of a deal: each side gives something. The yardsticks show that partial progress matters.

**Model data.** D3 (ranked reasons per door), D6 (best plan at Likely, per vehicle; and the counterfactuals: relax each bloc's red lines one at a time, find the single relaxation that adds the most savings, and rerun the search), D11 (yardsticks).

**Neutrality risks.**
- The best passable plan may be lopsided, for example mostly Medicare payment tweaks. The copy says it's the overlap, not a recommendation.
- Concessions always come in a pair, one from each side, in fixed institution order. Use "accepted", never "stopped blocking".
- The reasons list must cover every unmet door, not only the first one.

**Effort.** S for lite. M for full, because the search is precomputed offline and the UI is small.

---

## P7. Start from a real plan

**What the player sees and does.** Near the intro, in both views, because it also helps the values sandbox:

```
START FROM:  [The President's requests]  [A Democratic agenda]  [A bipartisan commission-style plan]  [Blank]
```

Loading a plan fills the checkboxes and shows a fidelity note: "Covers about N% of the plan's 10-year savings. Not in this game: …". In Make it law the doors appear too. "Compare" puts two plans side by side: savings by year, the split, and the three doors.

**A back-of-envelope with this game's numbers** (my mapping; sums recomputed from `data/facts/options.json`, Dec 24):
- **The President's two requests in this list:** o1, his domestic cuts, plus x5, his defense request. They net **−$133B in 2030 and +$235B in 2036**.
- **A plausible Democratic agenda:** restore health coverage and SNAP (x1–x3), paid for by r2, r5, r11, r7, r9 and h15. It nets about **+$145B in 2030 and +$206B in 2036**.

If those numbers hold, **each side's own priorities close about a sixth of the 2036 gap or less (17% and 15%), and each fails the other side's door**. That is a striking, symmetric finding, and it doesn't blame anyone.

**Learning goal.**
- Neither side's agenda is, by itself, a deficit-reduction plan.
- Each fails the other's signature.
- A commission-style plan closes more but has no natural home.

**Model data.** D10 (mappings, fidelity, missing items, sources), plus D3 for the doors.

**Neutrality risks.**
- Plan selection must be symmetric: one per side plus a bipartisan one.
- Mapping errors could flatter or penalize a side, so every mapping needs a source per option and a fact-checker pass.
- Label every plan "approximate".

**Effort.** M, mostly content.

---

## P8. The Deal Room: negotiate before the deadline (ambitious)

**What the player sees and does.** An optional mode, entered from Make it law: "Negotiate a deal before March 19" (or before the debt-limit deadline). The player is a neutral drafter, not a named politician.

- **Rounds:** up to six, one per week. Each round the player edits the package and presses "Send to the leaders".
- **Replies:** each bloc answers with a card, either "Can support" or "Needs changes", with up to two concrete demands. The demands are computed by one algorithm for every bloc: the smallest change that lifts that bloc to yes.
- **Conflicts:** conflicting demands sit side by side. Accepting a demand is one tap.

```
WEEK 4 OF 6 · Funding runs out March 19                  On the table: 2036 savings $640 billion
──────────────────────────────────────────────────────────────────────────────────────────────
The President            Needs changes   Add "Fund defense at the requested level"     [Accept]
                                         Remove "Raise the corporate rate to 28%"      [Accept]
House Democrats          Can support
Senate Republicans       Needs changes   Swap "Raise all income tax rates by 2 points"
(about 7 votes short)                      for "Raise only the top two rates"          [Accept]
                                         Remove "Repeal immediate write-offs"          [Accept]
Senate Democrats         Can support
House Republicans        Not needed for 218 at this point. ▸ why
──────────────────────────────────────────────────────────────────────────────────────────────
PAIN LEDGER (share of the package's dollars each bloc dislikes)
 President ████░░░░  House D ██░░░░░░  House R █████░░░  Senate D ██░░░░░░  Senate R ████░░░░
[Edit the package]   [Send to the leaders]   [Walk away]
```

- **The pain ledger** makes "shared sacrifice" visible. Balanced pain tends to pass, and lopsided pain doesn't.
- **Sweeteners:** accepting an ask such as x1, x4 or x5 widens the gap. The player feels that deals buy votes with money, and that net savings shrink.
- **Deadline:** if no package has all three signatures by the last round, the default happens without melodrama: "Congress passes another stopgap at current levels. The gap stays."
- **End:** the outcome, "Signed: saves $X (N% of the gap). Asks you accepted cost $Y.", then the P6 debrief.

**Learning goal.** How bargaining works: logrolls, shared pain, deadlines that force action, and a status quo that wins by default. The player feels why budget deals are smaller than plans.

**Model data.** D8 with full weights (utilities over every option, red lines, yes thresholds), a demand-generation rule, D3, a deadline calendar, and optionally a seeded random draw with an honest "results vary between runs" note.

**Neutrality risks.**
- No personas, portraits or invented quotes. Every bloc uses the same card template and the same demand algorithm.
- Don't stage shutdown blame. The deadline outcome is neutral.
- Watch whether one side's demands consistently look "unreasonable" (for example, they cost more). Review the asks' balance in content.

**Effort.** L.

---

## P9. When could it pass? Windows and what-ifs (ambitious)

**What the player sees and does.** At the Deep level, under the doors: a row of scenario chips, or a table comparing them all for the player's current plan.

```
WHEN COULD THIS PASS?          Your plan                              Best passable plan
                               House    Senate   President             (2036 savings)
Now (March 2027)               ◐        ○        ○                     $X billion
Debt-limit deadline (late 2027)◐        ◐        ○                     $X billion
A bond-market scare            ●        ◐        ◐                     $X billion
Social Security runs short (2032) ●     ●        ◐                     $X billion
One party holds all three (D)  ●        ○ (filibuster)  ●              $X billion
One party holds all three (R)  ○        ○ (filibuster)  ●              $X billion
Senate drops the filibuster
  for budget bills             ◐        ◐        ○                     $X billion
What-ifs, based on how past deals came together (1983, 1990, 1993, 2011). Not forecasts. ▸
```

**Learning goal.**
- Feasibility depends on the moment, and big deals have come at forcing events.
- Unified government changes who must sign, but not the size of the gap.
- Ending the filibuster removes one door, not the other two.

This is the strongest antidote to cynicism: "not now, but here's when."

**Model data.** D9 (modifiers with historical analogs and a confidence level), D1 variants for the unified-government rosters, and D6 rerun per scenario (precomputed).

**Neutrality risks.**
- Mirrored scenarios are mandatory: a Democratic trifecta and a Republican trifecta, treated the same way.
- Don't imply a crisis is desirable.
- The filibuster scenario must stay descriptive, because it is a live dispute.
- Everything is labeled as a what-if.

**Effort.** M. The data is judgment, so the confidence labels matter more than the UI.

---

## P10. Ambition vs. odds

**What the player sees and does.** One small chart in the debrief and at the Deep level. The x-axis is 2036 savings, from $0 to the gap. The y-axis is the five verbal bands, not a percentage. Dots show the best plan available at each band, the player's plan is a diamond, and tapping a dot loads that plan.

```
                Ambition vs. odds (2036)
Very likely  ●
Likely          ●
Toss-up               ●                   ◆ your plan
Unlikely                    ●
Very unlikely                      ●───────●───────●
             0      300      600      900     1,200  1,370 (gap)
"There's a plan with the same odds that saves $210 billion more." [Load it]
```

**Learning goal.** There is a frontier, and ambition has a price in odds. A plan can be inefficient: same odds, less savings. Or it can sit on the frontier, which is a real achievement.

**Model data.** D6 at every band, per vehicle.

**Neutrality risks.** Low. The frontier's composition may lean one way at each band, so show what is in each dot.

**Effort.** S once D6 exists.

---

## Considered and set aside

- **Polling row on each option** (public support). Useful contrast ("popular isn't passable"), but polls vary with wording, and a row of numbers adds false precision. Maybe later as one sentence in "Why".
- **Hatching "contested" savings in the dollar waffle.** Every option is opposed by someone, so the whole waffle would be hatched. It adds noise without insight.
- **A personal "contact your representative" call to action.** It reads as advocacy and pairs badly with model guesses about members.
- **Leaderboards of passable plans.** These need a server, and the game is serverless by design.
- **A single "chance of passage: 37%" number.** False precision. The bands and ranges do the same job honestly.

---

## Top 3

1. **MVP: Where they stand + Three signatures (P1 + P2), with the debrief-lite (P6-lite).** This gives the most insight per unit of effort. The player sees every bloc's red lines while choosing, and sees the three doors any law must pass, without disturbing the sandbox.
2. **The debrief with the most ambitious passable plan and paired "what it would take" (P6).** It answers the user's goal directly ("now I understand why"), and it is the antidote to cynicism: every verdict ends with a non-zero number and a path that asks something of each side.
3. **The 60th vote (P5).** It turns the verdict into moves, guiding the player toward a bill that could pass, and teaches the exchange rate between votes and dollars.

(A close fourth: **P3's eligibility tags**. They are cheap, factual and neutral, and they show that the March 19 fight can't close the gap by itself.)

## Phasing

| Phase | Ships | Model data needed |
|---|---|---|
| **MVP** | The Your budget / Make it law switch (sandbox default); P1 stance lines; P2 doors and who's at the table with the transparent bloc-level rules; P6-lite verdict and reasons in the completion panel; "How we rate positions"; optionally P3 eligibility tags as a filter | D1, D2, D3 at bloc level, D8 (asks only), optionally D5 |
| **v2** | Full P6 (best passable plan, paired concessions, yardsticks); P5 hints and the both-sides filter; P3 vehicle chooser; P7 real plans; P10 chart; parties split into about 3 wings each | D3 refined, D5, D6 (precomputed), D7, D10, D11 |
| **Ambitious** | P4 member-level vote waffles; P9 windows; P8 Deal Room | D4, D8 with full weights, D9 |

Each phase works on its own: the MVP is complete and honest without the optimizer, and v2 is complete without member-level data.

## The single biggest design risk

**The political verdict reads as a partisan grade, and as a dead end.**

The 2027 setup has three signers whose red lines overlap very little. A literal model therefore tells nearly every player "Very unlikely", and the failure messages keep naming the same few actors:
- tax-heavy plans fail at the President's door
- cut-heavy plans fail at the Senate Democrats' and the House Democrats' doors

Players on each side will read that as the game blaming their side, or the other side. Either way they conclude that nothing can pass. That undoes both the user's goal and the game's even-handed reputation, which rests on CBO-sourced numbers that the political layer can't match for rigor.

The mitigations are built into every proposal above:
- one rule set and symmetric templates
- "needs and accepts", never "blocks"
- every verdict paired with the best passable plan and one concession from each side
- dated, evidence-typed, banded uncertainty
- the sandbox kept as the default view

Even so, this risk should be tested with readers from both sides before launch, not argued about in review.
