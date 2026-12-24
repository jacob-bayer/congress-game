# 04 — Content (2026): What Shipped and Why

Owner: content editor. Written Dec 24, 2026. Inputs: `03-game-design.md` (decisions; it wins on conflicts), `02-fiscal-context-late-2026.md` (research as of Dec 14), `01-nyt-reference-spec.md` §4 (tone). Output: `src/data/budget-2026.json`.

> **Update, Dec 24 (later):** the figures were verified against CBO's own data tables. §10 records the results, and where it differs from §§3, 5, 7 and 9, §10 is correct. Three options were added (`h17`–`h19`), and the Medicare Advantage group was split.

## Summary

- **Targets unchanged:** FY2030 and FY2036, gaps of **$790B** and **$1,370B**, at $1B per box. Nothing in the freshness check moves the baseline or the gap definition.
- **55 savings options** in 6 categories (31 spending, 24 tax) plus **6 cost options** in "Choices That Add to the Deficit". There are 13 exclusive groups and no non-exclusive groups.
- **Feasibility holds.** After exclusions, the spending-only maximum is **$910B / $1,428B** (margins +$120B / +$58B). The tax-only maximum is **$2,045B / $2,543B**.
- The FY2036 spending side needed **7 added options** with published scores (`h12`–`h16`, `s10`, `s11`). The FY2036 spending margin is thin and depends on two of them (see "Feasibility").
- **All figures are provisional.** cbo.gov blocks automated downloads, so every CBO number came from secondary sources (NTU, CRFB, The Center Square, Becker's, search excerpts of CBO pages). Most single-year values are estimated from 10-year totals. The verification list is at the end.

## 1. Freshness check (Dec 14 → Dec 24, 2026)

| Topic | Finding | Effect on content | Sources |
|---|---|---|---|
| H.R. 1520 signing and public-law number | **P.L. 119-163**, approved **Dec 12, 2026**. Title: *Further Continuing Appropriations, Legislative Branch, Military Construction and Veterans Affairs, and Extensions Act, 2027*. Health extenders run through Mar 31, 2027. | None. It confirms `02`. | [National Archives, public laws (reviewed Dec 17)](https://www.archives.gov/federal-register/laws/current.html); [AACOM, Dec 14](https://www.aacom.org/news-reports/news/2026/12/14/president-trump-signs-funding-extension-through-march-19); [White House release](https://www.whitehouse.gov/briefings-statements/2026/12/congressional-bill-h-r-1520-signed-into-law/) (seen in search results; not opened) |
| March 19, 2027 deadline | Unchanged. Congress adjourned with no further funding action. | The intro states it as is. | [AACOM](https://www.aacom.org/news-reports/news/2026/12/14/president-trump-signs-funding-extension-through-march-19); [ASTHO, Dec 2026](https://www.astho.org/advocacy/federal-government-affairs/leg-alerts/2026/federal-funding-update-dec-2026/) |
| CIT ruling on the Section 301 "forced labor" tariffs | **Still pending.** The consolidated *In re Section 301 Forced Labor Cases* (No. 1:26-cv-03345) was argued Sep 30. I found no decision through Dec 24. | No number changes. The baseline keeps the tariffs. Notes say a ruling against them could widen both gaps by about $100B a year. `x6` mentions the pending ruling. | [Clearinghouse case page](https://clearinghouse.net/case/48410/); [MLex on the Sep 30 argument](https://www.mlex.com/mlex/articles/2532203/trade-court-appears-mostly-skeptical-of-ustr-in-forced-labor-tariff-challenge) |
| Farm bill | **Enacted.** H.R. 11270, the *Farm, Food, and National Security Act of 2026*, passed the House 376–43 (Dec 11) and the Senate 88–9 (Dec 18). It was **signed Dec 23** at Mar-a-Lago. It reauthorizes programs through FY2031 and allows year-round E15. It delays OBBBA's SNAP state cost-share **by two years, to Oct 2029** (Quartz). CRS says the House version was scored budget-neutral. I found no CBO score of the final text, and no public-law number yet. | **None in the target years.** The cost-share now starts in FY2030 instead of FY2028, so both target years still include it. `o4` is unchanged: OBBBA had already reauthorized the commodity programs through crop year 2031. The `x3` text mentions the delay. | [CNBC, Dec 23](https://www.cnbc.com/2026/12/23/trump-farm-bill.html); [WBAY, Dec 23](https://www.wbay.com/2026/12/23/president-trump-signs-five-year-farm-bill-with-year-round-e15-snap-delay/); [Quartz](https://qz.com/trump-signs-farm-bill-year-round-e15-snap-delay-122326); [CRS IF12047, Dec 18](https://www.everycrsreport.com/files/2026-12-18_IF12047_a50c697e908d8bb27f7a308977c7ed9cbbe81483.html); [Legis1](https://legis1.com/news/farm-bill-senate-passes-delays-snap-cuts-two) |
| FY2027 NDAA | **Not enacted.** The House rejected it 205–216 on Dec 16, and Senate cloture failed on Dec 20. It can pass only before the 119th Congress ends at noon Jan 3, and its chances are "significantly diminished." | None. It is an authorization bill, with no direct budget effect. | [American Legion, Dec 21](https://www.legion.org/information-center/news/security/2026/december/congress-stalls-on-fy-2027-ndaa) |
| New CBO publications | (a) *Social Security: How the Program Works and Its Financial Outlook* (Dec 2026; CRFB summary Dec 18). OASI is exhausted in **FY2032**, with an automatic cut of about **26%** after that. The 75-year gap is 4.6% of payroll. (b) *The Accuracy of CBO's Budget Projections for Fiscal Year 2026*. The February 2026 projection of the FY2026 deficit was $104B too low, which fits `02`'s $1.99T actual. Its exact date is unconfirmed, because cbo.gov is blocked. | (a) The Social Security intro gives both figures: the trustees' late 2032 with a ~22% cut, and CBO's FY2032 with a ~26% cut. (b) None. It looks back at past projections and doesn't change the baseline. | [CRFB, Dec 18](https://www.crfb.org/blogs/cbo-report-highlights-social-securitys-dire-finances); [CBO 62890 (PDF)](https://www.cbo.gov/system/files/2026-12/62890-social-security.pdf); [CBO 62933](https://cbo.gov/publication/62933) |
| Gaps in `02` (pre-Dec 14 items it missed) | 1. **Center Square (Dec 12)** reports CBO's year values for the retirement-age option: $0.1B in 2028, rising to **$50B in 2036**, with only $3.8B before 2032. 2. **CRFB's Budget Offsets Bank (updated Dec 15)** carries the Dec 2026 CBO option figures, including several mandatory options `02` didn't list. 3. A search excerpt of **CBO's MA option page** shows the 10% benchmark cut starts **January 2029**. 4. The **VAT mapping** is resolved: the $2.75T version exempts groceries, health care, new housing and tuition. 5. **H.R. 2347**, the permitting law (BAAJA), was signed Dec 3. I found no CBO score; the effect is probably small. | `s4`, `h7` and `h8` were re-estimated, and `s3`, `t2` and `o7` re-sourced (see §3). The new spending options come from the Offsets Bank. | [The Center Square via Just the News](https://justthenews.com/nation/states/center-square/cbo-five-social-security-options-only-tax-hike-delays-2032-benefit-cut); [CRFB Budget Offsets Bank](https://www.crfb.org/our-work/issues/budget-offsets-bank); [NTU, Dec 11](https://www.ntu.org/foundation/detail/cbos-new-budget-options-report-shows-where-congress-can-reduce-spending); [Becker's on bad debt](https://www.beckershospitalreview.com/finance/medicare-bad-debt-cuts-could-save-up-to-51-2b-over-10-years-cbo/); [White House on BAAJA](https://whitehouse.gov/releases/2026/12/president-trump-signs-landmark-permitting-reform-to-cut-energy-bills-and-get-america-building-again) |

Not checked because it was out of scope: the debt-limit X-date. `02`'s range (Aug–Dec 2027) still holds for the intro's "later in the year."

## 2. Framing text

- **Title:** "Fix the Budget". It avoids the NYT's headline, "Budget Puzzle: You Fix the Budget". This is a judgment call.
- **Intro** covers each of `03`'s bullets: funding runs out on March 19; "Starting Jan. 3, Democrats control both the House and the Senate" (true read before or after Jan 3); Trump's veto; the debt limit later in the year; deficits above 6% of GDP; the structural gap remains. It does not mention reconciliation.
- **Notes (5):** nominal dollars and the 4%-of-GDP gap definition; the current-law baseline (Feb 2026 baseline plus July tariff update, full Social Security benefits assumed, tariff-court risk); no interest savings; options scored alone, so stacking overstates, especially taxes; numbers provisional pending CBO tables.
- **Section intros:**
  - **Domestic:** most programs are funded by the appropriations bills on the stopgap.
  - **Health:** OBBBA's ~$1T Medicaid cut is already in the baseline.
  - **Social Security:** the trust fund depletes in late 2032 (trustees) / FY2032 (CBO), followed by an automatic cut of ~22% / ~26%. The baseline assumes full benefits are paid, and benefit changes save little before then.
  - **Existing taxes:** each estimate assumes it is the only change.
  - **Costs:** these choices widen the gap. The one-time $2,000 tariff-dividend checks are not listed, because they have no effect in either target year.
- **No `credits` line.** It's optional in the schema; add a team byline if wanted.

## 3. Final option table

Values are single-year deficit savings in $B, nominal; negative values add to the deficit. "excl." means an exclusive group (choose one or none). `excludes` is symmetric in the engine: one-way listings read "already included in" in the UI, and two-way listings read "overlaps with". The last column is the `02` ID; "new" means added here. Confidence codes follow `02` §4.0. Profile letters are explained below the table.

| ID | Title | Kind | FY2030 | FY2036 | Group / excludes | Confidence | `02` ID |
|---|---|---|---|---|---|---|---|
| **Domestic Programs and Foreign Aid** | | | | | | | |
| `o1` | Adopt the president’s cuts to domestic agencies | spending | 265 | 325 | Overall spending on domestic agencies (excl.); excludes i1, o3, o7 | CBO total (secondary); years est. | O1 |
| `o2` | Freeze spending on domestic agencies | spending | 60 | 185 | Overall spending on domestic agencies (excl.); excludes i1, o3, o7 | Rough (researcher calc. from FY2026 levels) | O2 |
| `i1` | Cut foreign aid and diplomacy by a quarter | spending | 10 | 13 | — | CBO-10 (secondary: NTU, CRFB); years est. (A) | I1 |
| `o3` | Cut federal education and transportation grants to states | spending | 30 | 45 | — | CBO-10 (secondary: NTU, CRFB); years est. | O3 |
| `o7` | Give federal workers smaller raises | spending | 6 | 19 | — | CBO-10 net of mandatory offset (secondary: CRFB); years est. (C) | O7 |
| `o4` | Eliminate farm commodity subsidies | spending | 10 | 11 | — | CBO-10 (secondary: NTU, CRFB); years est. (A) | O4 |
| `o5` | Means-test veterans’ disability payments | spending | 52 | 65 | — | CBO-10 (secondary: NTU, CRFB); years est. (A) | O5 |
| **Defense** | | | | | | | |
| `d1` | Cut the Pentagon’s budget about 15 percent | spending | 190 | 240 | Overall defense budget (excl.); excludes d3, d4, d5, x5 | CBO-10 (secondary: NTU, CRFB); years est. with spending lag | D1 |
| `d2` | Freeze the defense budget | spending | 65 | 200 | Overall defense budget (excl.); excludes d3, d4, d5, x5 | Rough (researcher calc. from FY2026 levels) | D2 |
| `d3` | Cancel Golden Dome | spending | 15 | 20 | excludes x5 | Rough (~$15B/yr of planned funding); savings could be far larger | D3 |
| `d4` | Build destroyers instead of a new battleship | spending | 6 | 9 | — | CBO-10 (secondary: NTU, CRFB); years est. | D4 |
| `d5` | Retire the F-22 | spending | 5 | 6 | — | CBO-10 (secondary: NTU, CRFB); years est. | D5 |
| **Health Care** | | | | | | | |
| `h1` | Give each state a fixed amount for Medicaid | spending | 19 | 58 | Limits on federal Medicaid spending (excl.); excludes h4, h5 | CBO-10 (secondary: NTU, CRFB); years est. (C) | H1 |
| `h2` | Cap federal Medicaid spending per enrollee | spending | 49 | 146 | Limits on federal Medicaid spending (excl.); excludes h4, h5 | CBO-10 (secondary: NTU, CRFB); years est. (C); alternative mapping to verify | H2 |
| `h4` | Lower the minimum federal Medicaid match | spending | 68 | 86 | excludes h1, h2 | CBO-10 (secondary: NTU, CRFB); years est. (B) | H4 |
| `h5` | Pay the regular match for Medicaid expansion adults | spending | 68 | 85 | excludes h1, h2 | CBO-10 (secondary: NTU, CRFB); years est. (B) | H5 |
| `h6` | Raise Medicare Part B premiums | spending | 40 | 101 | — | CBO-10 (secondary: NTU, CRFB); years est. (phase-in) | H6 |
| `h7` | Cut Medicare Advantage benchmarks by 10 percent | spending | 58 | 82 | Payments to Medicare Advantage plans (excl.) | CBO-10 (secondary: NTU, CRFB, search excerpt of CBO page); years est. for a Jan 2029 start | H7 |
| `h8` | Adjust Medicare Advantage payments more for ‘upcoding’ | spending | 15 | 21 | Payments to Medicare Advantage plans (excl.) | CBO-10 (secondary: search excerpt of CBO page, NTU); years est.; start date assumed Jan 2029 | H8 |
| `h15` | Fully adjust Medicare Advantage payments for ‘upcoding’ | spending | 99 | 140 | Payments to Medicare Advantage plans (excl.) | Sec (CRFB $900B, a linear extension of CBO’s 8% alternative); years est.; start date assumed Jan 2029 | new |
| `h9` | Pay the same for the same care, wherever it’s given | spending | 18 | 22 | — | CBO-10 (secondary: NTU); years est. (A) | H9 |
| `h12` | Replace payments for training doctors with a fixed grant | spending | 9 | 26 | — | CBO-10 (secondary: CRFB); years est. (C) | new |
| `h13` | Stop covering hospitals’ unpaid Medicare bills | spending | 5 | 7 | — | CBO-10 ($51.2B; secondary: Becker’s, CRFB); years est. (B) | new |
| `h14` | Simplify Medicare’s cost-sharing and limit Medigap plans | spending | 17 | 22 | — | Scaled (CBO Dec 2024 option, $180B over 2025–2034, via CRFB; pre-OBBBA); years est. (A) | new |
| `h16` | Extend the automatic 2 percent cut to Medicare and other programs | spending | 0 | 43 | — | Sec (CRFB $160B over FY2033–2036); FY2036 est. | new |
| `h10` | Limit the tax break for employer health plans | tax | 71 | 89 | Tax break for employer health plans (excl.) | CBO-10 (secondary); alternative mapping inferred; years est. (A) | H10 |
| `h11` | Limit the tax break for employer health plans further | tax | 127 | 159 | Tax break for employer health plans (excl.) | CBO-10 (secondary); alternative mapping inferred; years est. (A) | H11 |
| **Social Security** | | | | | | | |
| `s1` | Apply the Social Security tax to all wages | tax | 195 | 226 | Social Security payroll tax cap (excl.) | CBO-yr (secondary) | S1 |
| `s2` | Apply the tax to all wages, and count them toward benefits | tax | 192 | 209 | Social Security payroll tax cap (excl.) | CBO-yr (secondary) | S2 |
| `s3` | Raise the cap to cover 90 percent of wages | tax | 80 | 100 | Social Security payroll tax cap (excl.) | Sec (CRFB $820B); years est. (A) | S3 |
| `s4` | Raise the full retirement age to 70 | spending | 1 | 50 | — | Sec (CBO’s FY2036 value as reported by The Center Square); FY2030 est. from CBO’s $3.8B pre-2032 subtotal | S4 |
| `s5` | Use a slower measure of inflation for cost-of-living raises | spending | 20 | 60 | — | CBO-10 (secondary: CRFB); years est. (C) | S5 |
| `s7` | Reduce benefits for higher earners | spending | 7 | 60 | Benefit formula for new retirees (excl.) | CBO-10 (secondary: CRFB); years est. (D) | S7 |
| `s8` | Pay new retirees a flat benefit | spending | 22 | 65 | Benefit formula for new retirees (excl.) | CBO-10 (secondary; 150%-of-poverty alternative inferred as the $324B one); years est. (C) | S8 |
| `s10` | Pay new retirees a lower flat benefit | spending | 44 | 133 | Benefit formula for new retirees (excl.) | CBO-10 (secondary; 125%-of-poverty alternative inferred as the $664B one); years est. (C) | new |
| `s11` | Require more recent work to qualify for disability benefits | spending | 4 | 12 | — | CBO-10 (secondary: CRFB); years est. (C) | new |
| **Existing Taxes** | | | | | | | |
| `r1` | Raise all income tax rates by 2 points | tax | 284 | 358 | Income tax rates (excl.) | CBO-10 (secondary; CBO 5-yr total matches); years est. (A) | R1 |
| `r2` | Raise only the top two rates by 2 points | tax | 34 | 43 | Income tax rates (excl.) | CBO-10 (secondary); years est. (A) | R2 |
| `r4` | Add a 2 percent surtax on income over $100,000 | tax | 115 | 149 | Surtax on high incomes (excl.) | CBO-yr (secondary) | R4 |
| `r5` | Add a 2 percent surtax on income over $300,000 | tax | 44 | 56 | Surtax on high incomes (excl.) | CBO-yr (secondary) | R5 |
| `r7` | Tax carried interest as ordinary income | tax | 19 | 24 | — | CBO-10 (secondary); years est. (A) | R7 |
| `r9` | Tax capital gains on inherited assets | tax | 27 | 34 | — | CBO-10 (secondary; lower-revenue alternative, $280B of a $280B–$758B range); years est. (A) | R9 |
| `r13` | Limit the value of itemized deductions | tax | 69 | 87 | Itemized deductions (excl.) | CBO-10 (secondary); years est. (A) | R13 |
| `r14` | Eliminate itemized deductions | tax | 120 | 152 | Itemized deductions (excl.) | CBO-10 (secondary); years est. (A) | R14 |
| `r10` | Raise the corporate tax rate to 23 percent | tax | 30 | 38 | Corporate tax rate (excl.) | CBO-10 (secondary); years est. (A) | R10 |
| `r11` | Raise the corporate tax rate to 28 percent | tax | 97 | 122 | Corporate tax rate (excl.) | Scaled (CBO ~$150B per point ×7, minus ~10% for behavior; Tax Foundation puts it at $1.41T) | R11 |
| `r21` | Repeal immediate write-offs for business equipment | tax | 30 | 25 | — | Sec (JCT score of the OBBBA provision, $363B over 2025–2034); years est. | R21 |
| `r19` | Raise federal gas and diesel taxes | tax | 28 | 35 | — | CBO-10 (secondary; lower alternative); years est. (A) | R19 |
| **New Taxes and Tariffs** | | | | | | | |
| `r15` | Create a 5 percent value-added tax, with exemptions | tax | 289 | 363 | Value-added tax (excl.) | CBO-10 ($2.75T; narrower base confirmed by The Center Square, rate to verify); years est. (B) | R15 |
| `r16` | Create a 5 percent value-added tax on nearly everything | tax | 462 | 581 | Value-added tax (excl.) | CBO-10 ($4.4T, secondary); years est. (B) | R16 |
| `r17` | Tax carbon emissions | tax | 67 | 84 | — | CBO-10 (secondary; lower alternative); years est. (A) | R17 |
| `r18` | Create a new 2 percent payroll tax | tax | 265 | 333 | — | CBO-10 (secondary; lower alternative of $2.73T–$3.69T); years est. (A) | R18 |
| `t1` | Raise all tariffs by 2 points, by law | tax | 46 | 57 | Across-the-board tariff (excl.) | CBO-10 (secondary; net of lower income and payroll taxes); years est. (A) | T1 |
| `t2` | Enact a 10 percent universal tariff in law | tax | 172 | 216 | Across-the-board tariff (excl.) | Sec (CRFB $1.77T for a 10-point increase on all countries); years est. (A) | T2 |
| `t3` | Impose the proposed ‘overcapacity’ tariffs | tax | 37 | 45 | — | Sec (CRFB ~$375B through FY2036); years est. | T3 |
| **Choices That Add to the Deficit** | | | | | | | |
| `x1` | Restore the expanded Affordable Care Act subsidies | spending | -38 | -45 | — | Sec (CBO −$350B for 2026–2035; CRFB ~$0.4T); years est. | X1 |
| `x2` | Reverse the 2025 law’s cuts to Medicaid and health coverage | spending | -110 | -150 | — | Rough (from CBO’s 10-year estimates via CCF and CRFB) | X2 |
| `x3` | Reverse the 2025 law’s food stamp cuts | spending | -19 | -22 | — | Sec (CBO via CBPP); years est. | X3 |
| `x4` | Make the 2025 law’s temporary provisions permanent | tax | -200 | -300 | — | Sec (CRFB, FY2036 ≈ $0.3T); FY2030 est. | X4 |
| `x5` | Fund defense at the president’s requested level | spending | -284 | -200 | excludes d1, d2, d3 | CBO total and FY2030 (secondary); FY2036 est. | X5 |
| `x6` | Repeal the replacement tariffs | tax | -92 | -115 | — | Sec (CRFB ~$950B); years est. | X6 |

**Estimation profiles** (single year as a share of the 10-year total):
- **A–D** are `02` §4.0's profiles: A = 9.7% / 12.2%, B = 10.5% / 13.2%, C = 6.7% / 20%, D = 3% / 28%.
- **New for this doc:**
  - **Jan 2029 start, growing 6%/yr** (`h7`, `h8`, `h15`): 11.0% / 15.6%.
  - **Sequester extension** (`h16`): CRFB's $160B falls entirely in FY2033–2036; at 5% growth, FY2036 ≈ 26.9% of it ($43B).
  - **`s4`:** the FY2036 value is CBO's, via The Center Square. For FY2030, I spread CBO's $3.8B FY2028–31 subtotal along the reported ramp from $0.1B in 2028, which gives about $1B.

**Overlaps encoded:**
- **Toplines contain specifics (one-way):** `d1`/`d2` → `d3`, `d4`, `d5`; and `o1`/`o2` → `i1`, `o3`, `o7`.
- **Medicaid caps vs. match cuts (two-way, "overlaps"):** `h1`/`h2` ↔ `h4`, `h5`.
- **Contradictory defense choices (two-way):** `x5` ↔ `d1`, `d2`, `d3` (see judgment calls).
- **No other `excludes`.** Tax stacking is not modeled, per `03`; the notes and the Existing Taxes intro say so.

## 4. What changed from `02`'s 62 candidates

**Dropped (14):**

| `02` ID | Option | Why |
|---|---|---|
| S9 | Let benefits fall to what the trust fund can pay | `03` decision. Covered in the Social Security intro instead. |
| O10 | Raise legal immigration | `03` decision (the score is too weak). |
| D6 | Smaller military pay raises (2/4) | Small, and already contained in `d1`/`d2`. Trimmed for size. |
| H3 | Medicaid per-enrollee cap at CPI-U + 1 (22/65) | A third Medicaid-cap alternative that the other two dominate. Trimmed for size. |
| S6 | Gradual high-earner bend point (2/15) | `s7` dominates it in the same group. Trimmed for size. |
| O6 | Smaller federal pay raises, −0.5 pt | Kept only the 1-point version (`o7`); a ladder of two tiny numbers adds little. |
| O8 | Raise FERS pension contributions (3/4) | Tiny. Its CBO option number (63011) sits among the revenue options, so its `kind` is ambiguous. |
| O9 | States pay another 10% of SNAP (9/11) | No published score (a researcher calc. that ignores state responses), and Congress just *delayed* the existing cost-share. |
| R3 | 2% surtax above $20K/$40K (305/386) | Nearly duplicates `r1` in size and incidence. `r4`/`r5` keep the surtax idea. |
| R6 | Capital gains and dividend rates +2 pts (13/16) | Small. Trimmed for size. |
| R8 | 3.8% investment tax on active business income | Technical. Trimmed for size; the progressive side keeps 14 options. |
| R12 | Tax foreign income more uniformly | Technical. Trimmed for size. |
| R20 | Alcohol and tobacco taxes (14/18) | Small. Trimmed for size. |
| R22 | Minimum tax on the very wealthy | Dated 2024 Treasury score, never re-verified, with legal and constitutional risk. |
| X7 | $2,000 tariff-dividend checks | No effect in either target year (`03`). Mentioned in the costs intro. |

That is 15 rows: 14 savings options plus the cost item X7.

**Added (7), for FY2036 spending-side feasibility. All have published scores:**

| ID | Option | 10-yr score | Source |
|---|---|---|---|
| `h12` | Replace graduate medical education payments with a CPI-indexed grant | $130B | CBO Dec 2026 option 62956, via CRFB Offsets Bank |
| `h13` | End Medicare bad-debt reimbursement (from Oct 2027) | $51.2B (alternatives $15.8B / $31.2B) | CBO Dec 2026 option 62955, via Becker's and CRFB |
| `h14` | Uniform Medicare cost-sharing plus Medigap first-dollar limits | $180B (2025–2034 window) | **Older** CBO option (Dec 2024 volume, 60904), via CRFB. Pre-OBBBA. |
| `h15` | Raise the MA coding adjustment from 5.9% to 20% | $900B | **CRFB**, a linear extension of CBO's 8% alternative ($136B for 2.1 points ≈ $65B/point × 14.1 points). Not a CBO number. |
| `h16` | Extend the mandatory sequester beyond its scheduled end | $160B (all in FY2033–36) | CRFB Offsets Bank, from CBO's Feb 2026 baseline |
| `s10` | Flat Social Security benefit at 125% of poverty | $664B | The higher alternative of CBO Dec 2026 option 62965, which `02` noted as "range to 664" |
| `s11` | SSDI: require 4 of the last 6 years of work instead of 5 of 10 | $60B | CBO Dec 2026 option 62967, via CRFB |

**Numbers changed from `02` (same IDs and policies):**

| ID | `02` | Now | Why |
|---|---|---|---|
| `s4` | 4 / 36 | **1 / 50** | CBO's year values as reported by The Center Square (Dec 12) |
| `h7` | 55 / 69 | **58 / 82** | The CBO option starts Jan 2029, so the $524B falls in fewer, later years |
| `h8` | 14 / 18 | **15 / 21** | Same timing assumption (unconfirmed for this alternative) |
| `s3` | 85 / 110 (scaled ~$900B) | **80 / 100** | CRFB's current published $820B replaces the scaling |
| `t2` | 185 / 230 (scaled) | **172 / 216** | CRFB's published $1.77T for a 10-point tariff on all countries replaces the scaling |
| `o7` | 9 / 23 (gross) | **6 / 19** | Net of the mandatory offset CBO notes (CRFB $95B); profile C, because the smaller raises compound |

Also, `r15`/`r16` are now labeled by base ("with exemptions" vs. "nearly everything"), resolving `02`'s mapping caveat. Their values are unchanged.

## 5. Feasibility arithmetic

These are computed exactly over every valid selection (groups plus `excludes`), with an enumerator that mirrors `src/engine/feasibility.ts`. `pnpm test` passes the rule on the shipped file.

**Spending-only maximum** (the same plan maximizes both years):

| Option | FY2030 | FY2036 |
|---|---|---|
| `o1` President's nondefense cuts (it excludes `i1`, `o3`, `o7`, which are worth less) | 265 | 325 |
| `o4` farm subsidies | 10 | 11 |
| `o5` veterans' means test | 52 | 65 |
| `d1` Pentagon −15% (it excludes `d3`–`d5`) | 190 | 240 |
| `h4` + `h5` Medicaid match cuts (they beat `h2`'s 49/146) | 136 | 171 |
| `h6` Part B premiums | 40 | 101 |
| `h15` full MA coding adjustment | 99 | 140 |
| `h9` site-neutral | 18 | 22 |
| `h12` GME grant | 9 | 26 |
| `h13` bad debt | 5 | 7 |
| `h14` cost-sharing/Medigap | 17 | 22 |
| `h16` sequester extension | 0 | 43 |
| `s4` retirement age 70 | 1 | 50 |
| `s5` chained CPI | 20 | 60 |
| `s10` flat benefit, 125% of poverty | 44 | 133 |
| `s11` SSDI work test | 4 | 12 |
| **Total** | **910** (target 790, **+120**) | **1,428** (target 1,370, **+58**) |

**Tax-only maximum:** **2,045 / 2,543** (margins +1,255 / +1,173).
- The plan: `h11`, `s1`, `r1`, `r4`, `r7`, `r9`, `r14`, `r11`, `r21`, `r19`, `r16`, `r17`, `r18`, `t2`, `t3`.
- The biggest pieces are the broad VAT (462/581), the 2-point rate increase (284/358), the new payroll tax (265/333), the payroll cap (195/226) and the 10% tariff (172/216).
- This total overstates what a real tax-only plan would raise, because the options stack on the same bases. The rule doesn't model that, per `03`.

**Per-category maximums** (savings options only):

| Category | Spending FY2030 / FY2036 | Tax FY2030 / FY2036 |
|---|---|---|
| Domestic Programs and Foreign Aid | 327 / 401 | — |
| Defense | 190 / 240 | — |
| Health Care | 324 / 532 | 127 / 159 |
| Social Security | 69 / 255 | 195 / 226 |
| Existing Taxes | — | 720 / 899 |
| New Taxes and Tariffs | — | 1,003 / 1,259 |

**How fragile the FY2036 spending margin (+58) is:**
- **Without `h15`** (fall back to `h7`'s 82): 1,370, exactly on target (margin 0).
- **Without `s10`** (fall back to `s8`'s 65): 1,360, **short by 10**.
- **Without both:** 1,302, short by 68.
- **Without `h16`:** 1,385, still feasible.
- **If CBO treats `h4` and `h5` as alternatives rather than combinable policies:** about 1,343, short. Both are in CBO option 62954; `02` and CRFB list them as separate offsets.
- **Pentagon cut shape:** if `d1`'s cut ramps up instead of starting near full strength, FY2030 could fall to about 117 (spending margin about +47) and FY2036 could rise to about 350.
- **Back-loaded benefit options:** profiles C/D may *understate* FY2036 for the new-retiree benefit options. CBO's retirement-age option puts 39% of its 10-year total in 2036.

If verification pushes FY2036 below the target, the honest fixes are, in order:
1. Add CBO's FEHB voucher option (62951, about $27–30B, from 2029). It's small.
2. Re-examine `d1`'s year profile.
3. Reopen the `03` decision on S9.

Do not tune values to pass.

## 6. Balance by coalition (internal QA only, following `02` §4.9)

| Most often proposed by | Savings options | Count |
|---|---|---|
| Democrats / progressives | `d1` `d2` `d3` `r2` `r4` `r5` `r7` `r9` `r10` `r11` `r21` `s1` `s2` `s3` | 14 |
| Republicans / conservatives | `h1` `h2` `h4` `h5` `h6` `s4` `s7` `s11` `o1` `o2` `o3` `o7` `i1` `t1` `t2` `t3` | 16 |
| Bipartisan / technocratic | `d4` `d5` `h7` `h8` `h9` `h10` `h11` `h12` `h13` `h14` `h15` `h16` `s5` `s8` `s10` `r1` `r13` `r14` `r15` `r16` `r17` `r18` `r19` `o4` `o5` | 25 |
| **Costs** | Democratic: `x1` `x2` `x3` `x6`. Republican: `x4` `x5`. | 6 |

- **Compared with `02`:** `02` counted 19 / 21 / 22. Its Democratic-to-Republican ratio (0.90) is nearly unchanged (0.88).
- **Why the trims fell where they did:** they removed 5 options `02` filed as Democratic (R6, R8, R12, R22, O10), 5 it filed as Republican (H3, S6, O6, O8, O9), 3 it filed as bipartisan (D6, R3, R20) and S9 ("nobody's proposal").
- **Additions:** they are mostly technocratic health and Social Security items (Simpson–Bowles-style, CBO and MedPAC ideas, the bipartisan MA "upcoding" crackdown). `s11` leans conservative.
- **Dollar balance:**
  - The spending route reaches 115% / 104% of the gaps (910 / 1,428).
  - The tax route reaches 259% / 186% (2,045 / 2,543).
  - That mirrors the NYT original, where the near year binds small-government plans. Here the long year binds them.

## 7. Numbers to check against the CBO PDF, biggest dollar impact first

"Impact" here is the size of the value times how uncertain its single-year split is. ★ marks a number the spending-only feasibility depends on.

1. ★ **`d1` Pentagon cut (190/240).** It is the largest spending item after `o1`, and its year profile is unknown. CRFB describes it as "reduce military personnel 15% by 2036 or equivalent savings"; NTU as "slow BA growth by $1.75T." A ramp would move about 70 out of FY2030 and add about 100 to FY2036.
2. **`r16`/`r15` VAT (462/581, 289/363).** These are the largest single values, estimated from 10-year totals with profile B. Also confirm that the narrower version is also 5% and that both start in Jan 2028.
3. ★ **`o1` President's nondefense budget (265/325), and `x5` defense path (−284/−200).** Both come from CBO's *Analysis of Spending Proposals in the President's 2027 Budget* (62546), which has year-by-year tables. Pull both years for each.
4. **`r1` all rates +2 (284/358) and `r18` new payroll tax (265/333).** Years are estimated. For `r18`, confirm which alternative ($2.73T vs. $3.69T) is used and what base it applies to.
5. ★ **`s10`/`s8` flat benefit (44/133, 22/65).** Confirm which of option 62965's alternatives (125% vs. 150% of poverty) is $664B and which is $324B, the start year, and the year values. Profile C is a guess, and the retirement-age option suggests these could be more back-loaded.
6. ★ **`h15`/`h7`/`h8` Medicare Advantage (99/140, 58/82, 15/21).**
   - `h15` is CRFB's extrapolation, not CBO's. Check whether CBO's page gives a per-point figure.
   - Confirm the Jan 2029 start for both alternatives, and the year values.
7. **`x4` OBBBA permanence (−200/−300).** FY2030 is estimated. Check against CBO's or CRFB's current extension costs.
8. ★ **`h4`/`h5` Medicaid matching (68/86, 68/85).** Check the year values, and whether CBO presents them as alternatives or as combinable policies (see §5).
9. **`h11`/`h10` employer health exclusion (127/159, 71/89) and `h2`/`h1` Medicaid caps (49/146, 19/58).** Confirm the alternative mappings, which `02` inferred.
10. ★ **`h6` Part B premiums (40/101).** Check the phase-in profile.
11. **`t2` 10% tariff (172/216), `s3` 90% cap (80/100) and `h16` sequester (0/43).** These are not in CBO's PDF. Check CRFB's sources. For `h16`, also check against the CR's extension of Medicare's sequester into FY2033.
12. ★ **`s4` retirement age (1/50).** It is CBO's figure via The Center Square, so confirm it in CBO's table. Also check **`s5` chained CPI (20/60)**: myFederalRetirement's split of option 62969 ($221B Social Security plus $57B other) doesn't add up to the $301B total.
13. ★ **`o5` veterans (52/65), `h9` site-neutral (18/22), `h12` GME (9/26), `h14` Medigap (17/22).** `h14` is a 2024-volume score; check whether the 2026 volume has an updated version.
14. **`r9` capital gains at death (27/34).** Confirm which alternative is $280B and which is $758B, and that the title fits the $280B design.
15. **Remaining `CBO-10; years est.` items.** All under $50B in either year.

`s1`, `s2`, `r4` and `r5` are "CBO-yr" (both years direct) and need only a spot check.

## 8. ID registry

- **Shipped:** `o1` `o2` `i1` `o3` `o7` `o4` `o5` `d1`–`d5` `h1` `h2` `h4`–`h16` `s1`–`s5` `s7` `s8` `s10` `s11` `r1` `r2` `r4` `r5` `r7` `r9`–`r11` `r13`–`r19` `r21` `t1`–`t3` `x1`–`x6`. (`h3`, `s6` and `s9` are not shipped.)
- **Retired. Never reuse these for a different policy:**
  - `d6` (military pay raises)
  - `h3` (Medicaid cap at CPI+1)
  - `s6` (gradual bend point)
  - `s9` (let benefits fall)
  - `o6` (pay −0.5 pt)
  - `o8` (FERS contributions)
  - `o9` (state SNAP share)
  - `o10` (legal immigration)
  - `r3` (low-threshold surtax)
  - `r6` (capital gains rates)
  - `r8` (NIIT on business income)
  - `r12` (foreign income)
  - `r20` (alcohol and tobacco)
  - `r22` (minimum tax on the wealthy)
  - `x7` (tariff-dividend checks)

  If one of these comes back, it gets its old ID.
- **New IDs continue `02`'s numbering:** `h12`–`h16`, `s10`, `s11`.

## 9. Judgment calls for the lead

1. **Feasibility rests on CRFB's extrapolation (`h15`) and CBO's higher flat-benefit alternative (`s10`).** Both are published, but `h15` is not a CBO number. Without both, FY2036 falls about $68B short even with the other five additions. Without any of the seven, it falls about $180B short.
2. **`h16` (extend the sequester) saves $0 in FY2030.** That's accurate (the sequester runs through FY2032), but it is the only option with a zero.
3. **`x5` excludes `d1`/`d2`/`d3`.** Funding the President's defense path while cutting the Pentagon 15% is contradictory. It's not in `03`'s overlap list, so drop the excludes if you want costs fully independent.
4. **`h4` + `h5` are combinable,** following `02` and CRFB (see §5 for the feasibility risk).
5. **Payroll-cap options sit in the Social Security section,** and the employer-health exclusion sits in Health Care (both `kind: tax`), as in the NYT's H4.
6. **Title "Fix the Budget", no credits line,** and a short Domestic intro tying it to the March 19 appropriations.
7. **`o7` uses CBO's net figure** (after the mandatory offset), not the gross discretionary one in `02`.

## 10. Verification against CBO (Dec 2026)

Fact-checker, Dec 24, 2026. Every option sourced to CBO was checked against CBO's own year-by-year tables. Then the lead's decisions on feasibility were applied (§10.4). `pnpm test` (157/157) and `pnpm build` both pass on the shipped file.

### 10.1 Sources, conventions, method

The CBO files the user supplied are kept in `.scratches/cbo-2026-12/` and not committed. They were read as data only.

| File | What it is | SHA-256 |
|---|---|---|
| `62259-budget-options-data.xlsx` | Year-by-year tables for all 64 options in *Options for Reducing the Deficit: 2027 to 2036* (Dec 10, 2026). **Primary source.** | `5c8058fce8201f0720a4db7b91339399d52eabb26ae0314dce4cac5fabe073a5` |
| `62259-budget-options.pdf` | The report. Used for option designs, start dates and alternative names. | `c50c984613e03831d40182e18c403b6157e168cd01ad373a989e4e35f23c3137` |
| `62259-budget-options-appendix-data.xlsx` | Long-term Social Security effects (A-1 to A-18). Used to check the solvency claims in `s1`/`s2`. | `28993dde34564b28044d873a9515d88cc247d27a0c8aea0569e8859cabdb929e` |
| `62385-data.xlsx` | *An Analysis of Spending Proposals in the President's 2027 Budget* (**June 2026**), Tables 1–4. | `43f0b3fb485db7dc1461b8ae220ee64aafbabf72eaa30462b66b2f22b4a2267b` |
| `62385-presidents-budget.pdf` | That report's text. | `d5e10c193cf0ed260f93ef0533d8e6d6ad80e44e05209dff3ccf869651e6c97e` |
| `62385-supplemental-data.xlsx` | Account-level detail. Not needed: Table 1 has the totals. | `be59ef70cde56a47711379c47343b852a1dd4dd497492b7a21408b5f4271c157` |

- **Sign convention.** The game's `savings` are deficit reductions (positive = the deficit goes down).
  - In 62259, CBO shows savings as negative outlay changes and negative "Decrease (-) in the deficit" values, and shows revenue gains as positive revenue changes (its Notes sheet says so). So savings = −CBO on outlay and deficit lines, and +CBO on revenue lines.
  - In 62385 Table 1, positive means more outlays, so savings = −CBO there.
  - Every converted value was sanity-checked against CBO's own 10-year total and the sign of its row label.
- **Which line.** Where CBO gives a "Decrease (-) in the deficit" line, it is used, because it includes the revenue side effects (e.g. `h1`/`h2`, `h4`/`h5`, `s5`, `h10`/`h11`, `h19`). Discretionary options use **outlays**, not budget authority. `o7` is net of the mandatory offset CBO describes (discretionary outlays plus the rise in mandatory outlays).
- **Rounding.** CBO's one-decimal values are rounded half-up to whole billions.
- **Machine-readable extract.** `.work/fact-check/cbo-extract.json` holds the full FY2027–2036 series for every matched option, plus sheet, row, alternative label, effective date, file hashes, the derived options, the decisions and the unused candidates. It is generated by `.work/fact-check/extract_cbo.py` (run with `uv run --with openpyxl python -I`), which matches rows by option number plus label text rather than by row number. builder will promote it to `scripts/extract-cbo.py`. `apply_updates.py` and `apply_decisions.py` wrote the JSON from the extract, and `feasibility.py` mirrors `src/engine/feasibility.ts`.
- **Citation fix.** The President's-budget analysis is CBO publication **62385 (June 2026)**, not 62546. `o1`, `x5` and the top-level source list now say so.
- **Option page URLs.** Every `budget-options/NNNNN` id we had from secondary sources equals 62947 + CBO's option number. On that basis I filled in **inferred** URLs for `d4` (62973), `h9` (62961), `r19` (63006), `h18` (62954), `h17` (62959) and `h19` (62960). The PDF itself prints only 2022-edition links, so these six are unconfirmed.

### 10.2 Option-by-option results

Values are $B, FY2030 / FY2036. "Row" is the row in the named sheet of `62259-budget-options-data.xlsx` (or of `62385-data.xlsx` Table 1). The 10-year column is CBO's 2027–2036 total, converted to the game's sign.

| ID | Old | **New** | Change | CBO option, sheet and row | CBO 10-yr | Mapping or design change |
|---|---|---|---|---|---|---|
| `o1` | 265 / 325 | **205 / 459** | −60 / +134 | 62385 Table 1, row 22 (Nondefense) | 2,571.0 | Was re-cited from 62546 to 62385. Text now says the cuts deepen: −6% in 2028, then −2% a year. |
| `i1` | 10 / 13 | **11 / 15** | +1 / +2 | Opt. 32, Discretionary row 142 (outlays) | 106.0 | 25% cut confirmed. |
| `o3` | 30 / 45 | **38 / 49** | +8 / +4 | Opt. 36, Discretionary row 204 (outlays) | 353.0 | The cut is a third from Oct 2027, not "over time". |
| `o7` | 6 / 19 | **6 / 21** | 0 / +2 | Opt. 35, Discretionary rows 188 + 189 | 94.6 | Second alternative (an extra 1.0 point), net of the mandatory offset. |
| `o4` | 10 / 11 | **13 / 13** | +3 / +2 | Opt. 1, Mandatory row 10 | 99.4 | — (it ends Title I from crop year 2028 and repeals CCC section 5). |
| `o5` | 52 / 65 | **54 / 68** | +2 / +3 | Opt. 21, Mandatory row 324 | 511.0 | Text adds CBO's design: from Jan 2028, a phase-out above ~$155K of household income, affecting ~30% of recipients. |
| `d1` | 190 / 240 | **125 / 293** | −65 / +53 | Opt. 23, Discretionary row 12 (outlays) | 1,751.0 | **Year profile settled:** the budget-authority cut ramps from $50B (2028) to $305B (2036), $2.0T in all. Text rewritten; it had said funding would be "held about 15 percent below". |
| `d4` | 6 / 9 | **6 / 9** | 0 / 0 | Opt. 26, Discretionary row 57 | 66.4 | URL inferred. |
| `d5` | 5 / 6 | **5 / 5** | 0 / −1 | Opt. 30, Discretionary row 113 | 44.0 | — |
| `h1` | 19 / 58 | **9 / 82** | −10 / +24 | Opt. 6, Mandatory row 103 | 289.3 | **= overall caps, CPI-U growth.** Start fixed to **Oct 2029** (the text said late 2027). |
| `h2` | 49 / 146 | **64 / 150** | +15 / +4 | Opt. 6, Mandatory row 108 | 728.6 | **= per-enrollee caps, CPI-U growth** (confirmed). Starts Oct 2029. |
| `h4` | 68 / 86 | **66 / 85** | −2 / −1 | Opt. 7, Mandatory row 130 | 650.5 | Opt. 7, 2nd alternative (remove the FMAP floor), from Oct 2027. |
| `h5` | 68 / 85 | **68 / 77** | 0 / −8 | Opt. 7, Mandatory row 134 | 643.2 | Opt. 7, 3rd alternative (expansion adults at the regular FMAP). |
| `h18` | new | **9 / 12** | — | Opt. 7, Mandatory row 126 | 89.0 | **Added** (§10.4). Opt. 7, 1st alternative: a 50% match for all administrative costs. |
| `h6` | 40 / 101 | **40 / 101** | 0 / 0 | Opt. 10, Mandatory row 180 | 575.0 | 2028–2032 phase-in confirmed. |
| `h7` | 58 / 82 | **51 / 89** | −7 / +7 | Opt. 15, Mandatory row 247 | 524.0 | Jan 2029 start confirmed. "About half" corrected to "more than half". **Now combinable** with a coding adjustment (§10.4). |
| `h8` | 15 / 21 | **14 / 22** | −1 / +1 | Opt. 15, Mandatory row 248 | 136.0 | Jan 2029 start confirmed (it had been assumed). Now in the group `g-ma-coding` with `h15`. |
| `h15` | 99 / 140 | **93 / 146** | −6 / +6 | Derived from Opt. 15, row 248 | (CRFB 900) | Still CRFB's $900B extrapolation. Its years are now spread on CBO's own pattern for the 8% alternative. |
| `h9` | 18 / 22 | **17 / 30** | −1 / +8 | Opt. 14, Mandatory row 235 | 183.0 | Site-neutral pay for on- and off-campus outpatient departments from Jan 2028. URL inferred. |
| `h12` | 9 / 26 | **9 / 26** | 0 / 0 | Opt. 9, Mandatory row 167 | 129.0 | The total is $129B (it had been cited as $130B). |
| `h13` | 5 / 7 | **6 / 7** | +1 / 0 | Opt. 8, Mandatory row 154 | 51.2 | Text adds the phase-out from Oct 2027 to Oct 2029. |
| `h17` | new | **10 / 14** | — | Opt. 12, Mandatory row 203 | 101.0 | **Added** (§10.4). ASP minus 22.5%, and the current-law redistribution ends. |
| `h19` | new | **4 / 6** | — | Opt. 13, Mandatory row 222 (deficit) | 42.0 | **Added** (§10.4). DSH threshold raised to 18%. Revenue is ~39% of the effect (rows 221/222), so `taxShare` is 0.4. |
| `h10` | 71 / 89 | **49 / 140** | −22 / +51 | Opt. 41, Revenues row 75 | 677.1 | **= 75th percentile, income and payroll taxes.** It starts **Jan 2030**, so FY2030 is a part year. Thresholds added to the text. |
| `h11` | 127 / 159 | **94 / 235** | −33 / +76 | Opt. 41, Revenues row 71 | 1,206.4 | **= 50th percentile, income and payroll taxes**, not the income-tax-only alternative ($825.7B). Thresholds added. |
| `s1` | 195 / 226 | **195 / 226** | 0 / 0 | Opt. 49, Revenues row 176 | 1,893.3 | Confirmed, and so is the +6 years of OASI solvency (appendix A-15). |
| `s2` | 192 / 209 | **192 / 209** | 0 / 0 | Opt. 49, Revenues row 177 | 1,827.2 | Confirmed, with +5 years (A-17). |
| `s4` | 1 / 50 | **1 / 50** | 0 / 0 | Opt. 19, Mandatory row 300 | 127.1 | Confirmed exactly. |
| `s5` | 20 / 60 | **18 / 65** | −2 / +5 | Opt. 22, Mandatory row 343 (deficit) | 301.2 | — |
| `s7` | 7 / 60 | **4 / 68** | −3 / +8 | Opt. 17, Mandatory row 273 | 212.0 | = 3rd alternative (50th-percentile bend point, 5-year phase-in). |
| `s8` | 22 / 65 | **9 / 100** | −13 / +35 | Opt. 18, Mandatory row 287 | 324.0 | **= 150% of poverty** (confirmed). It also covers newly eligible disabled workers. Text adds the Jan 2028 start and $2,105/month. |
| `s10` | 44 / 133 | **22 / 193** | −22 / +60 | Opt. 18, Mandatory row 288 | 664.0 | **= 125% of poverty** (confirmed). $1,755/month. |
| `s11` | 4 / 12 | **4 / 12** | 0 / 0 | Opt. 20, Mandatory row 312 | 59.3 | — |
| `r1` | 284 / 358 | **283 / 360** | −1 / +2 | Opt. 37, Revenues row 11 | 2,933.1 | — |
| `r2` | 34 / 43 | **34 / 43** | 0 / 0 | Opt. 37, Revenues row 13 | 353.3 | — |
| `r4` | 115 / 149 | **115 / 149** | 0 / 0 | Opt. 38, Revenues row 26 | 1,191.2 | — |
| `r5` | 44 / 56 | **44 / 56** | 0 / 0 | Opt. 38, Revenues row 27 | 455.4 | — |
| `r7` | 19 / 24 | **19 / 23** | 0 / −1 | Opt. 46, Revenues row 138 | 196.5 | — |
| `r9` | 27 / 34 | **21 / 52** | −6 / +18 | Opt. 47, Revenues row 150 | 280.4 | **= carryover basis**. The $757.5B alternative instead taxes gains at death. The text now says heirs pay when they sell. |
| `r13` | 69 / 87 | **68 / 82** | −1 / −5 | Opt. 40, Revenues row 55 | 711.2 | = the 22% limit without closing the pass-through SALT workaround (with it: $946.9B). |
| `r14` | 120 / 152 | **115 / 143** | −5 / −9 | Opt. 40, Revenues row 53 | 1,242.1 | = elimination without the workaround fix (with it: $1,484B). |
| `r10` | 30 / 38 | **32 / 33** | +2 / −5 | Opt. 51, Revenues row 204 | 309.8 | A 2-point rise to 23% is confirmed. CBO's series is flat ($32–33B a year), so profile A had overstated 2036. |
| `r11` | 97 / 122 | **100 / 104** | +3 / −18 | Derived from Opt. 51, row 204 | (scaled 976) | The same scaling (per point × 7, −10%), now on CBO's year values. |
| `r19` | 28 / 35 | **27 / 35** | −1 / 0 | Opt. 59, Revenues row 314 | 283.7 | = the lower alternative (gas +15¢, diesel +20¢, indexed to chained CPI). URL inferred. |
| `r15` | 289 / 363 | **290 / 370** | +1 / +7 | Opt. 60, Revenues row 330 | 2,750.0 | **Narrow base, 5% (rate confirmed), Jan 2028.** It excludes food at home, health care, new housing and postsecondary education. |
| `r16` | 462 / 581 | **470 / 580** | +8 / −1 | Opt. 60, Revenues row 329 | 4,400.0 | Broad base, 5%, Jan 2028. |
| `r17` | 67 / 84 | **62 / 99** | −5 / +15 | Opt. 61, Revenues row 346 | 689.2 | = $15 a ton rising 8% a year plus inflation, the lowest of four alternatives. Rate added to the text. |
| `r18` | 265 / 333 | **270 / 330** | +5 / −3 | Opt. 48, Revenues row 163 | 2,732.6 | = 2% on all **earnings** (the 2% on all compensation is $3,689.9B). Paid entirely by workers, so "raise the cost of hiring" was dropped from the text. |
| `t1` | 46 / 57 | **48 / 55** | +2 / −2 | Opt. 63, Revenues row 374 | 470.7 | 2 points on all imports, including duty-free goods, confirmed. |
| `x5` | −284 / −200 | **−339 / −224** | −55 / −24 | 62385 Table 1, rows 21 + 13 | −2,774.8 | Discretionary defense **plus** the $350B reconciliation request for the Pentagon (§10.4). The text now gives the later-year levels ($1.3T–$1.4T) and says the $350B is included. |

Totals: **50 options checked against CBO's tables**: 45 existing CBO-sourced options, the 2 options derived from CBO series (`h15`, `r11`) and the 3 new ones. Of the 47 existing options, **37 changed** in at least one year and 10 were already right (`d4`, `h6`, `h12`, `s1`, `s2`, `s4`, `s11`, `r2`, `r4`, `r5`). Every CBO-sourced option now has `confidence` starting `CBO-yr:` with its option, sheet and row. Its `source` names the CBO option.

**Largest corrections by dollar impact** (|Δ2030| + |Δ2036|):
1. `o1` (194)
2. `d1` (118)
3. `h11` (109)
4. `s10` (82)
5. `x5` (79)
6. `h10` (73)
7. `s8` (48)

The pattern: CBO's year values are lower in 2030 and higher in 2036 than our profile-based estimates. Phase-ins and later start dates explain most of it (`h1`/`h2` in Oct 2029, `h10`/`h11` in Jan 2030, Social Security benefit options growing with each new cohort).

### 10.3 Mapping questions, settled

- **`h1`/`h2` (Medicaid caps):** `h1` = overall caps growing with the CPI-U ($289.3B); `h2` = per-enrollee caps growing with the CPI-U ($728.6B). The per-enrollee cap at CPI-U + 1 ($323.6B, retired id `h3`) is the third alternative. CBO says overall caps at CPI-U + 1 would save nothing. All alternatives start **Oct 2029**.
- **`h10`/`h11` (employer health exclusion):** `h10` = the 75th-percentile limit (income and payroll taxes, $677.1B); `h11` = the 50th-percentile limit (income and payroll taxes, $1,206.4B). The third alternative (50th percentile, income tax only, $825.7B) is not used. The limits start **Jan 2030**.
- **`r15`/`r16` (VAT):** `r15` = **5%** on a narrow base ($2,750B); `r16` = 5% on a broad base ($4,400B). Both start Jan 2028.
- **`s8`/`s10` (flat benefit):** `s8` = 150% of poverty ($324B); `s10` = 125% of poverty ($664B). Both start Jan 2028. The inference was right.
- **`h4`/`h5`:** CBO presents them as **alternatives**. Option 7 "consists of four alternatives", with no combined row. CBO does not say they can't be combined, and they change different parameters. Under the lead's rule (§10.4), we **combine** them.
- **Medicare Advantage start date (`h7`, `h8`):** **Jan 2029** for both alternatives ("This option would take effect in January 2029").
- **`d1`'s year profile:** a ramp, not near-full strength from the start. Budget-authority cuts are 50, 105, 165, 220, 280, 285, 290, 300 and 305 in 2028–2036. Outlays are 29, 73, **125**, 178, 234, 260, 273, 285 and **293**. That matches §5's "if `d1` ramps" warning: FY2030 fell by 65 and FY2036 rose by 53.
- **`o1` and `x5`** come from 62385 Table 1. Nondefense discretionary outlay changes are −205.4 (2030) and −459.4 (2036), −2,571 over 10 years. Defense discretionary is +283.7 / +224.1, and the DoD reconciliation funding adds +55.1 / +0.1 (+335.4 over 10 years). CBO's text: nondefense funding falls 16% in 2027, 6% in 2028 and 2% a year through 2036. Defense funding is $1.5T in 2027 including the $350B of reconciliation money, then $1.3T in 2028, settling at $1.4T a year from 2031 to 2036.

### 10.4 Lead decisions (Dec 24)

1. **General rule** (to be added to `03`): CBO alternatives that change **different parameters** may be combined. There's no combined CBO estimate, and the notes already say interacting options overstate somewhat. Different **levels of the same parameter** stay in a choose-one-or-none group.
2. **`h4` + `h5` stay combinable** under that rule. One changes the FMAP floor, the other the expansion-adult match. Combined, the interaction probably adds savings (expansion adults in floor states would move to a rate below 50%), so the sum is reasonable.
3. **Medicare Advantage group split.**
   - `h7` (benchmarks) is a standalone option.
   - The coding adjustments `h8` (8%) and `h15` (20%) are the exclusive group `g-ma-coding`, "Medicare Advantage coding adjustment".
   - `h7` and `h8` now say the two changes can be combined but the savings overlap slightly.
   - Exclusive groups: still 13.
4. **Three CBO options added:**
   - `h17`: Option 12, 340B payments at ASP − 22.5%, ending the redistribution.
   - `h18`: Option 7's 1st alternative, a 50% match for all Medicaid administrative costs.
   - `h19`: Option 13's 2nd alternative, the 340B DSH threshold raised to 18%, `kind: spending` with `taxShare: 0.4`.

   New ids continue the health sequence. None is on the retired list.

   Overlap check:
   - `h18` excludes nothing. CBO's caps (Option 6) and the FMAP changes (`h4`/`h5`) apply to **medical services**, and `h18` changes the match for **administrative** costs.
   - `h17` and `h19` are combinable: one changes the payment rate, the other eligibility. `h19`'s text says the savings would overlap somewhat (fewer 340B hospitals leaves less for `h17` to cut).
   - Neither touches `h9`, which covers services commonly given in doctors' offices; CBO doesn't list Option 14 as related.
   - The six smaller CBO mandatory options were not added. They are in the extract as `candidates`.
5. **`h15` = 93 / 146** (re-spread on CBO's pattern). `confidence` still marks it as CRFB's extrapolation.
6. **`x5` = −339 / −224**, including the $350B of reconciliation money, as its description says. The discretionary-only reading (−284 / −224) is recorded in the extract as `x5-discretionary-only`.

### 10.5 Feasibility, new arithmetic

**Before the decisions** (verified numbers, old structure), the spending-only maximum was **758 / 1,690**: **−32** in FY2030, +320 in FY2036. The rule failed in the near year. FY2036 stopped being the binding year because CBO's values are more back-loaded than our estimates.

**After the decisions**, the spending-only maximum is the same plan in both years:

| Option | FY2030 | FY2036 |
|---|---|---|
| `o1` President's nondefense cuts (excludes `i1`, `o3`, `o7`) | 205 | 459 |
| `o4` farm subsidies | 13 | 13 |
| `o5` veterans' means test | 54 | 68 |
| `d1` Pentagon cut (excludes `d3`–`d5`) | 125 | 293 |
| `h4` + `h5` Medicaid match changes (beat `h2`'s 64/150) | 134 | 162 |
| `h18` Medicaid administrative match | 9 | 12 |
| `h6` Part B premiums | 40 | 101 |
| `h7` MA benchmarks | 51 | 89 |
| `h15` MA coding adjustment to 20% | 93 | 146 |
| `h9` site-neutral | 17 | 30 |
| `h12` GME grant | 9 | 26 |
| `h13` bad debt | 6 | 7 |
| `h17` 340B payments | 10 | 14 |
| `h19` 340B eligibility | 4 | 6 |
| `h14` cost-sharing/Medigap | 17 | 22 |
| `h16` sequester extension | 0 | 43 |
| `s4` retirement age 70 | 1 | 50 |
| `s5` chained CPI | 18 | 65 |
| `s10` flat benefit, 125% of poverty | 22 | 193 |
| `s11` SSDI work test | 4 | 12 |
| **Total** | **832** (target 790, **+42**) | **1,811** (target 1,370, **+441**) |

**Tax-only maximum: 2,010 / 2,622** (+1,220 / +1,252).
- Plan: `h11`, `s1`, `r1`, `r4`, `r7`, `r9`, `r14`, `r11`, `r21`, `r19`, `r16`, `r17`, `r18`, `t2`, `t3`.
- As before, stacking overstates it.

**Per-category maximums** (savings options only):

| Category | Spending FY2030 / FY2036 | Tax FY2030 / FY2036 |
|---|---|---|
| Domestic Programs and Foreign Aid | 272 / 540 | — |
| Defense | 125 / 293 | — |
| Health Care | 390 / 658 | 94 / 235 |
| Social Security | 45 / 320 | 195 / 226 |
| Existing Taxes | — | 710 / 891 |
| New Taxes and Tariffs | — | 1,011 / 1,270 |

**Fragility.** The binding year is now **FY2030**. Spending-only worst-year margins, each change applied alone:

| Change | FY2030 | FY2036 |
|---|---|---|
| As shipped | **+42** | +441 |
| Without `h15` (CRFB's extrapolation; falls back to `h8`) | **−37** | +317 |
| Without `h19` (40% revenue) | +38 | +435 |
| Without `h14` (2024-volume score) | +25 | +419 |
| Without `s10` (falls back to `s8`) | +29 | +348 |
| Without `h16` (CRFB) | +42 | +398 |
| Without `h17`, `h18`, `h19` (MA split only) | +19 | +409 |
| `h4`/`h5` treated as exclusive | **−24** | +356 |
| `h15` at the old split (99/140) | +48 | +435 |

**Feasibility still rests on `h15`**, which is not a CBO number. Without it, no spending-only plan closes FY2030. That is the main remaining risk in the content.

The test counts `h19` as fully spending (the rule filters on `kind`), though about 40% of it is revenue. That is worth 2 in FY2030 and doesn't change the result.

### 10.6 What remains unverified, and why

- **Not in CBO's files, so not checked against them** (16 options; their `confidence` doesn't start with `CBO-yr`):
  - **Rough researcher calculations:** `o2` and `d2` (freezes, computed from FY2026 levels), `d3` (Golden Dome) and `x2`. CBO has no corresponding option.
  - **`h14`:** a Dec 2024 CBO option (60904), scaled. The 2026 volume has no update, so it remains a pre-OBBBA score.
  - **`h15`, `h16`, `s3`, `t2`, `t3`, `x4`, `x6`:** CRFB.
    - `h15`'s total is CRFB's extrapolation; only its year pattern is now CBO's.
    - CBO's Option 63 scores only a 2-point tariff (`t1`), so CBO's file has no better number for `t2`'s 10%.
    - CBO's Option 49 has no 90%-of-wages alternative for `s3`, and CBO has no sequester option for `h16`.
  - **`r21`:** JCT's score of the OBBBA provision.
  - **`r11`:** scaled. CBO has only 23%, and the 28% figure is our scaling of CBO's 2-point values.
  - **`x1`:** CBO, Sept 2025, a 10-year total only; that publication isn't among the files. **`x3`:** CBPP from CBO.
- **Single-year values in that group are still estimates**, spread from 10-year totals (`h14`, `h16`, `s3`, `t2`, `t3`, `x1`, `x3`, `x4`, `x6`, `r21`).
- **Six option URLs are inferred** from the id sequence (§10.1).
- **Baselines differ slightly.** The 62259 options are scored against the Feb 2026 baseline updated for legislation through June 10. The 62385 figures are measured against CBO's June "updated spending projections". Neither includes the July tariff adjustment that our gap uses. The one exception is Option 63 (`t1`), which CBO measured against tariff policy as of July 31, 2026. The differences are small next to the option values, and the gap itself was not re-derived here.
- **Interactions aren't estimated.** CBO scores each option alone and gives no combined estimates for the pairs we allow (`h4`+`h5`, `h7`+`h8`/`h15`, `h17`+`h19`). The notes cover this.
- **The CIT forced-labor tariff ruling** (§1) is still open, and so is the baseline risk it carries.
