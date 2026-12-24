# Politics: Estimating Who Would Vote for the Player's Plan

Owner: vote-modeler (brainstorm). Written Dec 24, 2026. Status: proposals only, nothing built.

Lens: estimating support for the player's package from the President, party leaders, blocs and individual members, and turning that into "can this become law, and if not, why not".

Related: `docs/03-game-design.md` (mechanics), `docs/05-architecture.md` (layers; this would be a new facts layer), `src/data/budget-2026.json` (the 55 savings options and 6 cost options referred to by id below).

## TL;DR

- **In the 120th Congress the House is not the bottleneck.** The two real constraints are the **President's signature** (Democrats are roughly 30 House and 11 Senate votes short of an override) and, for anything outside reconciliation, **60 votes for Senate cloture** (Democrats need at least 4 Republicans). A model that gets **procedure** right and gets the **President's and party leaders' positions** right explains most of why a deficit package passes or fails. Member-by-member prediction adds detail at the margins. It is also the most expensive and least accurate part.
- **Build from the outside in:**
  1. a procedure engine (vehicles, thresholds, Byrd rule, veto);
  2. sourced positions for the President, leaders and party blocs, combined into package verdicts with "what would change this";
  3. member-level estimates, **Senate first**, and only where a voting record exists.
- **Validate on 2011–2026 fiscal votes** before showing anything member-level.
- **Show categories and ranges, never percentages.** Every claim links to a dated source.
- **Biggest risk:** the per-option stance coding. Every layer depends on it, it involves judgment, and it goes stale quickly during negotiations. Wrong or one-sided coding would make the game look partisan *and* confidently wrong. See §10.

---

## 0. The arithmetic the model starts from (as of Jan 3, 2027)

