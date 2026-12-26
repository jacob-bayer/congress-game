# 03 — Game Design: Decisions

Owner: team lead. Inputs: `01-nyt-reference-spec.md` (the original's mechanics) and `02-fiscal-context-late-2026.md` (2026 content, pending).

Phase 1 is a faithful replication of the 2010 NYT puzzle's mechanics and look, with late-2026 content. Where this doc is silent, follow `01`.

## Resolutions to the spec's open questions (`01` §7.3)

| # | Question | Decision |
|---|---|---|
| 1 | Split readout definition | **Share of the player's plan** (the tax and spending figures sum to 100%). It is computed from the **long-term target year's** savings, because that is the structural picture, and the label names the year ("Share of your 20XX savings"). Before anything is picked, both read 0%. |
| 2 | Hybrid options (tax expenditures, chained CPI) | Every option has a **required** `kind: "spending" \| "tax"`, set per option no matter which section it sits in (categories carry no `kind`). Tax expenditures count as `tax`. An optional `taxShare` (0–1) overrides it for true hybrids, and the split readout uses it. |
| 3 | Visually grouped but non-exclusive blocks | Groups are first-class: `group: { id, label, exclusive }`. `label` holds only the topic (e.g. "Foreign troop levels"). The UI adds ": CHOOSE ONE OR NONE" for exclusive groups and shows the bare topic for non-exclusive ones. |
| 4 | Target years, gap definition, box scale | **FY2030 and FY2036.** The goal is to **keep the debt from growing faster than the economy** (a deficit of about 4% of GDP), the 2026 analog of the NYT's "manageable deficit". Gaps: **$790B (2030)** and **$1,370B (2036)**, at **$1B per box** (790 and 1,370 boxes). Details in "Content" below. Box scale rule, if the numbers move: the smallest of $1B / $5B / $10B / $25B that keeps the long-term grid at ≤ ~1,500 boxes. |
| 5 | Sticky scoreboard | **Yes.** It stays pinned to the top while scrolling. On narrow screens (< 720px) it collapses to a compact bar: two thin progress bars (one per year, with $ remaining) plus the split. |
| 6 | Per-option % of gap | **No** in Phase 1 (fidelity). Revisit in Phase 2. |
| 7 | Over-closing | **Allowed.** When a year is over-closed, its grid shows fully filled and its title switches to "2030: $X billion past the target". Never "surplus" (changed Dec 2026): the target only keeps the debt from outgrowing the economy, so a plan past it still runs a deficit. |
| 8 | Share / submit / reset | **No server.** The selection is encoded in the URL hash (short option IDs), so a link reproduces a plan. Add a **Reset** button and a **Copy link** button. When both gaps are closed, show a completion panel listing the chosen options, the split and the share link. |
| 9 | Selected-state visuals | Our own design. A checked box shows a white check on a dark-navy fill, and the selected row gets a faint tint. Grid boxes fill in two colors by kind (**tax** vs. **spending**), so the waffle shows the split as well as progress. Colors must pass WCAG AA against white and be distinguishable for colorblind players. |
| 10 | Play-button overlay | **Dropped.** It's an archival artifact. |

## Other decisions

- **Mechanics:** Selecting an option adds its savings to each year. In an exclusive group, selecting one alternative deselects the others (clicking the selected one again deselects it, so "none" stays possible). Alternatives' figures are full totals and replace each other, never stack (`01` §3.3).
- **Look:** a restrained editorial style per `01` §2.6–2.7. Serif headline and section titles, sans UI, a grayscale palette with a navy accent, generous whitespace, and two right-aligned number columns with a dashed divider. Responsive: on mobile the two numbers move under the description. Not a pixel copy. No NYT branding, chrome or sprite.
- **Content tone:** each option gets a neutral title, a short balanced "supporters say / opponents say" description, and a source. The option set must be politically even-handed.
- **Data lives in JSON**, separate from code, so content can be edited without touching the engine. Schema: `01` §6, extended with `kind`, `taxShare` and `source`.
- **Stack:** Vite + TypeScript, no UI framework (vanilla DOM). Vitest for the engine math. pnpm.
- **2010 data:** transcribed from `01` §4 as a **dev-only test fixture** (`?data=2010` in dev). It proves the engine reproduces the original. It isn't shipped in production builds, because it's NYT text.
- **Framing:** the March 19, 2027 funding deadline (see "Content (2026)" below). Shutdowns are averted by appropriations/CRs, not reconciliation.

## Content (2026)

Source of truth for the numbers: `data/facts/` (see `05`). `02-fiscal-context-late-2026.md` is the research narrative behind them. Decisions:

- **Baseline:** current law. That is CBO's February 2026 baseline plus CBO's July 2026 tariff-ruling adjustment, about $2,280B (FY2030) and $3,235B (FY2036). It is *not* the NYT's "current policy" baseline: whether to extend expiring policies is left to the player (see the open question on cost-increasing options).
- **Targets:** a deficit of about 4% of GDP in each year. The gaps are $790B and $1,370B. Use **nominal dollars** and say so in the notes. Interest savings are **not** credited, as in the NYT original. Say so in the notes.
- **Labels:** "Projected 2030 shortfall: $790 billion" and "Projected 2036 shortfall: $1,370 billion".
- **Feasibility rule (from the NYT original):** after overlap exclusions, a **spending-only** plan and a **tax-only** plan must **each** be able to close **both** years. If the spending side falls short, add more spending options backed by real scores (e.g. older CBO Medicare or Social Security options), not invented ones.
- **Overlaps:** some options already contain others. A Pentagon topline cut already includes cancelling a specific weapons program, and Medicaid per-capita caps hit the same dollars as matching-rate cuts. For these, options get an **`excludes: [optionIds]`** field. Selecting one deselects the options it excludes, and the UI briefly says which ones and why ("Already included in …"). Exclusion is symmetric. It also covers **direct contradictions** between a cost option and a savings option: funding the President's defense request (`x5`) excludes cutting or freezing the Pentagon budget (`d1`–`d3`). Stacking tax options on the same income tax base is *not* modeled; a notes line says that each estimate is scored alone and combinations overstate somewhat, as the NYT did.
- **Combining CBO alternatives (decided Dec 24, after verifying against CBO's tables):**
  - CBO alternatives that change **different parameters** of a program may be combined. Examples: the Medicare Advantage benchmark cut with a coding adjustment, and the Medicaid FMAP floor with the expansion-adult match.
  - Alternatives that are **different levels of the same parameter** stay choose-one-or-none.
  - CBO publishes no combined estimates, so the notes' "options interact; sums overstate somewhat" caveat applies, as for stacked taxes.
  - Background: CBO's year values phase in more slowly than our estimates assumed, which left the spending-only plan $32B short in FY2030. This rule, plus three more CBO health options, restores feasibility (about 832/1,811) without moving the target year.
- **Dropped for Phase 1:**
  - "Let Social Security benefits fall to what the trust fund can pay." Its value depends on every other Social Security choice. Instead, mention the ~2032–33 trust fund depletion and the automatic ~22% cut in the Social Security section intro.
  - "Raise legal immigration." Its score is too weak.
- **Size:** curate to about **45–55 options**, keeping the political balance in `02` §4.9.
- **Numbers status:** most single-year values are estimates from CBO's 10-year totals. Each option carries a `confidence` field. They will be verified against the CBO *Options for Reducing the Deficit: 2027 to 2036* PDF before anything ships.
- **Framing (user decision, Dec 2026): the March 19, 2027 funding deadline.** The intro, in the NYT's plain voice, says:
  - Funding for most of the government runs out March 19, 2027 (lead decision, Dec 24: VA, military construction and Congress are funded for the full year).
  - Democrats take both chambers Jan 3, and President Trump holds the veto.
  - The debt limit returns later in 2027.
  - Deficits are above 6% of GDP.
  - Whatever deal averts a shutdown, the structural gap remains, and here is your chance to close it.
  
  Do not imply that reconciliation can prevent a shutdown. The intro must stay accurate whether the player reads it before or after Jan 3.
- **Cost-increasing choices (user decision, Dec 2026): included.** They go in a final section, "Choices that add to the deficit", built from `02` §4.8. Picking one widens the gap, so the player then has to pay for it. Drop any item with no effect in either target year (e.g. the one-time 2027 tariff-dividend checks), or mention it in the section intro instead. These options are excluded from the feasibility rule, and the split readout counts only savings (as built).
