# Politics Layer: The Hill Insider's View

Owner: hill-insider (brainstorm). Research current as of **Thursday, December 24, 2026**. Companion to `vote-modeler.md` and `game-designer.md`. This doc proposes no code.

**What this doc is for.** The user wants the game to "show what Congress wants, what the president wants," maybe down to each member's likely vote, and to guide the player toward a bill that could pass. Where no bill can pass, the player should understand why. This doc covers how budget deals actually get made, what a simulator has to get right to be believed by people who have worked on them, and what to avoid.

**The short version.**
- In 2027, a fiscal law needs about five yeses: the Speaker, the Senate Majority Leader, enough Senate Republicans for cloture (which in practice means the Republican leader's tolerance), and the President. Individual members matter only at a few pivots.
- The vehicle (appropriations, debt limit, reconciliation, a freestanding bill) decides what can be in the bill before any politics starts.
- Both parties' stated 2027 priorities *add* to the deficit.
- The largest package with a plausible path in 2027 closes roughly a sixth of the FY2030 gap.

---

## 0. The board for 2027: facts the political layer rests on

| Fact | Value | Source / note |
|---|---|---|
| House, 120th Congress | **D 260, R 175** (after the Dec 12 Louisiana runoffs) | [Georgia Recorder via Cobb County Courier, Dec 15, 2026](https://cobbcountycourier.com/2026/12/incoming-us-house-majority-largest-for-democrats-in-more-than-3-decades/). Earlier count: 254–166 with 15 races open (Nov 10). The largest Democratic majority since the early 1990s. The last seats settled were MN-1 (a Democratic flip after a recount) and the two Louisiana runoffs (both Republican). Expected change: Rep. Kelly Morrison (D-MN) leaves the House when Gov.-elect Klobuchar appoints her to the Senate after Jan 4, leaving D 259 and one vacancy ([AP, Dec 21, 2026](https://www.news5cleveland.com/politics/congress/minnesota-gov-elect-klobuchar-appoints-democratic-us-rep-kelly-morrison-to-replace-her-in-senate)). |
| Senate, 120th Congress | **D 56 (54 Democrats + 2 independents who caucus with them), R 44** | [AP, Nov 18, 2026](https://www.cleveland19.com/2026/11/18/democrats-flipped-9-us-senate-seats-midterms-most-almost-70-years/?outputType=amp): "a 56-44 majority when the new Congress begins," after nine Republican-held seats flipped. The two independents (Sanders, King) were not on the ballot. `docs/02`'s "≥54" was an election-night count before Mississippi (called Nov 11, Hyde-Smith conceded) and Alaska (called Nov 17, certified Nov 23, Sullivan conceded Nov 24). No race is in a recount or court contest. Alaska's state criminal probe of the race closed Dec 16 with no charges; a federal DOJ investigation is still open ([AP, Dec 16, 2026](https://www.wfsb.com/2026/12/16/alaska-officials-close-investigation-into-us-senate-race-find-no-criminal-laws-broken/?outputType=amp)). January seat changes that keep the party split: Klobuchar (D-MN) becomes governor Jan 4 and appoints Rep. Kelly Morrison (D); Blackburn (R-TN) becomes governor in mid-January and appoints her successor. Confirm against Senate.gov after Jan 3. |
| House leaders | Speaker: Hakeem Jeffries (expected Jan 3). Minority Leader: **Jim Jordan** (beat Steve Scalise 106–73, Nov 10). Minority Whip: Tom Emmer. | [Roll Call, Nov 10, 2026](https://www.rollcall.com/2026/11/10/new-minority-leader-for-house-gop-120th); [ABC/GMA](https://www.goodmorningamerica.com/news/story/house-republicans-elect-jim-jordan-minority-leader-congress-138016685). Mike Johnson did not run for minority leader. |
| Senate leaders | Majority Leader: Chuck Schumer (re-elected leader by the Democratic caucus on Dec 1 over Chris Van Hollen; [Roll Call, Dec 1, 2026](https://rollcall.com/2026/12/01/schumer-to-return-as-majority-leader-overcoming-van-hollen-challenge)). Minority Leader: **John Thune** (re-elected by acclamation). | Same sources. |
| Appropriations | House chair: Rosa DeLauro. Senate chair and both ranking members: **confirm after January organizing.** | `docs/02` §1.3 |
| White House negotiators | OMB Director Russ Vought; Treasury Secretary Scott Bessent | [Breaking Defense, Dec 5, 2026](https://breakingdefense.com/2026/12/omb-chief-still-wants-1-5t-for-defense-but-dems-signal-thats-not-realistic/); [Briefs, Sep 8, 2026](https://www.briefs.co/news/treasury-eyes-deficit-plan-in-lame-duck-window-if-democrats/) |
| House Democratic blocs (approx.; memberships overlap) | Progressive Caucus **~105**; New Democrat Coalition **~150** (114 now, ~39 expected to join); Blue Dogs **~23** (~10 now, ~14 joining, Jared Golden leaving); Problem Solvers **49** bipartisan (pre-election count) | [Colorado Politics, Nov 5, 2026](https://www.coloradopolitics.com/2026/11/05/heres-the-caucus-breakdown-of-democrats-new-house-majority/). Recount in January. |
| Anti-tax pledge | ATR counted **194 House and 43 Senate** signers in mid-2026, *before* the midterm losses | [ATR](https://atr.org/atr-commends-pledge-signers-in-ca-ia-mt-nj-nm-and-sd-ahead-of-june-2-primary/). Recount for the 120th. |

**The thresholds that follow from these numbers** (assuming full membership):

| Gate | Votes needed | What it means in 2027 |
|---|---|---|
| House passage | 218 | Democrats can lose 42 of their own on a party-line vote. A bill can also pass with *most Republicans and a minority of Democrats*, if the Speaker lets it reach the floor. |
| Senate cloture | 60 | All 56 Democrats plus at least 4 Republicans. More are needed for each Democrat who defects. |
| Senate passage / budget resolution / reconciliation | 51 | VP Vance (R) breaks ties, so Democrats can lose 5 votes, not 6. |
| Veto override | ~290 House, 67 Senate | Needs 30+ House and 11+ Senate Republicans. It happened once in Trump's first term (the FY2021 NDAA: House 322–87 on Dec 28, 2020, Senate 81–13 on Jan 1, 2021; [USNI News, Jan 1, 2021](https://news.usni.org/2021/01/01/congress-overrides-trump-defense-bill-veto)) and once so far in his second (the second Epstein files bill: House 415–5, Senate 98–1, Dec 17, 2026; [AP, Dec 18, 2026](https://abc13.com/story/how-congress-overrode-trumps-veto-bill-release-more-files-jeffrey-epstein/20175017/)). Never on a tax or deficit bill. |

**Leaders' stated priorities, late 2026:**
- **Democratic leaders.** Jeffries released a 15-point agenda on Dec 18. Its headline items: reverse the 2025 law's Medicaid cuts, reinstate the ACA premium tax credits, repeal the President's tariffs, end the Iran war, and repeal the SNAP cuts. It also includes a $35 insulin cap, a larger child tax credit, clawing back ICE funding, adding dental, hearing and vision to Medicare and lowering its eligibility age, and ending the expedited process for rescission packages. The AP write-up does not mention deficits or taxes on high earners ([AZFamily/AP, Dec 18, 2026](https://www.azfamily.com/2026/12/18/democratic-leader-jeffries-unveils-agenda-first-100-hours-new-congress/?outputType=amp)). Schumer's agenda centers on affordability, AI regulation and "constraints on Trump."
- **The White House.** Vought (Dec 5): a $1.5T defense budget "is possible"; reconciliation is "off the table" as a strategy for Republicans to pass bills on their own; FY2027 is unlikely to be settled before 2027. He has also said the White House will pursue spending cuts through regulation and may work with Democrats on prescription-drug prices ([BizPacReview, Dec 11](https://www.bizpacreview.com/2026/12/11/trump-budget-chief-vows-to-keep-cutting-spending-even-after-democrats-take-congress-1670895/), via search summary). Bessent (Sep 8) said he and Vought were drafting a "fiscal consolidation" plan to rush through the lame duck if Democrats won. He gave no contents, and I found no sign it was sent.
- **The President's own long-standing commitment:** no cuts to Social Security or Medicare benefits ("not one penny"), reaffirmed repeatedly in 2025 ([PolitiFact tracker](https://politifact.com/truth-o-meter/promises/maga-meter-tracking-donald-trumps-2024-promises/promise/387502/leave-social-security-and-medicare-unchanged/article/387505/); [GMA, Aug 2025](https://www.goodmorningamerica.com/news/story/trump-pledges-protect-social-security-amid-cost-cutting-124590567)).
- **Gaps:** I found no stated 2027 fiscal priorities from Thune or Jordan. Fill these in before anything ships.

---

## 1. Who actually decides, and when individuals matter

| Actor | Formal power | Leverage in 2027 | When individual members matter |
|---|---|---|---|
| **The President** (Vought, Bessent) | Veto; agenda; executive spending control (apportionment, rescission requests, regulation) | **The binding constraint on every law in 2027–28.** Also the actor who most needs a debt-limit increase. | n/a. One person, but read his signals from formal documents (budget requests, Statements of Administration Policy), not rally remarks. |
| **Speaker Jeffries** | Floor control; Rules Committee; conference negotiators | Decides what reaches the floor, and whether a bill may pass with mostly Republican votes. | Rarely, given the 260-seat majority. Blocs matter: a revolt of ~43+ Democrats (most of the Progressive Caucus, or the Blue Dogs plus many New Dems) sinks a party-line bill. |
| **Leader Schumer** | Senate floor; filling the amendment tree | Schedules cloture votes; must hold 56 Democrats. | Individual Democrats matter on reconciliation (he can lose only 5). |
| **Leader Thune** | Organizes the Republican minority | **Decides in practice whether 4–15 Republicans supply cloture.** Senate Republicans also sustain vetoes. | **Yes, here.** The 4th through 10th Republican votes for cloture are the most pivotal individuals in the 2027 Congress. |
| **Leader Jordan** | Organizes the House minority | Low on the floor (not needed for passage). Real leverage: sustaining vetoes (needs 146 of 175) and signaling the President. | Only on veto overrides. |
| **Appropriators** (the "four corners") | Write the 12 bills | Settle the actual discretionary numbers once a topline exists. Senate appropriators of both parties have been the most deal-oriented actors (Collins–Murray CR, 90–6, Aug 2026). | Committee leaders, not rank and file. |
| **Blocs** (Progressive Caucus, New Dems, Blue Dogs, Problem Solvers, Freedom Caucus, Senate defense hawks, SALT-state members of both parties) | None formally | Set the outer bounds that leaders can't cross without losing their own floor. | They act as blocs. Leaders negotiate with bloc chairs, not 260 individuals. |

**Party discipline versus individual preference.** Every major fiscal law since 1990 was either party-line or negotiated by leaders. Party-line: 1993, 2017, 2021 (ARP), 2022 (IRA), 2025 (OBBBA), 2026 (Secure America Act, House 214–212). Leader-negotiated: 1990 summit, 1997, 2011 Budget Control Act, 2012 fiscal cliff (Biden–McConnell), 2013 Ryan–Murray, 2023 Fiscal Responsibility Act (McCarthy's and Biden's teams). Once a leader-level deal was announced, members largely followed: the FRA passed 314–117, and the 2012 fiscal-cliff law passed the Senate 89–8. Individual preferences decide outcomes only when margins are razor-thin (1993: 218–216 and 51–50) or when a bloc revolts against its own leaders (the 1990 summit agreement failed 179–254 before a revised version passed). In 2027 the House margin is wide. The individuals who matter are a handful of Senate Republicans, plus Senate Democrats if the vehicle is reconciliation.

---

## 2. Proposals and principles

### P1. Gates, not 535 votes

**What it means for the game.** The game judges a package at a short sequence of gates, each controlled by a principal or a bloc, and shows the result as a strip of gates with a reason at each one:

1. **House floor:** will the Speaker bring it up?
2. **House passage:** 218 votes.
3. **Senate cloture:** 60 votes, so 4 or more Republicans.
4. **Senate passage:** 51 votes.
5. **President:** signs or vetoes.
6. **Override:** shown, but almost always closed.

Example strip: "House: has a path · Senate cloture: needs Republican votes for X · President: stated opposition to Y." Member data is used for two things only: to size the blocs, and to build a "cloture pool," the Senate Republicans who voted for recent bipartisan fiscal bills. It is never used to predict named members' votes.

**Realism rationale.**
- The President's signature and Senate cloture are where 2027 bills live or die. A 260-seat House majority makes the House the easiest gate for a Democratic bill.
- For a bill the President supports, the House gate flips: a Trump-backed deal could pass the House with most of the 175 Republicans and 40–50 Democrats. Whether that happens is the Speaker's choice of what reaches the floor, not a vote count. The 2013 fiscal-cliff law is the precedent: Speaker Boehner let it pass with 85 Republicans and 172 Democrats while most of his own conference voted no.
- Veto overrides are real but rare, on broadly bipartisan bills (the FY2021 NDAA; the Dec 2026 Epstein files bill), and unheard of on tax or deficit bills.

**Data and judgment needed.**
- Seat counts and thresholds: from the Clerk and Senate.gov after Jan 3. Refresh on every vacancy or special election.
- Cloture pool: revealed votes on recent bipartisan fiscal bills (the Dec 11 CR, 82–14; the Aug 8 Collins–Murray CR, 90–6; the 2023 FRA, 63–36). Many senators changed in the midterms, so rebuild it in January and refresh after each major fiscal roll call.
- Rule for the Speaker's floor decision: judgment, stated openly ("leadership brings up a bill when most of its caucus supports it or a deadline forces it").

**Neutrality risks.** The thresholds are neutral. Choosing who belongs in the cloture pool is not. Build it only from recorded votes, never from ideology labels, and don't publish it as a list of "persuadable" senators.

**Effort:** M.

---

### P2. Pick the vehicle first, because the vehicle sets the menu

**What it means for the game.** The player chooses (or the game infers) which bill the package rides on, and each option is tagged with the vehicles it can legally ride:

| Vehicle | What can ride | Votes | Notes for 2027 |
|---|---|---|---|
| **March 19 full-year appropriations or CR** | Discretionary only: defense and nondefense toplines (d1–d5, o1–o3, i1), pay-raise levels | 60 + signature | Sets **FY2027 only**. Out-year discretionary savings in FY2030 or FY2036 need a separate statutory caps law. "CHIMPs" (changes in mandatory programs) are the usual way appropriators claim offsets, and often save little. |
| **Statutory discretionary caps** (usually attached to the debt limit) | Multi-year discretionary limits | 60 + signature | Since 2011, binding caps have lasted about two years before being renegotiated (see P6). |
| **Debt-limit bill** | Anything germane by agreement | 60 + signature | The **forcing event of 2027** (X-date about Aug–Dec 2027, `docs/02` §1.5). Unusually, the party holding Congress is not the President's party, and it is the President who most needs the increase (P7). |
| **Democratic budget resolution + reconciliation** | Taxes and mandatory spending | 51 (Democrats can lose 5) + signature | **No Social Security changes** (Congressional Budget Act §310(g) and the Byrd rule, §313(b)(1)(F)). This is widely read to cover the OASDI payroll tax as well, so s1–s3 likely can't ride; confirm with CRS. Provisions must be budgetary, and deficit increases beyond the window are barred unless offset. Reconciliation bypasses the filibuster, **not the veto**: it is a messaging vehicle unless the President has agreed in advance. |
| **Freestanding bipartisan bill** (health package, extenders, a fiscal-commission bill) | Anything | 60 + signature | The likely home of the bipartisan health savings (h8, h9). |
| **The end-2028 expiration package** | Taxes (the 2025 law's temporary provisions) | 60 or reconciliation + signature | Outside 2027, but the biggest revenue moment of this Congress (P7). |

**Realism rationale.**
- The Byrd rule shaped the 2017 tax law's expirations and stripped the minimum wage from the 2021 ARP.
- The Social Security exclusion has applied since 1990.
- `docs/02` §1.4 already notes that shutdowns are averted only by appropriations or CRs. The game should hold every option to the same discipline, for instance by never letting a player "pass" a payroll-tax change in a reconciliation bill or a tax increase in a CR.

**Data and judgment needed.** A one-time tagging pass by someone fluent in budget process, reviewed by the fact-checker. Procedural rules change rarely: re-check when a budget resolution is adopted, when the House rules package passes in January (Jeffries' package would end the expedited rescissions process), or after a new parliamentarian ruling.

**Neutrality risks.** Low. The risk is narrative: don't imply that Democrats "could just use reconciliation" or that one side is "blocking." Both parties have used reconciliation for party-line fiscal laws, and both have filibustered.

**Effort:** S for the tags; M for a vehicle-selection step in the UI.

---

### P3. The negotiating table: each principal's asks and red lines, sourced and dated

**What it means for the game.** A panel lists each principal and bloc with three columns: **Wants**, **Won't accept**, and **Could trade**. Every entry is labeled **Stated** (a quote, a date and a link) or **Inferred** (staff judgment with a one-line rationale). Starting rows, as of December 2026:

| Principal | Wants | Won't accept | Could trade | Basis |
|---|---|---|---|---|
| **President** (Trump; Vought, Bessent) | Defense near $1.5T; tariffs kept; Golden Dome; nondefense cuts (FY2027 request −16%); a debt-limit increase | Social Security/Medicare benefit cuts (stated, repeatedly); income-tax rate increases (inferred from the 2025 law, branded by Republicans the "Working Families Tax Cut," and the party's pledge) | Drug prices (Vought, Dec 2026); carried interest (the President has called for ending its tax treatment several times, most recently in Feb and May 2025, though the 2025 law left it unchanged; [Bloomberg, Feb 6, 2025](https://www.bloomberg.com/news/articles/2025-02-06/trump-will-seek-to-end-carried-interest-expand-salt-in-tax-bill); [Fortune, May 23, 2025](https://fortune.com/2025/05/23/president-trump-tax-bill-carried-interest-private-equity-hedge-funds-venture-capital-house-senate/); I found no 2026 statement); on May 9, 2025 he posted that "Republicans should probably not do it, but I'm OK if they do!!!" about a higher rate on top earners, after urging Speaker Johnson to add a bracket for top earners ([CNBC, May 9, 2025](https://www.nbcsandiego.com/news/business/money-report/trump-backs-tax-hike-on-the-rich-but-says-gop-probably-shouldnt-do-it/3822336)) | Stated and inferred |
| **Democratic leaders** (Jeffries, Schumer) | Reverse the 2025 Medicaid and SNAP cuts; restore ACA credits; repeal tariffs; restrict Iran-war funding; claw back ICE money; limit rescissions | Social Security/Medicare benefit cuts (long-standing, stated); further Medicaid cuts (stated by implication of the agenda) | Revenue from high earners and corporations (inferred from past platforms; **not** in the Dec 18 agenda); defense munitions money in exchange for Iran restrictions (Gallego, Dec 5) | Stated and inferred |
| **House Republicans** (Jordan) | Unknown for 2027 (**fill in**) | Tax increases (pledge, inferred) | Little floor leverage; their weight is sustaining vetoes | Inferred |
| **Senate Republicans** (Thune) | Defense topline (hawks); regular-order appropriations (appropriators) | Tax increases (pledge, inferred); defense cuts | Supplies the cloture votes on bipartisan deals | Inferred from 2026 votes |
| **Progressive Caucus** (~105) | Health, SNAP and child-credit expansions; taxes on high incomes | Benefit cuts; nondefense cuts | Enough members to sink a party-line bill | Inferred |
| **New Dems / Blue Dogs** (~150 / ~23) | Fiscal-responsibility framing; bipartisanship | Broad middle-class tax increases (inferred) | Pay-fors; commission-style process | Inferred |
| **SALT-state members** (both parties) | A higher SALT cap | Limits on itemized deductions (r13, r14) | — | Inferred |

**Realism rationale.** Real negotiations start from public red lines and opening bids:
- Bush's "read my lips" (1988), later broken in 1990
- Boehner's 2011 "dollar-for-dollar" rule for debt-limit increases
- Obama's "balanced approach"
- McCarthy's 2023 Limit, Save, Grow Act as the opening bid
- Both McCarthy and Biden taking Social Security and Medicare off the table at the start of 2023

The formal signal of a veto threat is OMB's **Statement of Administration Policy** ("the President's advisors would recommend he veto"). It is the most defensible source for the President's column.

**Data and judgment needed.**
- Sources: SAPs, the President's FY2028 budget (due about February 2027), a Democratic budget resolution if one is adopted, leadership and caucus letters, and floor statements.
- **Refresh:** at every forcing event and weekly during live negotiations. Every cell carries `asOf`, matching the architecture's `context.json` pattern (`docs/05`).

**Neutrality risks: high.** Mitigations:
- Use each side's own framing for its *reason* ("Republicans say higher rates slow growth and break a promise to voters"; "Democrats say benefit cuts break a promise to retirees who paid in").
- Give each side equal depth and an equal number of rows.
- Never juxtapose past and present positions to imply hypocrisy.
- Label inference visibly, and have the fact-checker review the table from each side's point of view.

**Effort:** M, and ongoing.

---

### P4. Plausibility ratings with reasons, not vote tallies

**What it means for the game.**
- For any package, show a four-step rating at each gate and overall: **Has a path · Needs a trade · Long shot · No path in 2027**.
- Show the two or three binding reasons and the closest historical analogy ("Like 1990: this needs the President to accept tax increases his party pledged against").
- Show **what would move it** ("Adding ACA credits raises House Democratic support but widens the gap by $38B; the President's stated position on Social Security still blocks it").
- Bloc arrows are fine (likely yes / split / likely no). **Never show a numeric tally** ("Yeas 231"), and never a named member's predicted vote.

**Realism rationale.** Insiders' own counts miss:
- the 1990 summit deal (failed 179–254)
- TARP (failed 205–228 on Sept 29, 2008, then passed four days later)
- the 2011 Obama–Boehner bargain (collapsed over revenue)
- Simpson–Bowles (11 of 18 commissioners voted for its plan; 14 were needed)

Before a deal is cut, whip counts mean little because leaders change the bill to win votes. The honest unit is "is there a path, and what is it?" That is also what the user asked for: guidance toward a passable bill, and an explanation where none exists.

**Data and judgment needed.** A published rule table (option stance × principal → gate outcome) built from P3 and P9 and calibrated by P10. It is refreshed whenever P3 is.

**Neutrality risks.** The rules must be **symmetric**: as strict about tax increases (the President and congressional Republicans) as about benefit cuts (Democrats and the President). Publish the rules behind a "Why this rating?" link so a player of either party can audit them.

**Effort:** M.

---

### P5. Packages, not menus: pairing, sweeteners and the "both sides must win" test

**What it means for the game.**
1. Add the **asks** each side needs before it votes yes. Many already exist as "Choices that add to the deficit": x1–x3 and x6 for Democrats, x4 and x5 for the President. Add a few more: a smaller defense or munitions increase, Iran-war costs, a nondefense "parity" increase, and the child tax credit. Picking an ask raises one principal's support and widens the gap, so the player feels the trade directly.
2. Add a **win-win readout** next to the tax/spending split: does each side have a headline it can sell?
3. Add a **pay-for check**: are the sweeteners offset?

**Realism rationale.** Every bipartisan deficit deal paired the two sides' priorities:

| Deal | What was paired |
|---|---|
| 1997 | Medicare savings with Republican tax cuts (capital gains, the child credit) and the Democrats' new CHIP |
| 2012 | Higher top rates with permanent extension of most of the 2001/2003 cuts |
| 2013–2019 caps deals | Equal defense and nondefense relief ("parity") |
| 2023 FRA | Caps, SNAP work rules and an IRS rescission for Republicans; ACA and IRA programs left untouched for Democrats |

The 2027 board leans the same way. In the game's own numbers, the Democratic agenda items (x1 + x2 + x3 + x6) cost about **$259B in FY2030**, and the President's (x4 + x5) about **$539B** (recomputed from `data/facts/options.json`, Dec 24). Both parties' stated priorities widen the gap, and the game should show this.

**Data and judgment needed.** CBO costs for each sweetener, and which principal values it (from P3). Refresh with each new CBO score.

**Neutrality risks.** Present both sides' sweeteners in the same format and tone. Avoid "giveaway" and "pork."

**Effort:** M.

---

### P6. Durability: phase-ins, triggers, sequesters and gimmicks

**What it means for the game.**
- Tag each option by how its savings are enforced: **permanent law** (tax rates, benefit formulas), **multi-year caps**, **one-year appropriations**, or **contingent on a trigger**.
- Keep CBO's score as the headline number, and add a "track record" note. Examples: discretionary caps were raised every time they bound (2013, 2015, 2018 and 2019 under the BCA). The Medicare 2% sequester has been extended repeatedly as a pay-for, most recently into FY2033 by H.R. 1520 (`docs/02` §1.1). The 1983 retirement-age increase has held for 40 years.
- Offer **triggers and commissions** as cards the player can play. History: the 2011 supercommittee failed, the sequester hit in 2013, and later deals softened it.
- Flag gimmicks: savings placed in years 9–10 (like h16's FY2036-only value), CHIMPs, timing shifts, and scored "program integrity" savings.

**Realism rationale.** A budget staffer discounts out-year discretionary savings and back-loaded pay-fors on sight. More precedents:
- Gramm–Rudman's deficit targets were missed and rewritten in 1987.
- Statutory PAYGO sequesters have been waived every time, most recently in the December 2026 CR.

A game that treats a 10-year freeze as being as solid as a tax-rate change will lose that audience.

**Data and judgment needed.** A one-time classification per option, plus a static set of history notes. Refresh rarely.

**Neutrality risks.** The discount must apply to *every* kind of fragile savings. That includes caps (often favored by Republicans), IRS-enforcement revenue (often favored by Democrats, with uncertain scoring), and tariff revenue that depends on pending court rulings and on future presidents (favored by the President). Never discount only one side's tools.

**Effort:** S–M.

---

### P7. A forcing-event calendar: "not now" is not "never"

**What it means for the game.** A timeline of the deadlines that create leverage, with each option tagged to its natural window:

| Window | What it forces | Options it unlocks |
|---|---|---|
| **Mar 19, 2027**: CR expires | FY2027 discretionary levels | d-, o-, i-toplines (FY2027 only) |
| **Aug–Dec 2027**: debt-limit X-date | Anything both sides agree to attach | Caps; a health title; a commission |
| **Oct 1, 2027**: FY2028; SNAP state cost-share starts | Appropriations; farm-bill fixes | — |
| **FY2028**: Highway Trust Fund runs dry | Transportation revenue | r19 (gas tax) or EV fees |
| **Dec 31, 2028**: the 2025 law's temporary individual provisions expire (tips, overtime, senior and car-loan deductions) | **A 2012-style cliff in the 120th Congress's post-election lame duck** | Revenue; x4 |
| **Jan 20, 2029**: new President | Agenda reset | Everything |
| **End of 2029**: SALT cap returns from $40K to $10K; Secure America ICE/CBP money ends | Tax and immigration funding | r13/r14; x4 |
| **Late 2032 / 2033**: Social Security OASI depletion (~22% cut) and Medicare HI depletion (Trustees) | **Social Security and Medicare solvency** | s1–s11, h6, h14 |

The player can **park** options in a later window. The end screen then says something like: "Pieces of this plan have a plausible path: $X in 2027, $Y in the 2028 expiration deal, $Z as Social Security nears depletion."

**Realism rationale.** Big deals almost always happened at forcing events:

| Year | Forcing event |
|---|---|
| 1983 | Social Security checks were months from being delayed |
| 1990 | A Gramm–Rudman sequester was looming |
| 2011 and 2023 | The debt-limit X-date |
| 2012 | Expiring tax cuts |

The 2012 fiscal cliff also showed how expirations change revenue politics. The final vote came after the rates had legally expired, so members could describe it as a tax cut relative to current law. 2027 has only two forcing events, appropriations and the debt limit, and historically those produce **discretionary-only** deals.

One technical point the game must get right. Its baseline is current law, so the 2028–29 expirations are *already counted* as revenue. The 2028 "cliff" is therefore a threat to the baseline (extending the provisions costs money, x4), not a source of new savings.

**Data and judgment needed.** Dates from statute, CBO and the Trustees. Refresh at each CBO baseline (the next is expected about February 2027), each Trustees report, and Treasury's X-date estimates (monthly as the date nears).

**Neutrality risks.** Low. Describe the post-depletion benefit reduction as what current law does, not as "inevitable," and present revenue fixes and benefit fixes as equally available choices.

**Effort:** S.

---

### P8. Cover and blame-sharing as an explicit mechanic

**What it means for the game.** Some options need **cover** before a principal can accept them. The game models five sources of cover:
1. **The President goes first.** Bush's June 26, 1990 statement accepting "tax revenue increases."
2. **A bipartisan commission with a guaranteed vote.** It worked in 1983 (Greenspan), and failed in 2010, when Simpson–Bowles had no fast-track vote and no presidential embrace.
3. **Expiration framing.** The 2012 fiscal cliff.
4. **Mutual pain.** Both sides' third rails touched in roughly equal measure, as in 1990, which paired taxes with Medicare savings.
5. **Long phase-ins** that spare current beneficiaries. The 1983 retirement-age increase.

The player can add **process cards** that score $0 but raise the plausibility of later windows. Example: "Create a fiscal commission with an up-or-down vote after the 2028 election." A version of this is a live proposal: Rep. Scott Peters' Fiscal Commission Act.

**Realism rationale.** Politicians are rational to demand cover:
- Bush's broken pledge was used against him in 1992.
- Democrats' 1993 tax votes were used against them in 1994.
- Bush's 2005 Social Security plan, which had no bipartisan cover, never got a vote.

A game that lets one party absorb all the pain while the other watches is not modeling Congress.

**Data and judgment needed.** Judgment, anchored to the historical analogies. Static.

**Neutrality risks.** Commissions have critics on both sides. Retirement-security advocates fear they're a vehicle for benefit cuts; anti-tax advocates fear they're a vehicle for tax increases; others see an end run around regular order. Present all three views alongside the supporters' case that a commission enforces action.

**Effort:** M.

---

### P9. A third-rail map per option (hard no vs. soft no)

**What it means for the game.** Each option gets a stance per principal: **Hard no** (publicly committed against), **Soft no** (can be bought with sweeteners or cover), **Tradeable**, or **Wants**. A hard no from the President or a majority leader closes that gate. Starting map, which is my judgment for team review:

| Options | President | Democratic leaders | Others | Read |
|---|---|---|---|---|
| Social Security benefits (s4, s5, s7, s8, s10, s11); Medicare beneficiary costs (h6, h14) | Hard no (stated) | Hard no (stated) | AARP and allied groups | **No path in 2027**, whatever individual members prefer. Both ends of the deal oppose them. |
| Medicaid cuts (h1, h2, h4, h5); nondefense cuts (o1, o3) | Wants (o1); tradeable (Medicaid) | Hard no (agenda reverses the 2025 cuts) | Governors of both parties (Medicaid) | No path while Democrats hold the floor |
| Nondefense freeze (o2); smaller federal pay raises (o7) | Wants | Soft no to hard no | Federal unions | Long shot |
| Defense cuts (d1, d2); Golden Dome (d3); battleship swap (d4) | Hard no (d1, d2, d3); likely no on d4, his announced program (he unveiled the "Trump-class" battleship on Dec 22, 2025; [NPR](https://www.npr.org/2025/12/22/g-s1-103408/trump-navy-battleship-golden-fleet)) | Wants some defense restraint | Senate defense hawks; defense-district Democrats | Long shot; the Iran war works against cuts |
| F-22 retirement (d5) | Tradeable | Tradeable | Congress has blocked past retirements | Needs a trade |
| Income, corporate and payroll taxes; VAT; carbon tax; expensing repeal (r1, r2, r4, r5, r10, r11, r15–r18, s1–s3, r21) | Hard no (inferred) | Want the high-earner and corporate items (r2, r5, r10/r11, s1–s3); soft no on broad-based ones (r1, r15/16, r18) | ~200+ pledge signers (pre-midterm count) | No path in 2027 except perhaps a small high-end piece the President has signaled openness to |
| Carried interest (r7) | Tradeable to wants (called for ending it in 2025; see P3) | Wants | Private-equity industry | **One of the few revenue items with a path** |
| Tariffs (t1–t3) | Wants | Hard no (agenda: repeal) | Importers; farm states | The President's preferred revenue, and Democrats' target for repeal |
| Itemized deductions (r13, r14) | Soft no | Split: SALT-state Democrats oppose | SALT-state members of both parties | Long shot |
| Medicare provider and plan payments (h8, h9, h12, h13, h15, h16) | Tradeable | Tradeable to wants | Hospitals; MA insurers; many Republicans defend MA | **Most plausible savings** (bipartisan precedent: a narrow site-neutral provision passed the House 320–71 on Dec 11, 2023, in H.R. 5378) |
| Farm subsidies (o4); veterans' disability means test (o5) | Soft no | Soft no | Farm-state and veterans' coalitions in both parties | No path |
| Gas tax (r19) | Soft no | Soft no | Its forcing event is HTF insolvency in FY2028 | Long shot until 2028 |

**Realism rationale.** This is where deals die: 1990 (the pledge), 2011 (revenue), 2005 (Social Security). The table also surfaces the key 2027 fact for players: **the usual bipartisan "entitlement reform" coalition barely exists right now, because the Republican President opposes Social Security and Medicare benefit cuts as firmly as Democratic leaders do.** The two sides' preferred revenue sources (tariffs vs. high-end income and corporate taxes) don't overlap either.

**Data and judgment needed.** Initial tags by judgment, validated against P3 sources. Refresh with P3.

**Neutrality risks.** Tags describe *positions*, not merit. Use neutral colors, not red/green or "good/bad." Every hard no links to the statement behind it, and inferred ones say so.

**Effort:** S.

---

### P10. Backtest on history, and make "nothing passes" a real outcome

**What it means for the game.**
1. Before shipping, run historical packages through the plausibility rules:
   - 1990, both the failed first summit deal and the revised law
   - 1993
   - 1997
   - Simpson–Bowles in 2010 (failed)
   - the 2011 grand bargain (failed) and the Budget Control Act (passed)
   - the 2012 fiscal-cliff law
   - Ryan–Murray in 2013
   - the 2023 FRA

   If the rules can't reproduce these outcomes, the rules are wrong.
2. Show a "history" panel: "Your package most resembles ___; here's what happened."
3. **The status quo is an outcome:** a full-year CR at FY2026 rates, plus a last-minute debt-limit increase with little attached. A player who can't build a passable bill should see that realistic default, not a "game over."

**Realism rationale.**
- CRs are the norm. The last year Congress enacted all regular appropriations on time was FY1997.
- In 2025–26 the default was worse: three funding lapses in 15 months (`docs/02` §1.2).
- Backtesting is the only way to show a skeptical player that the ratings come from a method, not opinion.

**Data and judgment needed.** Historical deal parameters (CBO and CRS; static), encoded with the same stance tags as P9.

**Neutrality risks.** Pick cases across presidents of both parties (Reagan, Bush, Clinton, Obama, Biden, Trump) and across styles (party-line and bipartisan). Cite each outcome, and keep commentary on whether the deal was "good" out of it.

**Effort:** M–L.

---

## 3. Common errors amateur simulators make

1. **Modeling 535 independent voters.** Ideology scores (such as DW-NOMINATE) predict party-line votes well and deal votes poorly, because agenda control and the President decide what gets a vote at all.
2. **Adding up the popularity of provisions.** Packages aren't additive. One poison pill sinks ten popular items, and an unpopular item can pass inside a must-pass bill.
3. **Ignoring procedure.** Examples: Social Security in reconciliation; taxes in a CR; assuming 51 votes suffice; forgetting that the VP breaks ties *for the Republicans* in 2027.
4. **Treating CBO's 10-year number as certain**, and double-counting overlapping options (`docs/02` §5 lists the overlaps).
5. **Reading polls as votes.** "Tax the rich" polls well, and the pledge still binds. Benefit cuts poll badly, and so do middle-class payroll-tax increases.
6. **False precision.** Showing "Passes 61–39" is wrong in a checkable way almost every time.
7. **Treating the President as one vote.** He sets the agenda in negotiations, holds the veto, leads his party, and controls apportionment and rescission requests.
8. **Ignoring timing.** The same option can be dead in March 2027 and plausible in December 2028 (P7).
9. **Leaving out the sweeteners.** In 2027, both sides' price of admission costs money (P5).
10. **Editorializing through vocabulary.** Use neutral terms:

| Avoid (coded) | Use |
|---|---|
| "entitlements" / "earned benefits" | "Social Security and Medicare benefits" |
| "loopholes" / "tax incentives" | "tax breaks" (CBO: "tax expenditures") |
| "tax relief" / "tax giveaways" | "tax cuts" |
| "Working Families Tax Cut" / "Big Ugly Bill" | "the 2025 reconciliation law (OBBBA)" |
| "hostage-taking" / "leverage" (debt limit) | "conditions attached to the debt limit" |
| "reform" / "slash" | describe the mechanism ("cap federal payments per enrollee") |

On the debt limit specifically: in 2011 and 2023 Republicans argued it is a legitimate moment to force a fiscal negotiation, and Democrats argued the government's credit shouldn't be bargained over. In 2027 the roles may reverse. Present both arguments, and don't frame either side as inconsistent.

---

## 4. Reality check: the largest package that could plausibly pass in 2027

**Headline: about $100–150B a year by FY2030, at best (roughly 13–19% of the $790B gap, very roughly $1T over 10 years). The central case is closer to $25–75B net once the sweeteners needed to pass it are counted. A package that closes the full gap has no path in 2027.**

**Scale against history.** Checked Dec 24, 2026 against CRS and CBO: CRS R42013 (Nov 2011), Table A-2, which excludes debt service; CRS RS22098 (Dec 2006), Table 2; CBO's May 30, 2023 FRA estimate, Table 1; and the CBO/JCT-based ATRA figures. Percentages for 1997 and 2023 are my arithmetic on those dollar figures.

| Law | Annual savings at full effect (approx. % of GDP) | How it passed |
|---|---|---|
| 1990 OBRA | ~1.8% in year 5 (1.3% five-year average; CRS R42013) | Summit; the President accepted tax increases; first version failed; taxes + Medicare + caps + PAYGO |
| 1993 OBRA | ~1.4% in year 5 (1.0% five-year average; CRS R42013) | Party-line, unified government, 218–216 and 51–50 |
| 1997 BBA (net of its tax cuts) | ~0.8–0.9% in year 5, ~0.25% averaged over five years ($91B in FY2002 and $118B over FY1998–2002, BBA plus the Taxpayer Relief Act; CRS RS22098) | Divided government; each side got a priority (CHIP / capital-gains cut) |
| 2011 BCA (caps + sequester) | ~1.1% in year 5 (0.8% five-year average; CRS R42013, counting the $1.2T automatic cuts) | Debt-limit X-date; discretionary only |
| 2012 fiscal-cliff law (vs. extending everything) | ~0.3% (about $630B of non-interest savings over 2013–2022 against the policies in place on Dec 31, 2012, per CBO and JCT as reported by the [White House, Jan 1, 2013](https://obamawhitehouse.archives.gov/blog/2013/01/01/american-taxpayer-relief-act-reduces-deficits-737-billion); CRS R42884: "modestly reduced the deficit" on that basis) | Expiration framing |
| 2023 FRA (if caps had continued) | ~0.4–0.5% (CBO: $141B in FY2028 and $160B in FY2033 before interest; $1.5T over 2023–2033 with interest) | Debt-limit X-date; two years of caps |
| **2027 target: FY2030 / FY2036** | **2.1% / 2.9%** ($790B of $37.3T; $1,370B of $46.7T) | Needs to bite 3–4 years after enactment |

The FY2030 target is at least as large as the biggest deficit-reduction laws of the past 50 years, and must take effect faster. Both of those laws needed a president willing to sign tax increases (1990) or unified government (1993). The ceiling estimated here, about 0.3–0.4% of GDP, is the size of the two most recent divided-government deals (2012 and 2023). That is the right comparison.

**What the best plausible package would contain.** The likely vehicle is the late-2027 debt-limit bill, possibly folding in FY2028 appropriations.

| Piece | Game option | FY2030 ($B) | Why it has a path | Who resists |
|---|---|---|---|---|
| Medicare Advantage coding adjustment (partial to fuller) | h8 → part of h15 | 15–50 | Bipartisan bills exist; CMS has moved administratively | MA insurers; Republicans who defend MA |
| Site-neutral payments (limited) | h9 | ~17 | A narrower version (drugs given in off-campus hospital clinics, about $4B over 10 years) passed the House 320–71 in Dec 2023 ([CRFB, Dec 12, 2023](https://www.crfb.org/blogs/lower-costs-more-transparency-act-passes-house)) | Hospitals |
| Drug-price and PBM changes | not in the menu | ~10–30 (rough) | Vought has named drug prices as an area to work with Democrats | Drug makers; Republicans opposed to the 2022 negotiation law |
| Extend the Medicare 2% sequester again | h16 | 0 (43 in FY2036) | The standard pay-for | Providers (mildly) |
| Carried interest | r7 | ~19 | Both the President (Feb and May 2025; see P3) and Democrats have backed it | Private equity; some Republicans |
| A small high-end revenue piece (e.g., a millionaire bracket) | ≈ part of r5 | 0–40 | The President publicly said he'd accept one (Truth Social, May 9, 2025; see P3) | Pledge signers; it's the most contested piece |
| Two-year discretionary caps: defense up modestly, nondefense near flat | o2 / x5, partial | −30 to +30 | FRA-style; parity tradition | Both parties' appropriators |
| A fiscal commission with a fast-track vote after Nov 2028 | process card | 0 | Gives cover for the 2028 cliff and the 2032 trust-fund windows | Critics left and right (P8) |
| **Gross** | | **~60–200; ~100–150 is the realistic top** | | |
| Likely sweeteners: partial ACA credits (Democrats), defense and munitions / Iran (President) | x1 partial, x5 partial | −20 to −80 | The price of the votes | Fiscal hawks |
| **Net** | | **~25–100** | | |

**Why it can't be bigger in 2027, in each side's terms:**
- **The President and congressional Republicans** enacted the 2025 tax cuts as a central promise and say higher rates would hurt growth and break faith with voters. Their preferred revenue is tariffs, and Democratic leaders have pledged to repeal those. They also want *more* defense spending during the Iran war.
- **Democratic leaders** won the midterms on reversing the 2025 health and food-aid cuts and lowering household costs. They say benefit cuts would break a promise to people who paid in. Their preferred revenue is high-end income and corporate taxes, which the President's party has pledged to oppose.
- **The President** also opposes Social Security and Medicare benefit cuts. The largest spending levers in the game, s4–s11 and h6, are therefore opposed at *both* ends of any deal.
- **Arithmetic check.** Take every option in the game that no principal has publicly ruled out (h15, h9, h12, h13, r7, d5, o7, r19, plus o2 if Democrats bend). Even winning every one of those soft fights, the total is only about **$180–235B in FY2030** (o2 excludes o7; recomputed from `data/facts/options.json`, Dec 24), under a third of the gap. The game can compute and show this "feasible frontier."

**What would change the answer.** In each case the change runs through one side abandoning a central commitment:
- A bond-market shock (the 10-year yield hit 5.31% in October 2026, `docs/02` §2.2) that turns the debt into an emergency, the way the 1983 Social Security crisis did.
- A president willing to sign tax increases, as in 1990.
- Democrats accepting benefit changes in exchange for revenue.

The realistic windows for large deficit reduction are the **end-2028 expiration fight**, the **2029 change of administration**, and the **2032–33 trust-fund depletions**. 2027 is not one of them. Saying so plainly is the answer to the user's question about why the deficit can't be closed completely right now.

---

## 5. Top 3, and the biggest risk to credibility

**Top 3:**
1. **P1 + P2, gates and vehicles.** Model the five yeses (Speaker, Senate cloture, Senate leader, President, and the vehicle's rules) instead of 535 votes. This is the backbone of a "can this pass?" answer that budget staff will believe.
2. **P3 + P4, a sourced table of red lines feeding plausibility ratings with reasons.** Every "won't pass" points to a dated statement or a stated inference, plus a historical analogy and what would change it. This guides the player without pretending to predict.
3. **P7, the forcing-event calendar with a parking lot.** It turns "you can't close the gap" into "here is when each piece could plausibly pass and why," which is the understanding the user wants players to leave with.

**The single biggest risk to credibility: presenting judgment as prediction, above all member-level vote predictions.** A named member's "likely vote" or a numeric tally is the most checkable output, the most often wrong, and the most partisan-looking. One visible miss (a senator shown as a likely no who is on record as a yes) discredits the whole political layer, along with its neutrality. Show blocs, gates and sourced red lines. Date-stamp everything, and label inference as inference.

---

## Sources

**Late-2026 political facts (this research pass):**
- Georgia Recorder via Cobb County Courier, "Incoming US House majority largest for Democrats in more than 3 decades," Dec 15, 2026: <https://cobbcountycourier.com/2026/12/incoming-us-house-majority-largest-for-democrats-in-more-than-3-decades/>
- Roll Call, "Jim Jordan picked as new minority leader for House GOP," Nov 10, 2026: <https://www.rollcall.com/2026/11/10/new-minority-leader-for-house-gop-120th>; ABC/GMA: <https://www.goodmorningamerica.com/news/story/house-republicans-elect-jim-jordan-minority-leader-congress-138016685>
- States Newsroom on the Senate flip, Nov 3, 2026: <https://minnesotareformer.com/2026/11/03/repub/democrats-score-control-of-us-senate-in-stunning-midterm-victory/>
- AZFamily/AP, "Democratic Leader Jeffries unveils agenda…," Dec 18, 2026: <https://www.azfamily.com/2026/12/18/democratic-leader-jeffries-unveils-agenda-first-100-hours-new-congress/?outputType=amp>
- Colorado Politics, "Here's the caucus breakdown of Democrats' new House majority," Nov 5, 2026: <https://www.coloradopolitics.com/2026/11/05/heres-the-caucus-breakdown-of-democrats-new-house-majority/>
- Breaking Defense, "OMB chief still wants $1.5T for defense, but Dems signal that's 'not realistic'," Dec 5, 2026: <https://breakingdefense.com/2026/12/omb-chief-still-wants-1-5t-for-defense-but-dems-signal-thats-not-realistic/>
- BizPacReview on Vought's plans, Dec 11, 2026 (seen via search summary only): <https://www.bizpacreview.com/2026/12/11/trump-budget-chief-vows-to-keep-cutting-spending-even-after-democrats-take-congress-1670895/>
- Briefs Finance on Bessent's consolidation plan, Sep 8, 2026: <https://www.briefs.co/news/treasury-eyes-deficit-plan-in-lame-duck-window-if-democrats/>
- StockAnalysis, "Democrats' Congressional triumph sets up a 2027 fight over the $41.1T debt limit," Nov 5, 2026: <https://stockanalysis.com/news/debt-ceiling-fight-looms-2027/>
- Americans for Tax Reform, pledge signer counts (mid-2026): <https://atr.org/atr-commends-pledge-signers-in-ca-ia-mt-nj-nm-and-sd-ahead-of-june-2-primary/>
- PolitiFact, Trump promise tracker on Social Security and Medicare: <https://politifact.com/truth-o-meter/promises/maga-meter-tracking-donald-trumps-2024-promises/promise/387502/leave-social-security-and-medicare-unchanged/article/387505/>; GMA, Aug 2025: <https://www.goodmorningamerica.com/news/story/trump-pledges-protect-social-security-amid-cost-cutting-124590567>

**Project docs:** `docs/02-fiscal-context-late-2026.md` (§1–§5: deadlines, baseline, option values, cost options), `docs/03-game-design.md`, `docs/05-architecture.md`.

**Historical votes and deal terms** (1983, 1990, 1993, 1997, 2005, 2008, 2010–2013, 2019, 2021 and 2023) were written from the author's knowledge of the record. Fact-checked Dec 24, 2026:
- **Roll calls confirmed:** 1990 summit resolution failed 179–254 (Clerk roll 421, Oct 5, 1990); OBRA 1993 218–216 (Clerk roll 406, Aug 5) and 51–50 (Aug 6); TARP failed 205–228 (Sept 29, 2008) and passed 263–171 (Oct 3); Simpson–Bowles 11 of 18, with 14 needed (Dec 3, 2010); ATRA Senate 89–8 and House 257–167, with 85 Republicans and 172 Democrats voting yes (Jan 1, 2013); FRA 314–117 (Clerk roll 243, May 31, 2023) and 63–36 (June 1); FY2021 NDAA override 322–87 (Dec 28, 2020) and 81–13 (Jan 1, 2021); site-neutral bill H.R. 5378 320–71 (Dec 11, 2023).
- **Deal sizes:** CRS R42013 (Labonte and Levit, Nov 29, 2011), Table A-2: <https://www.everycrsreport.com/reports/R42013.html>; CRS RS22098 (Keith, Dec 28, 2006), Table 2: <https://www.everycrsreport.com/reports/RS22098.html>; CBO, FRA estimate, May 30, 2023: <https://www.cbo.gov/publication/59225>; CRS R42884 on ATRA (Jan 4, 2013).
- **The President's statements:** carried interest (Bloomberg, Feb 6, 2025; CNBC, May 9, 2025); "I'm OK if they do" on a top-earner rate (Truth Social, May 9, 2025, via CNBC); the Trump-class battleship (NPR, Dec 22, 2025).
- **Not re-checked:** the 1983, 2005, 2019 and 2021 references, which are descriptive rather than numeric.