| | House | Senate |
|---|---|---|
| Seats | D 260, R 175, final after the MN-1 recount and the Dec 12 Louisiana runoffs ([Georgia Recorder, Dec 15, 2026](https://cobbcountycourier.com/2026/12/incoming-us-house-majority-largest-for-democrats-in-more-than-3-decades/)). D drops to 259, with one vacancy, when Rep. Kelly Morrison (D-MN) is appointed to the Senate after Jan 4. | D 56 (54 Democrats and 2 independents who caucus with them), R 44 ([AP, Nov 18, 2026](https://www.cleveland19.com/2026/11/18/democrats-flipped-9-us-senate-seats-midterms-most-almost-70-years/?outputType=amp)) |
| Pass a bill | Majority of members voting: 218 if all 435 vote | 60 to end debate (cloture) on most bills. 51 for reconciliation. **VP Vance breaks 50–50 ties**, so a party-line Democratic bill needs 51 Democrats. |
| Override a veto | Two-thirds of members voting: 290 if all 435 vote | 67 |
| What Democrats need from Republicans | 0 to pass (they can lose 42; 41 while the MN-3 seat is vacant). 30 to override, or to pass a bill under suspension (two-thirds); 31 while the seat is vacant. | 0 for reconciliation (they can lose 5). 4 for cloture. 11 to override. |

Facts to reconcile before shipping:
- Senate seats, settled (fact-checker, Dec 24): **56 in the Democratic caucus, 54 Democrats and 2 independents** (Sanders, King), to 44 Republicans. `docs/02`'s "at least 54" was the election-night count, before Mississippi (called Nov 11) and Alaska (called Nov 17, certified Nov 23) went Democratic. Neither race is in a recount or court contest; a federal DOJ investigation of the Alaska race is still open. In January, Klobuchar (D-MN) and Blackburn (R-TN) leave to become governors and appoint same-party successors, so the split holds, with brief vacancies possible. To record in `data/facts/context.json` with `asOf: 2026-12-24` (sent to team-lead).
- The filibuster is **unchanged** as of late December. Senate Democrats are openly debating changes, for example a "talking filibuster" proposal. Earlier, President Trump pushed Senate Republicans to end it, and Thune said there weren't "anywhere close to the votes". Treat the filibuster as a dated fact that can change, not a constant.

**The structural lesson the model should make visible:**
- Democrats can pass almost anything they agree on through the House.
- They can pass reconciliation-eligible items through the Senate on party lines.
- Nothing becomes law without **either Trump's signature or roughly 30 House and 11 Senate Republicans**.
- Items that can't go through reconciliation, such as Social Security and discretionary caps, also need **4+ Senate Republicans**.

So the feasible set is the overlap of what the President will sign and what Democrats will pass. For non-reconcilable items it must also clear the 60th senator. A deficit package that closes $790B in 2030 has to draw heavily on options that one of those actors has publicly opposed. That is the core of "why it can't pass".

---

## 1. Proposals

Effort scale, for one developer plus one researcher: **S** is days, **M** is 1–3 weeks, **L** is 1–2+ months. Proposals 1–5 are inputs, 6–8 refine member-level estimates, 9 combines them, and 10 tests them.

### Proposal 1: Party blocs, "The table" (crude baseline)

**What the player sees:**
- A panel of seats at the table:
  - the President;
  - in each chamber, three blocs per party: *Party wing*, *Party center* and *Cross-pressured*.
- Each bloc shows its seat count, a verdict on the current package (Yes / Split / No) and the one-line reason ("Opposes: r1, raising all income tax rates").
- Seat counts add up to the chamber totals.

**How it works:**
- Every member is assigned to exactly one bloc by a rule that is **identical for both parties**:
  - *Cross-pressured*: the member represents a district or state that the other party's presidential nominee carried in 2024. For senators, use the state result.
  - *Wing*: the remaining members in the third of their party furthest from the other party, on Voteview's first DW-NOMINATE dimension.
  - *Center*: everyone else.
- Freshmen without a score are placed by district lean until they have about 50 recorded votes.
- Caucus names (Freedom Caucus, Progressive Caucus, Blue Dogs, Problem Solvers, New Democrats, RSC) appear only as descriptive tags. They don't drive assignment: membership lists are partial (some caucuses don't publish them) and the groups aren't symmetric across parties.
- Bloc stances per option come from Proposal 2. Package verdicts come from Proposal 9.

**Data sources:**
- Voteview member file (ideal points)
- `unitedstates/congress-legislators` (party, state, district, ID crosswalk)
- 2024 presidential results by district (Proposal 8)

**Accuracy and defensibility:**
- Party explains most votes on major fiscal bills, so bloc-level direction will usually be right.
- Blocs can't tell you which 4 Republican senators would supply cloture votes.
- Defensible as a stylized summary. Not a whip count.

**Neutrality risks:**
- Labels: avoid "hardliners", "far left", "RINO" and similar.
- The same three bloc types are used for both parties, and the cutoffs are published.

**Maintenance:** re-run assignment on Jan 3, 2027, at each vacancy or special election, and when freshman scores stabilize (about March 2027).

**Effort:** S, once Proposal 2 exists.

**What the player learns:** who the possible coalition partners are, and that a bloc's center is often the swing.

### Proposal 2: Who's on record, sourced positions of the principals

This answers "show what Congress wants, what the president wants".

**What the player sees:**
- Position chips on each option row, for example:
  - "President: proposed (FY2027 budget)"
  - "House Democratic leadership: opposes"
  - "Senate Republican leadership: no public position found"
- Clicking a chip shows the quote, date and link.
- A filter: "Show options the President has proposed."
- A summary line: "Options both the President and Democratic leaders have endorsed: …". The shortness of that list is itself the lesson.

**How it works:**

A facts file holds one record per actor and option, with these fields:

| Field | Values |
|---|---|
| Stance | priority / supports / accepts / opposes / red line, or "no public position" |
| Fit | exact match / similar proposal / directional only |
| Evidence type, strongest first | signed law or formal document (President's budget, SAP, budget resolution, caucus budget) > official statement or press release > on-the-record remarks reported by two outlets > inferred |
| Quote | the supporting text |
| Source and date | |

Actors:
- the President (OMB budget documents, Statements of Administration Policy (SAPs), formal veto threats)
- the Speaker and House Democratic leadership
- House Republican leadership
- Senate Democratic and Republican leadership
- chairs and ranking members of Budget, Finance, Ways and Means and Appropriations
- published caucus budgets, for each party where they exist

Coding process:
1. An LLM drafts the first pass, but only from retrieved documents. It must quote and link.
2. A script checks that each quote appears in the fetched source.
3. A human accepts or rejects each record.
4. A second reviewer audits the coding for one-sidedness. A useful check is the mirror question: "would we code the other party's equivalent statement the same way?"

"No public position found" is a valid result and is shown as such, never filled in by inference.

Mapping is honest about fit. Some options match a proposal exactly by construction: `o1` *is* the President's proposed domestic cut. Most options only resemble something someone has said.

**Data sources:**
- OMB / whitehouse.gov: the FY2027 President's Budget, SAPs, and the FY2028 budget expected in early 2027
- congress.gov: bill texts, cosponsors, CRS reports
- committee and leadership press pages
- 2024 party platforms
- caucus budgets
- CBO cost estimates, used to match dollar amounts
- all free and public domain or publicly viewable

**Accuracy and defensibility:**
- High for what's recorded.
- A stated position is often an opening bid, not a final vote.
- Positions move during negotiation, so every chip carries its date.

**Neutrality risks:**
- **Source asymmetry.** The President publishes a full budget. The congressional minority usually doesn't. Caucus budgets differ by party.
- Mitigations:
  - Run a coverage audit that counts coded cells per party and per evidence type, and publish it.
  - Quote rather than characterize.
  - Never code tone ("attacked", "slammed").

**Maintenance:**
- High during negotiations, driven by events: a new budget, an SAP, a leadership statement.
- This is the main job of the weekly scout (§7).

**Effort:** M. About 61 options × ~10 actors is roughly 600 cells, most of them "no public position".

**What the player learns:** who has actually asked for what. The player also sees that some big-dollar options, such as a VAT (`r15`/`r16`), have no sponsor at the table at all.

### Proposal 3: The path to law, a procedure engine

**What the player sees:**
- A "Path to law" strip under the scoreboard:
  - House (218) → Senate (51 if reconciliation, 60 otherwise) → President (sign / veto) → override (290 / 67).
- Each option carries a vehicle tag:
  - "Yearly appropriations"
  - "Reconciliation-eligible"
  - "Needs 60 in the Senate (Social Security)"
  - "Debt-limit deal candidate"
- A mixed package is shown split into its vehicles, each with its own path.
- The first failing step is highlighted, for example "Your plan stops at: the President's signature" or "Stops at: Senate cloture, 4 Republican votes needed, about 0–2 likely".

**How it works:**
- A rules table (facts) plus per-option eligibility (facts), shown in §3.
- The engine asks the support models (Proposals 1, 6, 9) for counts at each step and compares them with thresholds.
- It evaluates a package two ways:
  - **One bill:** it needs 60 if any item is non-reconcilable.
  - **Split:** a reconciliation bill plus a regular-order bill. This loses the trade between them, because nothing guarantees the second bill passes.
- The theory behind it is Krehbiel's *Pivotal Politics* (1998):
  - a bill becomes law only if it beats the status quo for the House median, the Senate filibuster pivot (when cloture applies), and the President;
  - if the President opposes, the override pivots replace him.

**Data sources:**
- The Congressional Budget Act (§310, §313 "Byrd rule")
- CRS reports on reconciliation and the Byrd rule (via congress.gov)
- Senate and House rules
- The House rules package adopted Jan 3. Watch it for PAYGO/CUTGO rules and whether the "Gephardt rule" returns: it treats the debt limit as raised when the House adopts a budget resolution.
- All free.

**Accuracy and defensibility:**
- Very high for thresholds.
- Moderate for Byrd eligibility of some options. The Parliamentarian rules provision by provision at the time, so eligibility uses four levels: eligible / likely / contested / ineligible.

**Neutrality risks:**
- Low. Rules are rules.
- A "what if the filibuster changed" toggle is a legitimate counterfactual. It must be optional, labeled hypothetical, and described in neutral terms: "if the Senate ended the 60-vote rule for legislation".

**Maintenance:** low. Update when the Senate composition, the filibuster or the House rules change, or when a budget resolution is adopted.

**Effort:** M.

**What the player learns:**
- In 2027 the House is not the bottleneck.
- Reconciliation avoids the filibuster but not the veto.
- Social Security can't go through reconciliation.
- Discretionary savings have to be won again every year unless caps are put into law.

### Proposal 4: Commitments and red lines

This covers pledges, veto threats and cosponsorships.

**What the player sees:**
- Badges on options that conflict with a public commitment, for example:
  - "Conflicts with the Taxpayer Protection Pledge (signed by N House members and M senators)"
  - "The President has said he will not cut Social Security" (quote, date)
  - "Democratic leaders have pledged to reverse the 2025 Medicaid cuts" (quote, date; `docs/02` cites Jeffries)
- In the vote panel, pledge signers show "Committed: No" on packages that raise taxes on net.

**How it works:**
- Each commitment record holds: who made it, the text, a **scope rule** (what counts as breaking it), the evidence type and the source.
- The scope rule is where care matters. Americans for Tax Reform reads its pledge as covering net tax increases, including base broadening without an offset. The rule is therefore applied to the package's **net** tax change against the game's current-law baseline, not to each option.
  - Example: a package with `r10` plus `x4` (extending the 2025 law's expiring provisions) may be a net tax *cut*, so the pledge isn't triggered.
  - This is the 2012 fiscal-cliff lesson. ATRA (House 257–167, Senate 89–8) raised rates relative to the then-current policy, but most pledge signers treated it as a cut relative to current law.
- Whether tariffs count as taxes under the pledge is ATR's call. Mark it "contested" until ATR has said.
- Both parties' commitments are collected under **one evidence standard**: signed pledge > formal statement or veto threat > cosponsorship of a bill that contradicts the option. An example of the last is cosponsoring a Social Security expansion bill, which bears on `s7`, `s8` and `s10`.
- Commitments are strong but not absolute. They raise the bar for a "yes" sharply rather than making it impossible. Backtests (Proposal 10) set how sharply.

**Data sources:**
- The ATR signer pages and pledge database: public, no API. ATR's dated June 1, 2026 release counts 194 House and 43 Senate signers in the 119th Congress ([ATR](https://atr.org/atr-commends-pledge-signers-in-ca-ia-mt-nj-nm-and-sd-ahead-of-june-2-primary/)); some undated releases give 189–191 and 42. Re-pull after Jan 3, when freshmen sign.
- whitehouse.gov (veto threats are in SAPs)
- congress.gov cosponsor lists (via the API)

**Accuracy and defensibility:** high for who committed to what. Moderate for predicting behavior, because pledges have bent before (1990, 2012).

**Neutrality risks:**
- **Asymmetric instruments.** The best-known signed pledge is on one side.
- Mitigations:
  - Show all commitments in one list with equal visual weight.
  - Count cosponsorships and formal statements for both parties under the same rule.
  - Don't call breaking a pledge "betrayal" or keeping one "obstruction".

**Maintenance:** S. Refresh after Jan 3, then quarterly, plus SAPs as they're issued.

**Effort:** S.

**What the player learns:**
- Why tax increases are hard even with a Democratic Congress: the veto, plus the Senate Republicans whose votes cloture needs.
- How the baseline changes what "raising taxes" means.

### Proposal 5: Analog votes, "How they voted last time"

**What the player sees:**
- Each option has a "Recorded votes" list of 1–3 analogous roll calls, with tallies by party. Examples:
  - `x2` and `h5`: the 2025 reconciliation law's final passage (House 218–214, Senate 51–50)
  - the `s` options: the Social Security Fairness Act of 2024 (House 327–75, Senate 76–20)
  - `o2` and `d2`: the Fiscal Responsibility Act of 2023's caps (House 314–117, Senate 63–36)
- A member drill-down: "On the 2025 law (H.R. 1, final passage): Yes. On Senate amendment #… to restore Medicaid provider-tax limits: No."

**How it works:**
- An analog map links each option to roll calls.
- Each link records:
  - **direction**: does "yes" on the roll call mean support for the option?
  - **strength**: direct (an amendment on that provision) / partial (a package containing it) / weak (a related policy)
  - a one-sentence rationale
- For returning members, a direct analog vote overrides the bloc default. A partial one shifts it.
- **Vote-a-rama amendment votes** are the most valuable analogs, because they isolate single provisions:
  - Senate amendments to the 2017 tax law, the 2021 ARP, the 2022 IRA and the 2025 reconciliation law
  - House motions to recommit
- Selection rule, fixed in advance:
  - every final-passage vote on enacted fiscal laws from 2011 to 2026 (BCA, ATRA, BBA 2013/15/18/19, TCJA, ARP, IRA, FRA, OBBBA, the Secure America Act, the FY2026–27 CRs);
  - every amendment vote tagged to the option's program by CRS subject terms or committee of jurisdiction.
  - This stops anyone picking analogs that make one side look inconsistent.
- Freshmen with no record fall back to the bloc default plus exposure (Proposals 7 and 8). The UI marks them "no record".

**Data sources:**
- Voteview (all roll calls and member votes, CSV/JSON, free with citation)
- House Clerk roll-call XML and the Senate LIS roll-call lists (official, no key)
- congress.gov API House roll-call endpoints (beta since 2025, covering the 118th Congress onward)
- CRS bill summaries

**Accuracy and defensibility:**
- The best single predictor beyond party for returning members.
- Context differs, though. Many analogs were cast under unified Republican government with leadership whipping. The same members may vote differently on a bipartisan deal under divided government.
- Package votes mix many items, so partial analogs carry less weight.

**Neutrality risks:** cherry-picking analogs. Use the fixed selection rule, publish the full list, and have the second reviewer audit it.

**Maintenance:** M. New roll calls tagged weekly by the scout. Heavy in March 2027 (appropriations) and at the debt limit.

**Effort:** M–L. Tagging and coding about 150–250 roll calls.

**What the player learns:**
- What members have actually done, as distinct from said.
- How rarely members cross party lines on final passage, compared with amendments.

### Proposal 6: Ideal points and pivots, "The 60th senator"

**What the player sees:**
- A horizontal line of the 100 senators (and a binned version for the House), ordered by Voteview's first-dimension score and colored by party.
- Markers for:
  - the majority median;
  - the filibuster pivot (the 60th senator counted from the package's side);
  - the override pivot (the 67th).
- The package's estimated cutpoint is a **shaded band, not a line**. Members clearly on the package side are "likely yes", members inside the band are toss-ups.
- Freshmen are hollow markers with wide whiskers.

**How it works:**
- Each option inherits an approximate location from the **cutpoints of its analog roll calls**. Voteview's roll-call file publishes each vote's estimated midpoint and spread.
- The package band is the salience-weighted spread of its options' cutpoints.
- Pivotal-politics check: does the band leave at least 60 senators (or 51 for reconciliation, plus the President) on the yes side?
- More sophisticated variant (L): estimate **fiscal-issue-specific** ideal points with a one-dimensional item-response model fit only to tagged fiscal roll calls. Some options don't fit the main left–right dimension well: tariffs, Social Security benefit cuts, farm subsidies.
- Freshmen are imputed from party and district lean, or from campaign-finance-based scores (Bonica's DIME/CFscores) if a 2026-cycle release exists (not checked).

**Data sources:**
- Voteview member and roll-call files: free with citation, updated in near real time. The site moved to a "beta 3" codebase in 2026; its member-votes help page is dated Jan 22, 2026.
- DIME: free for research, availability for 2026 not checked.

**Accuracy and defensibility:**
- NOMINATE classifies recorded votes well, but mostly because it captures party.
- For a hypothetical package, the unknown cutpoint dominates the error, which is why the band is shown.
- Defensible as "general ideology from votes". Not defensible as "this senator's view on Medicare Advantage".

**Neutrality risks:**
- The scale is estimated from votes and is neutral.
- Labels aren't: say "more conservative than 80% of the Senate", not "extreme".
- Some members score as "extreme" because they vote against their own party from either flank. The display should allow for that rather than imply ideology.

**Maintenance:** low. Monthly download.

**Effort:** M, or L for the issue-specific variant.

**What the player learns:** who the pivotal senator is, and that the 60th vote, not the 51st, decides most of the package.

### Proposal 7: District exposure, "Who's affected back home"

**What the player sees:**
- Each option shows "Most affected states/districts" as a small map or list.
- Each member card shows exposure, for example "Medicaid coverage: 24% of residents, top fifth of the House".
- In the vote panel, members whose party leans yes but whose district is highly exposed are flagged "cross-pressured: toss-up".

**How it works:**
- Every option, tax and spending alike, gets at least one exposure metric, with direction coded (does the option cost or benefit residents?):

| Options | Exposure metric |
|---|---|
| Medicaid: `h1`, `h2`, `h4`, `h5`, `x2` | Share of residents on Medicaid (ACS). Medicaid-expansion status matters for `h5`. The state's federal match (FMAP) matters for `h4`: lowering the 50% floor hits only the roughly dozen higher-income states at the floor, a sharply uneven geography worth showing. |
| ACA subsidies: `x1` | Marketplace enrollment by ZIP/county (CMS Open Enrollment public use files), mapped to districts |
| Medicare: `h6`–`h9`, `h12`–`h16` | 65+ share; Medicare Advantage enrollment share by county (CMS monthly files); teaching hospitals (`h12`); hospital outpatient departments (`h9`) |
| Social Security: `s1`–`s11` | Beneficiaries per capita (SSA, by state/county); for `s1`–`s3`, the share of workers above the wage cap |
| Defense: `d1`–`d5`, `x5` | DoD spending by state (the OLDCC annual report); contracts by place of performance (USAspending); shipyards (`d4`); F-22 basing (`d5`) |
| Farm subsidies: `o4` | Commodity-program payments by county (USDA FSA; USAspending) |
| Federal pay: `o7` | Federal civilian employment by state/metro (OPM) |
| Veterans' disability: `o5` | VA spending by geography (VA's annual GDX tables) |
| Income taxes: `r1`–`r5`, `r13`, `r14` | Share of returns above $200K / $500K and share itemizing (IRS SOI ZIP/county data) |
| Employer health plans: `h10`, `h11` | Employer coverage share (ACS) |
| Tariffs: `t1`–`t3` | Manufacturing and import exposure |
| Carbon tax: `r17` | Energy production and emissions intensity (EIA) |
| Gas tax: `r19` | Rural share and fuel use |

- In the member model, high exposure × the harmful direction shifts the member toward "oppose". The shift is scaled by electoral vulnerability (Proposal 8).
- The size of the shift is set by backtest, not by assertion. The honest prior from the 2025 Medicaid votes is that exposure predicts rhetoric and amendment votes more than final passage, where party dominated.
- **Redistricting problem.** Ten states redrew their maps for 2026 (per Cook). The Census Bureau's own pages disagree on when ACS tables for the 120th Congress's districts arrive:
  - a Dec 11, 2026 tip sheet says the 2026 1-year release, tentatively Jan 7, 2027;
  - the Redistricting Data Office page says "late 2027".
  - Plan for both. Until district tables exist, use state metrics for senators and county-to-new-district apportionment for House members in redrawn states, labeled "approximate".

**Data sources** (all free):
- ACS via data.census.gov and the Census API (key optional)
- CMS: data.medicaid.gov, the Marketplace public use files, Medicare Advantage enrollment files
- SSA statistical tables
- USAspending API (no key)
- DoD OLDCC reports
- USDA FSA payment files
- VA GDX
- IRS SOI
- Crosswalks: Missouri Census Data Center Geocorr; the HUD USPS crosswalk needs a free account. Check whether either has 120th-Congress boundaries before relying on it.
- Not checked this session: whether IRS SOI, SSA or VA publish district-level tables for the new maps.

**Accuracy and defensibility:**
- Modest gain as a vote predictor. High value as explanation.
- Defensible because each number is a public statistic with a source.

**Neutrality risks:**
- Choosing which exposures to show can tilt the game, for example by showing who loses from spending cuts but not who pays tax increases.
- Rule: every option gets an exposure metric and the same visual treatment.
- No "victims" language.

**Maintenance:**
- Annual: ACS in September and December, CMS files, DoD and VA reports.
- When maps change. Cook notes that courts struck new maps in Virginia and New York, and litigation continues in Alabama, Florida, Louisiana and Tennessee, so the 2028 maps may differ again.

**Effort:** L.

**What the player learns:**
- Why farm-state members of both parties defend farm payments.
- Why lowering the Medicaid match floor is a fight about a dozen states.
- Concentrated costs versus diffuse benefits.

### Proposal 8: Electoral vulnerability and public opinion, "Who has to defend this at home"

**What the player sees:**
- Member cards show:
  - lean versus party, for example "Democrat in a district that voted for Trump by 6"
  - the 2026 margin
  - when they are next up: all House members in 2028; senators by class
  - "not running again" where announced
- Each option has a public-opinion line, for example "Polls: 55–64% support (3 polls, 2025–26)", with each poll's question text linked.
- Ranges only.

**How it works:**
- A vulnerability score scales how much exposure (Proposal 7) and opinion move a member away from the bloc default. It is computed the same way for both parties from:
  - district lean against the member's party
  - the last margin
- Public opinion comes from a fixed list of nonpartisan pollsters (for example KFF, AP-NORC, Pew, Gallup). Show every poll that matches an option, not the best one.
- Optional L variant: district-level opinion by multilevel regression and poststratification (MRP) on the Cooperative Election Study.

**Data sources:**
- Cook PVI 2026: covers all 435 new districts. The district list is free, the full report is for subscribers, and "PVI" is a service mark. Republishing the table probably needs permission.
- The safer option is our own "presidential lean" computed from public 2020 and 2024 results by new district, with the method published. Check the license of any compiled district results we use.
- 2026 results: state certifications (public); MIT Election Lab (free, published months later); AP (licensed, paid; not needed).
- Polls: public toplines.
- CES: free on Harvard Dataverse. The 2026 wave is likely released in 2027.

**Accuracy and defensibility:**
- Marginal members do defect more on unpopular votes. Canes-Wrone, Brady and Cogan (2002) is the classic evidence, but the effects are small compared with party.
- Polls are sensitive to wording, hence ranges and linked questions.

**Neutrality risks:**
- Poll selection. Use a fixed pollster list and show all matching polls.
- Don't imply "popular means right".

**Maintenance:**
- Lean: once per map change.
- Margins: once per election.
- Polls: monthly, by the scout.

**Effort:** S for vulnerability, M for the polling layer, L for MRP.

**What the player learns:**
- Popular isn't the same as passable. Some highly popular options (taxes on high earners) still fail at the President or the 60th senator.
- Unpopular options are hard for everyone.

### Proposal 9: Package aggregation, "Would they sign this deal?" (the combiner)

**What the player sees:**
- For each principal and bloc: a verdict (Yes / Maybe / No) and three lines:
  - **Likes**
  - **Can't accept**
  - **Would move if** (the smallest change that flips them, with its deficit cost)
- Example: "Senate Republican center: No. Can't accept: r1. Would move if: r1 is swapped for r2 (costs $250B in 2030)."
- A **"How far can a passable deal go?"** view. It shows the largest savings the model thinks could clear every step, as a range (for example "$150–250B of the $790B"), and lists each blocked big-dollar option with the actor that blocks it.
- When nothing passes, the panel says so plainly and explains why. That is the user's goal: "the user will get the sense that they now understand why".

**How it works:** two stages, because in the current era rank-and-file members mostly follow their party's principals on packages.

1. **Principals decide.** The President and the four party leaders score the package:
   - **Package score** = Σ over chosen options of (stance value × salience) + **no-deal cost** + **linkage bonuses**.
   - Stance values come from Proposal 2: priority +2, supports +1, accepts +0.5, opposes −1, red line −3. Salience is high, medium or low, coded per actor.
   - A **red line** (Proposal 4) forces "No" unless the commitment's scope rule is satisfied on net.
   - **No-deal cost** depends on the vehicle. A standalone deficit bill has no forcing deadline, so its cost is about zero. Riding the March 19 appropriations or the late-2027 debt limit, it is large.
     - This term explains why CRs pass 344–74 and 82–14 while deficit plans stall.
     - It is also why every major deficit deal of the 2010s rode a deadline: BCA 2011 and FRA 2023 rode the debt limit, ATRA 2012 the fiscal cliff.
   - **Linkage bonuses** are a short list of trades, each with a historical citation:
     - **Defense / nondefense parity**: the BBA 2013, 2015, 2018 and 2019 deals raised both.
     - **Revenue alongside entitlement changes**: proposed in Simpson-Bowles and the 2011 Obama–Boehner talks, never enacted. That is itself data: the bonus is small.
     - **Pay-fors**: the majority's PAYGO rule or the minority's CUTGO preference.
2. **Members follow, with defections.** Each member starts from their principal's verdict, then shifts by:
   - their own direct record (Proposal 5)
   - distance from the party center (Proposal 6)
   - commitments (Proposal 4)
   - exposure × vulnerability (Proposals 7 and 8)
3. **Procedure counts.** Proposal 3 compares the counts with each vehicle's threshold.

- **Tax/spending balance** isn't a separate parameter. It emerges from per-option stances: Republican principals code most tax options as "opposes", Democratic principals code most benefit cuts as "opposes". The game's existing split readout then lines up with the verdicts without any invented "acceptable ratio".
- **Uncertainty.** Run the model under low, central and high codings. These alternate codings are recorded wherever reviewers disagreed, and toss-ups count both ways. Report the range of counts, never a point.
- **Search for a passable bill.** Simple greedy and exhaustive search over the option groups (about 61 options, with exclusive groups) to find the largest-savings package that passes in the central case, then report the low–high range. The search is presented as "what this model's assumptions allow", **never as a recommendation**.

**Data sources:** Proposals 2–8, plus `context.json` (deadlines).

**Accuracy and defensibility:**
- The structure is standard: spatial and utility models with agenda setters.
- Accuracy depends entirely on the coding. Weights are published and adjustable in a "model assumptions" drawer, so anyone can see how sensitive the verdicts are.

**Neutrality risks:**
- Weights are judgment calls. Use the same scale and weights for both parties.
- Publish them.
- Run a symmetry test (§9).
- The "passable frontier" must not read as endorsement.

**Maintenance:** automatic re-runs whenever facts change. Recalibrate after each major vote.

**Effort:** M for the engine. L with search and the uncertainty runs.

**What the player learns:**
- Why each big-dollar item has a pivotal opponent.
- How trades and deadlines change votes.
- How much of the gap is realistically closable now, and who blocks the rest.

### Proposal 10: Replays and calibration, "How we know"

**What the player sees:**
- A "Past deals" menu that loads real packages, mapped approximately into the game's vocabulary, and shows the model's prediction next to the actual tally:
  - BCA 2011: 269–161 / 74–26
  - ATRA 2012: 257–167 / 89–8
  - The Cooper–LaTourette Simpson-Bowles-style budget, 2012: failed 38–382 in the House. A balanced deficit plan that almost nobody voted for.
  - TCJA 2017: 224–201 / 51–48
  - The 2017 "skinny repeal": 49–51
  - FRA 2023: 314–117 / 63–36
  - OBBBA 2025: 218–214 / 51–50
- A "Track record" page with accuracy against a party-line baseline, and the date the model last changed.

**How it works:**
- Era-specific principals and positions are coded only from sources dated before each vote.
- The frozen model runs on them and is scored with the metrics in §5.
- Bloc-level replays first. Member-level replays only for the Senate.
- Calibration sets the free parameters (no-deal cost, red-line strength, exposure shift) and checks that the words fit the frequencies: "likely yes" should be right ≥ 85% of the time, or the label changes.

**Data sources:** Voteview (all eras), CBO cost estimates of the historical bills, congress.gov, dated news archives.

**Accuracy and defensibility:** this is what makes the other proposals defensible. It gives honest error bars and a public record.

**Neutrality risks:**
- Picking replays that flatter one party. Use both unified Republican (2017, 2025) and unified Democratic (2010, 2021, 2022) governments, and the divided-government deals (2011, 2013, 2018, 2019, 2023).

**Maintenance:** add each new enacted fiscal law.

**Effort:** M at bloc level, L at member level.

**What the player learns:**
- Deficit deals in the last 15 years passed only when tied to a deadline.
- Balanced plans have failed on the floor.
- The model isn't magic: here is its record.

---

## 2. From option positions to package support

Members vote on packages, so aggregation is the hard part. The design choices, collected (Proposal 9 has the mechanics):

1. **Additive core with salience.**
   - Package support starts as the sum of option stances × salience.
   - It is **not** weighted by dollars. A $5B item can be a deal-breaker (`d5`, F-22 retirement, for senators with F-22 bases) and a $289B item can be tolerable.
   - Magnitude enters through which variant the player picks (`r2` versus `r1`).
2. **Deal-breakers are lexicographic but scoped.**
   - A red line forces "No" for that actor regardless of other items, but only when its scope rule fires on net. Example: the pledge applies to the package's net tax change.
   - Red lines need strong evidence: a formal veto threat, a signed pledge, or repeated on-the-record statements.
3. **Compensating trades are explicit, few and cited.**
   - Only linkages with a historical precedent get a bonus (parity, pay-fors).
   - Everything else is additive.
   - This avoids a model in which any package passes if you add enough sweeteners.
4. **Principals first, members second.**
   - Leader and presidential endorsement is the strongest single predictor of how members vote on a package. On FRA 2023, majorities of both parties followed the leaders who negotiated it. On OBBBA, all but two House and three Senate Republicans followed the President.
   - The model makes that explicit rather than letting each member's option-by-option score decide.
5. **The no-deal cost depends on the vehicle.** The same options score very differently standalone versus attached to the debt limit. The UI lets the player pick a vehicle ("standalone deficit bill", "March 19 funding deal", "debt-limit deal") and explains the difference.
6. **Bundling versus splitting.**
   - One bill containing a non-reconcilable item needs 60.
   - Splitting into reconciliation plus regular order lowers the Senate bar for part of it, but breaks cross-item trades.
   - The engine shows both and names what is lost.
7. **Durability.** Savings in the target years from discretionary options (`o1`, `o2`, `d1`, `d2`, ...) need either a decade of matching appropriations or statutory caps. The model says so rather than counting a one-year vote as delivering 2036 savings.

**Illustration** (structural; stances to be confirmed by coding):
- Take a package built only from options that have some cross-party record: `h15` (Medicare Advantage coding adjustment), `h9` (site-neutral payment), `r7` (carried interest), `d4` and `d5`.
  - Related records: the House passed site-neutral payment for some services 320–71 on Dec 11, 2023 (H.R. 5378, limited to drugs given in off-campus hospital clinics), and Sens. Cassidy (R) and Merkley (D) introduced a bill on Medicare Advantage upcoding in March 2023, in the 118th Congress, and reintroduced it as the No UPCODE Act (S. 1105) on Mar 25, 2025 ([Cassidy, Mar 25, 2025](https://www.cassidy.senate.gov/newsroom/press-releases/cassidy-merkley-introduce-bill-to-stop-overpayments-in-the-medicare-advantage-program)).
  - These options together close about **$140B of $790B in 2030** and **$212B of $1,370B in 2036**, roughly a sixth of each gap (recomputed from `data/facts/options.json`, Dec 24).
- Adding a big item from either side (`r1`, `s10`, `h2`, `d1`) makes a principal's verdict "No". That is the lesson the game should teach, with citations on each step.

---

## 3. Procedure as part of the model

### 3.1 Thresholds and actors (facts with `asOf` dates)
- Chamber composition, the VP's party (tie-breaks), filibuster status and House rules: see §0.
- Override: two-thirds of those voting in each chamber.
- A pocket veto applies only if Congress adjourns. The 10-day clock excludes Sundays.
- The House can pass bipartisan bills under suspension (two-thirds, no amendments). The December CR (H.R. 1520) passed that way.
- A budget resolution adopted by both chambers is needed before any reconciliation bill. None is in effect for the 120th Congress. Senate practice allows one reconciliation bill per subject (spending, revenues, debt limit) per resolution, and revising a resolution can permit more (CRS).
- Revenue bills must originate in the House (Origination Clause). This matters for sequencing, not counts.

### 3.2 Which vehicle carries which option

This is a first pass and needs expert review; the Byrd column is the uncertain one.

| Vehicle | Options | Senate bar | Notes |
|---|---|---|---|
| **Yearly appropriations** (discretionary) | `o1`, `o2`, `i1`, `o3` (the education part), `o7`, `d1`–`d5`, `x5` | 60 | Regular appropriations can't go through reconciliation. Reconciliation can add one-time mandatory money, as for immigration enforcement in 2026 and as tried for defense. One year at a time. Multi-year savings need **statutory caps**. Caps have no direct budget effect, so in reconciliation they are extraneous under the Byrd rule and need 60 to waive. In practice caps have come from bipartisan deals: the 1990 and 1997 reconciliation laws, and the debt-limit deals BCA 2011 and FRA 2023. Program decisions such as F-22 retirement limits and ship programs (`d4`, `d5`) are also set in the **NDAA**. `x5`'s $350B reconciliation part died in Nov 2026 (`docs/02`). |
| **Mandatory spending, reconcilable** | `o4`, `o5`, `h1`, `h2`, `h4`, `h5`, `h6`, `h7`, `h8`, `h15`, `h9`, `h12`, `h13`, `h14`, `h16`, `x2`, `x3`; the highway part of `o3` (contract authority) | 51 | Byrd rule tests each provision: it must have a budget effect that isn't "merely incidental", and must not raise deficits after the 10-year window unless offset. The 2025 law did Medicaid and SNAP this way. `o4` and `x3` can also ride a farm bill: the House passed one 376–43 on Dec 11, the Senate passed it 88–9 on Dec 18, and it was signed Dec 23 ([CNBC, Dec 23, 2026](https://www.cnbc.com/2026/12/23/trump-farm-bill.html); `docs/04`). The highway part of `o3` could ride the next surface-transportation reauthorization (60). |
| **Revenue, reconcilable** | `r1`, `r2`, `r4`, `r5`, `r7`, `r9`, `r10`, `r11`, `r13`, `r14`, `r19`, `r21`, `h10`, `h11`, `r18`, `x1`, `x6` | 51 | Must originate in the House. `x1` was enacted through reconciliation in 2021 and 2022. |
| **Revenue, reconcilable but contested** | `r15`, `r16` (VAT), `r17` (carbon tax), `t1`–`t3` (tariffs in law), `x4` | 51, some provisions at risk | The VAT and carbon tax revenue cores qualify, but their administrative and regulatory provisions face "extraneous" challenges. Statutory tariffs are customs revenue and probably qualify (flag for review). `x4` (permanent extension) raises out-year deficits, so it needs offsets or the current-policy-baseline approach used in 2025, which is itself contested. |
| **Social Security, not reconcilable** | `s4`, `s5`, `s7`, `s8`, `s10`, `s11`; probably `s1`–`s3` | 60 | Budget Act §310(g) and Byrd rule §313(b)(1)(F) bar changes to Title II Social Security in reconciliation. Whether payroll-tax-cap changes (`s1`–`s3`, in the tax code) are also barred needs a precedent check, so mark them "contested, treat as 60". Past changes came through bipartisan regular order: 1983, the 2015 BBA's disability-fund reallocation, and the 2024 Social Security Fairness Act. |
| **Debt-limit deal** | Any; it is the natural home for caps (`o1`/`o2`/`d1`/`d2`) and multi-part bargains | 60, or 51 if the debt-limit increase rides reconciliation | X-date estimated for late 2027 (`docs/02`). The President must sign either way. |

### 3.3 What the engine reports
- For each vehicle in the package:
  - the threshold;
  - the estimated support range in each chamber;
  - the President's verdict;
  - if he would veto, whether an override is in range.
- The first failing step, and the actor at that step whose verdict matters most: "the pivotal actor".

---

## 4. What accuracy is honestly achievable, and how to show it

### 4.1 What we can and can't know
- **Party-line baselines are already strong on partisan bills.** On OBBBA's final passage, a party-only guess was right for 430 of 432 House members and 97 of 100 senators. A model must beat that on the **defectors**, which is hard.
- **They are weak on bipartisan deals, which is exactly where a divided-government package lands.** On FRA 2023 in the House, majorities of both parties voted yes, so "everyone votes with their party's majority" predicts all yes and is right for only 314 of 431 members (about 73%). Bipartisan packages are where the model is least accurate **and** most needed.
- **Unknowables:**
  - whether leaders would bring the bill to the floor at all (negative agenda control; Cox and McCubbins 2005);
  - side deals and unrelated issues that swing votes (ICE, the war, nominations);
  - the President's position on the day.
- **Plausible targets, to validate, not to claim:**
  - chamber-level calls of "clearly passes / toss-up / clearly fails" correct in most replays;
  - Senate count ranges that contain the actual tally;
  - member-level accuracy for returning senators clearly above the party baseline on bipartisan votes.
- If replays don't reach these targets, we don't show member-level predictions.

### 4.2 Communication rules
- **Five words, no numbers, for verdicts:** Likely yes / Lean yes / Toss-up / Lean no / Likely no. A word is used only if the replays support it. For example, "Likely" must have been right ≥ 85% of the time.
- **Counts as ranges:** "52–61 senators". Never "57.3".
- **Evidence badges on every member estimate:** *On record* (direct quote or vote) / *Similar vote* / *From party and district* (grey).
  - House freshmen mostly get the grey badge.
  - The UI says that plainly rather than inventing confidence.
- **"Why?" on every verdict**, with links.
- **"What would change this"**: the most informative fact, since it shows the player the levers.
- A one-line standing note: "An estimate from public records, not a whip count. Positions as of [date]."
- A changelog of model and position updates.
- No probabilities of passage. A "chance this becomes law" number would be the fake precision the brief rules out.

---

## 5. Validation

1. **Backtest set**, fixed before tuning:
   - final passage of the enacted fiscal laws from 2011 to 2026 (§1, Proposal 5);
   - the major failed attempts: Cooper–LaTourette 2012, skinny repeal 2017, the Senate's 45–50 procedural vote on the Dec 2026 "megabill" (`docs/02`);
   - a stratified sample of about 100 vote-a-rama and motion-to-recommit votes on tagged programs.
2. **Leakage control.**
   - Positions for replays are coded only from documents dated before the vote.
   - LLMs know how these votes came out. The LLM may only extract from supplied dated documents, never answer from memory. A human checks a sample for hindsight leaks.
   - Anything that can't meet this standard is labeled "in-sample".
3. **Metrics.**
   - Chamber outcome correct or not.
   - Whether the predicted count range contains the actual count, and the range width.
   - Member-level accuracy **against the party-line baseline**, reported separately for partisan and bipartisan votes.
   - Precision and recall on defectors.
   - Bucket calibration: do "lean yes" members vote yes about 65–80% of the time?
   - A Brier score internally, never shown to players.
4. **Holdout.** Tune on 2011–2022 and test on 2023–2026 untouched.
5. **Prospective test.**
   - Pre-register predictions, committed to the repo with a timestamp, before the real 2027 votes: the March 19 funding bills, the debt limit, any reconciliation bill.
   - Score them afterwards and publish the results on the Track record page.
   - The live test is the one that counts.
6. **Symmetry test** (also a unit test):
   - Swap party labels and mirror ideal points on a synthetic chamber.
   - Verdicts must mirror exactly.
   - Any asymmetry must trace to coded facts, never to the method.

---

## 6. Data sources and availability (checked Dec 2026)

| Source | What we'd use | Access, key, cost | License / terms | Status (Dec 2026) |
|---|---|---|---|---|
| **Voteview** (UCLA; mirror at UGA) | DW-NOMINATE scores, every roll call with midpoints, member votes | CSV/JSON downloads, no key, free | Free with citation | **Available.** 119th Congress present; site on a "beta 3" codebase; help page dated Jan 22, 2026. Freshman scores appear as votes accrue. |
| **Congress.gov API** (Library of Congress) | Bills, cosponsors, amendments, CRS reports, House roll calls (beta) | Free key at api.congress.gov/sign-up (api.data.gov); **5,000 requests/hour** | Public domain | **Available.** House roll-call endpoints (beta) cover the 118th Congress onward (LoC, Aug 2025). No Senate vote endpoint found. Use senate.gov. |
| **House Clerk / Senate LIS roll-call XML** | Official vote records | No key, free | Public domain | **Available.** Senate 119th-2 vote menu and Clerk 2025 index online. |
| **`unitedstates/congress-legislators`** (GitHub) | Members, terms, parties, districts, committees, ID crosswalk (bioguide, ICPSR/Voteview, FEC, GovTrack, OpenSecrets, ...) | Free | **CC0** | **Available**, about 2,665 commits. The README says files "may not be updated immediately" when members change. Verify after Jan 3. |
| **GovTrack** | Cross-check only (report cards, vote pages) | Website | Site terms | **Bulk data and API ended in 2017.** The website continues. |
| **ProPublica Congress API** | Don't use | No new keys | n/a | **Discontinued.** ProPublica's pages say Represent and the Congress API are "no longer available"; the Represent snapshot is dated July 2024. |
| **OpenSecrets API** | Don't use. Campaign finance is out of scope anyway (§9). | n/a | Attribution requested for bulk data | **API registrations ended April 2025** (secondary sources). Bulk data still offered, but a July 2026 user post reports sign-up requests going unanswered. The FEC API (free, api.data.gov key) is the primary-source alternative. |
| **Census ACS** | District and state demographics and coverage | data.census.gov / Census API, free (key optional) | Public domain | 119th-Congress district tables exist. **120th-Congress districts: conflicting dates.** A Dec 11, 2026 tip sheet says the 2026 1-year release, tentatively Jan 7, 2027; the RDO page says "late 2027". 2021–2025 5-year data due in Jan 2027. |
| **CMS** (data.medicaid.gov, Marketplace public use files, Medicare Advantage enrollment) | Exposure (Proposal 7) | Free | Public domain | Monthly and annual. Not published by district, so needs ZIP/county crosswalks (Geocorr; HUD needs a free account). Not re-checked this session. |
| **USAspending API** | Contracts and grants by place of performance (defense, farm) | Free, no key | Public domain | Not re-checked. District fields may lag the new maps. |
| **Cook PVI 2026** | District lean (Proposal 8) | District list free, full report for subscribers | "PVI" is a service mark; republishing probably needs permission | **Published** for all 435 new districts, covering 10 redrawn states; median district R+3. Prefer our own presidential-lean measure with a published method. |
| **ATR Taxpayer Protection Pledge** | Commitments (Proposal 4) | Web pages and a pledge database; no API | Public facts; respect site terms | **Available.** ATR's June 1, 2026 count: 194 House and 43 Senate signers (119th). Re-pull after Jan 3. |
| **OMB / whitehouse.gov** | President's budget, SAPs, veto threats | Free | Public domain | Standard. FY2028 budget expected in early 2027. Not re-checked this session. |
| **Interest-group scorecards** (Heritage Action, Club for Growth, NTU, LCV, AFL-CIO, ...) | Cross-check of ideal points only | Web; scraping often restricted | Varies; often copyrighted presentation | Not checked. If used, include matched left and right scorecards or none. |
| **Polls** (KFF, AP-NORC, Pew, Gallup); **CES** | Opinion (Proposal 8) | Public toplines; CES free on Dataverse | Cite each | CES 2026 wave likely in 2027. Not checked this session. |
| **AP election data; Punchbowl/Politico Pro** | Not needed | Paid | Licensed | Avoid. State certifications and the MIT Election Lab suffice. |

Research budget used: 10 searches and 3 page fetches. Rows marked "not checked" or "not re-checked" should go to the fact-checker before the build.

---

## 7. Fit with the architecture

Following `docs/05`, politics is a **new facts layer** plus a small **content** file and a pure engine module. In prose:

- **Facts** in `data/facts/politics/`, each record with a source ref and date:
  - **members**: from the legislators dataset, plus ideal points and district lean
  - **actors**: the President, leaders, bloc definitions as rules rather than lists
  - **positions**: actor × fact id × stance × fit × evidence × quote × source × date
  - **commitments**: with scope rules
  - **procedure**: composition, thresholds, VP, filibuster status, budget resolution status
  - **eligibility**: option × vehicle × Byrd status × citation
  - **analog votes**
  - **exposure**
- **Keying.** Positions key on **fact ids**, not content ids, so rewording an option never orphans its politics.
- **Content.** Model assumptions go in a content file, because they are design choices, not facts:
  - stance values
  - salience defaults
  - bucket cutoffs
  - no-deal cost per vehicle
  - the linkage list
- **Engine.** A pure "assess package" step takes a compiled dataset plus a selection and returns verdicts and ranges per vehicle and step. The UI only renders them.
- **New boundary tests:**
  - every position, commitment and eligibility record has a source and date;
  - seat counts sum to chamber totals;
  - every shipped option has an eligibility record;
  - the symmetry test (§5.6);
  - a coverage audit that fails if coded cells per party differ by more than a set tolerance without a documented reason;
  - no member-level claim without an evidence badge.
- Sources go in `data/sources/manifest.json` with archive links, like the CBO documents.

---

## 8. Maintenance and the weekly scout

### 8.1 Refresh calendar
| When | What changes |
|---|---|
| **Jan 3, 2027** (and the week after) | Members, parties, leaders, committee chairs, House rules package (PAYGO, Gephardt rule), bloc assignments, the legislators dataset, Voteview's 120th Congress |
| Jan–Feb 2027 | Freshman pledge signings; ACS 120th-district tables (maybe Jan 7); CBO baseline; President's FY2028 budget |
| Feb–Mar 2027 | March 19 funding negotiations: SAPs, leadership statements, new roll calls. Debt-limit contact expected around Feb. |
| Through late 2027 | Debt-limit bargaining (X-date estimated for late 2027) |
| Ad hoc | Vacancies, special elections, party switches, filibuster changes, court-ordered maps |
| Annual | ACS (Sep and Dec), CMS files, DoD, VA and USDA geography reports, Voteview rescaling |
| After Nov 2028 | Nearly everything |

### 8.2 Can a weekly scout agent keep it current? Mostly yes, with a human gate on judgment
- **Mechanical changes** (opened as a PR, mergeable once tests pass):
  - member changes (diff of the legislators dataset)
  - new Voteview roll calls and scores
  - new House and Senate votes tagged to tracked programs
  - ATR signer diffs
  - new SAPs and CBO estimates (links only)
  - re-run model outputs, with a plain diff: "Senate verdict for the sample package moved from Toss-up to Lean no because …"
- **Judgment changes** (opened as a *separate* PR that **never auto-merges**):
  - proposed new or changed positions and commitments
  - each one has the quote, the link, an archive link, and a passing "quote appears in fetched page" check
  - a staleness report: positions older than 30 days on options under active negotiation
- **Limits:**
  - paywalled sources (Cook's full report, Punchbowl, Politico Pro) are off-limits;
  - `docs/02` notes cbo.gov blocks automated downloads, so expect bot walls;
  - LLMs misread hedged statements, so never let one infer a stance from tone;
  - "no public position" must remain the default.
- **Human cost:**
  - about 1–2 hours a week of review during active negotiations (Feb–Mar 2027 and the debt-limit run-up);
  - about an hour a month otherwise;
  - a day at the start of each Congress.

---

## 9. Neutrality safeguards (cross-cutting)

- **One method for both parties.**
  - Same bloc rules, stance scale, weights and evidence ladder.
  - Enforced by the symmetry test and published.
- **Quote, don't characterize.** No verbs like "attacked" and no adjectives like "extreme". Positions are dated quotes.
- **Coverage parity.** Publish counts of coded positions per party and evidence type. Where one side has more formal documents (for example the President's budget), say so rather than pad the other side with weaker evidence.
- **No campaign-finance or donor modeling.**
  - It's tempting as a predictor, but it invites a "bought" inference the game can't support neutrally.
  - It also leans on discontinued or restricted APIs.
- **Public data about public officials only.** No staff, no private individuals. Opinion data stays at state or district level.
- **The passable-frontier view is descriptive.** Its wording is "under these assumptions", and its assumptions are one click away.
- **Two-reviewer rule for every position**, with the second reviewer explicitly checking the mirror question.

---

## 10. Top 3, and the single biggest risk

**Top 3:**

1. **The path to law, a procedure engine (Proposal 3).**
   - The most accurate and least contestable layer.
   - It carries the central 2027 lesson: the President and the 60th senator, not the House, decide. Reconciliation avoids the filibuster but not the veto, and Social Security can't use it.
   - Medium effort; it pays off even if nothing else ships.
2. **"The table": sourced principal positions and commitments, combined into bloc verdicts (Proposals 2 + 4 + 1 + 9 at bloc level).**
   - Directly answers "show what Congress wants, what the president wants".
   - Produces "what would flip them" and the "how far can a passable deal go" view.
   - Every verdict traces to a dated quote.
3. **Member-level estimates for the Senate from analog votes, shown on the pivot line (Proposals 5 + 6), gated by replays (Proposal 10).**
   - Gives the "each member's likely vote" the user asked for where it is defensible: 100 members, most with records.
   - Honest bands and evidence badges.
   - The House stays at bloc level with count ranges until replays show member-level estimates beat the party baseline.

**Single biggest risk: the stance coding.**
- The per-actor, per-option stance coding is the input every other layer depends on. It requires judgment, and the President's and leaders' positions can shift within a week of negotiations.
- If a few prominent codings are wrong, stale or tilted, the game will look partisan *and* confidently wrong, which damages both neutrality and the claim to accuracy.
- Mitigations, in order of importance:
  - "no public position" as the default;
  - dated quotes on every chip;
  - the two-reviewer and mirror check;
  - the weekly scout's staleness report;
  - showing the evidence level openly so players can discount weak codings themselves.

---

## Sources consulted (Dec 24, 2026)

Political arithmetic:
- AP via 6abc, "Democrats clinch a historic House majority of at least 258 seats" (Nov 22, 2026): <https://6abc.com/story/democrats-clinch-historic-house-majority-least-258-seats-largest-1992/20070002/>
- Philadelphia Inquirer (Nov 22, 2026): <https://www.inquirer.com/politics/midterms-house-democrats-historic-majority-20261122.html>
- Senate filibuster debate: <https://cbsaustin.com/news/nation-world/senate-democrats-debate-about-filibuster-prior-to-taking-control-of-the-chamber-next-year-oregon-virginia-gop-maine-donald-trump-rrt>, <https://www.realclearpolitics.com/senate-races/articles/will-democrats-pull-the-plug-on-the-filibuster-2026-11-13>, <https://katv.com/news/connect-to-congress/democrats-weigh-risks-of-ending-filibuster-amid-pressure-to-deliver>
- `docs/02-fiscal-context-late-2026.md`: CR votes, OBBBA and Secure America Act tallies, the debt limit, the Dec 2026 farm bill

Roll-call and member data:
- Voteview data: <https://voteview.com/data>
- Voteview member votes help: <https://new-vanguard.voteview.com/articles/data_help_votes>
- Congress.gov API: <https://github.com/LibraryOfCongress/api.congress.gov>
- LoC on House roll-call votes in the API (Aug 2025): <https://blogs.loc.gov/law/2025/08/congress-gov-enhanced-access-to-house-roll-call-votes-is-now-available/>
- House Clerk votes: <https://clerk.house.gov/evs/2025/index.asp>
- Senate votes: <https://www.senate.gov/legislative/LIS/roll_call_lists/vote_menu_119_2.htm>
- `unitedstates/congress-legislators`: <https://github.com/unitedstates/congress-legislators>

Discontinued or restricted services:
- GovTrack ending bulk data and API: <https://congressionaldata.org/ending-govtracks-bulk-data-and-api/>
- ProPublica Congress API: <https://projects.propublica.org/api-docs/congress-api/>, <https://projects.propublica.org/represent/>
- OpenSecrets: <https://bellingcat.gitbook.io/toolkit/more/all-tools/opensecrets>, <https://groups.google.com/g/opensecrets-open-data/c/LN8enXEzeDc>

Districts and pledges:
- Cook PVI 2026: <https://www.cookpolitical.com/cook-pvi/2026-partisan-voting-index>, <https://www.cookpolitical.com/pvi-map-and-district-list>
- Census, 120th Congress districts: <https://www.census.gov/programs-surveys/decennial-census/about/rdo/congressional-districts.120th_Congress.html>
- Census tip sheet (Dec 11, 2026): <https://www.census.gov/newsroom/tip-sheets/2026/tp26-25.html>
- ATR pledge signers: <https://atr.org/2025-pledge-signers>

Historical tallies, fact-checked Dec 24, 2026:
- Confirmed: BCA 2011 (269–161, Aug 1; 74–26, Aug 2), ATRA (89–8 and 257–167, Jan 1, 2013), Cooper–LaTourette (failed 38–382, Mar 28, 2012), TCJA (224–201 and 51–48, Dec 20, 2017), skinny repeal (49–51, Jul 28, 2017), FRA (314–117, Clerk roll 243, May 31; 63–36, June 1, 2023), the Social Security Fairness Act (327–75, Nov 12; 76–20, Dec 21, 2024; [SSA legislative bulletin](https://www.ssa.gov/legislation/legis_bulletin_122324.html)), the House site-neutral bill H.R. 5378 (320–71, Dec 11, 2023), and OBBBA (51–50 with the VP's vote, Jul 1; 218–214, Jul 3, 2025).
- The BBA 2013 and 2018 entries carry no tallies here, so nothing to check.
- Still pull the member-level records from Voteview during the build.

Literature:
- Krehbiel, *Pivotal Politics* (1998)
- Poole and Rosenthal / Lewis et al., Voteview
- Cox and McCubbins, *Setting the Agenda* (2005)
- Canes-Wrone, Brady and Cogan, "Out of Step, Out of Office" (APSR, 2002)
