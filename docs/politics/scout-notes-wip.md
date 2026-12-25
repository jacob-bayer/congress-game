# Scout: work-in-progress notes (Dec 24, 2026)

So the next session can resume `data/facts/positions.json`. The report is `scout-2026-12.md`.

## State

- `data/facts/positions.json` has **55 records**: the 40 left after fact-checker's mirror pass and the lead's two drops (39 accepted, `smaj-snap-restoration` held), plus **15 new drafts** from the Dec 24 second pass. The lead dropped `pres-gas-tax`, so the file now has **54 records**. The staging file `docs/politics/positions-staging.json` was removed after the lead's commit; git history has the batch. After the Dec 24 quote swap (below), fact-checker re-checked `smaj-` and `smin-farm-subsidies` and re-accepted both. It also added `ap-senate-farm-bill-2026-12` to `smin-farm-subsidies` as the non-NYT source for Barrasso's E15 objection. Status: 54 records, 53 accepted; `smaj-snap-restoration` is still held.
- Every quote, and every quoted phrase in a note, was checked by script against the archived text (`.work/scout/gen/stage.py`, 0 misses). `checkq.py` now strips zero-width spaces (the Finance Committee PDFs contain them).
- Areas: engineer's 24 (`data/content/politics-2026.json`), used unchanged. Every shipped option id is in exactly one area. `x5-discretionary-only` is not mapped (not a shipped option).
- Manifest: 23 entries in the first pass, 15 more on Dec 24 (13 for the new records, plus `aaf-fy27-progress-2026-06` and `crfb-approps-watch-fy27`, which existing notes and records cited without an entry). Local copies are in `.scratches/scout-2026-12/arch/` (main checkout), with sha256 in the manifest. The archived CRFB Appropriations Watch copy reads "Updated 9/3/2026", so its manifest date is Sep 3, not Dec 14 as `scout-2026-12.md` says.
- Fact-checker's gaps: (1) r21 records added; (2) AAF manifest entry added; (3) `bd-vought-defense-2026-12` added to `smaj-defense-increase.additionalSources`; (4) the `pres-snap-restoration` signing note is **not** added. No archived source confirms the Dec 23 signing yet (CBS's archived copy, 18:21 UTC on Dec 23, says he "intends to sign" that afternoon).

## Coverage (records by stance/evidence)

| Role | Records | Areas touched (of 24) | Stance/evidence |
|---|---|---|---|
| president | 16 | 15 | wants/formal 3, wants/official 2, open/official 1, opposes/formal 2, opposes/official 3, opposes/reported 1, opposes/inferred 4 |
| house-majority | 10 | 9 | wants/reported 4, opposes/reported 2, opposes/official 2, opposes/inferred 2 |
| house-minority | 7 | 7 | open/official 1, opposes/official 1, opposes/inferred 5 |
| senate-majority | 14 | 13 | wants/reported 4, open/reported 1, open/official 1, opposes/reported 2, opposes/official 4, opposes/inferred 2 |
| senate-minority | 8 | 8 | divided/reported 1, opposes/reported 1, opposes/official 3, opposes/inferred 3 |

Five areas still have no record for any role: veterans-disability, medicare-payments, health-tax-exclusion, itemized-deductions and new-taxes. In each, no public position was found (details below).

## Second pass, Dec 24: the 11 uncoded areas, per role

"None" = no public position found in the sources searched. "Lead" = a source exists but isn't usable yet (no archive, or only one outlet).

| Area | President | House D (maj.) | House R (min.) | Senate D (maj.) | Senate R (min.) |
|---|---|---|---|---|---|
| foreign-aid (i1) | **wants/formal** (FY27 budget: State and international programs −30%) | **opposes/official** (DeLauro on the House GOP bill) | **open/official, directional** (their bill: −6%) | **opposes/official** (Schatz: "That's not going to happen") | None: their draft is $50.11B vs $50.0B in FY26 ("didn't adopt" is not a position, same as o1) |
| farm-subsidies (o4) | **opposes/official** (Truth Social on the farm bill) | **opposes/reported, directional** (united yes vote) | **opposes/inferred** (2025 law; Jordan voted yes) | **opposes/reported, directional** (Schumer's support; all Democrats yes) | **opposes/reported** (Thune) |
| veterans-disability (o5) | None (FY27 budget only says "support for our Nation's veterans") | None | Lead: Bost's TCAVA (passed the House Nov 11) cut future disability pay for tinnitus and sleep apnea. That's not means-testing, and DAV says the cuts were dropped (Stripes, Dec 16, archived as `stripes-va-bill-2026-12`, not cited) | Lead: Blumenthal's June release against those cuts (no archive) | None |
| medicare-payments (h7–h19) | None. CMS proposed MA coding limits and a 0.09% update (Jan 26), then dropped most of them in the final notice (Apr 6) [CRFB, archived as `crfb-cms-ma-2026`, not cited]. Mixed signals, so not coded. The CR's one-month sequester extension (h16) was banked in the Medicare Improvement Fund, not used as deficit reduction: too thin for any role | None | None | None | None |
| medicare-beneficiaries (h6, h14) | **opposes/official, directional** (SOTU: "we will always protect Social Security and Medicare") | None (Jeffries' agenda would *lower* the eligibility age, which isn't h6/h14) | None | None | None |
| health-tax-exclusion (h10, h11) | None | None | None | None | None |
| payroll-tax-cap (s1–s3) | None | None (Larson's Social Security 2100 Act returned in July 2026; he's not leadership, and no Jeffries statement found) | None | **open/official, similar** (Wyden, Aug 5; AP Dec 15) | None (Grassley at a June hearing: the gap "cannot realistically be plugged simply through tax hikes on the wealthy". He's not leadership: lead at best) |
| itemized-deductions (r13, r14) | None | None | None | None | None |
| business-taxes (r10, r11, r21) | **r21 opposes/inferred** (2025-law rule). r10: lead only (2024 campaign promise of 15%, PolitiFact "Stalled"; no 2026 statement) | None | **r21 opposes/inferred** | Lead: the Wyden–Schumer data-center draft (Oct 23) ends 100% bonus depreciation for data centers only (directional for r21). No Wayback copy of the draft, the Akin Gump note or EY's Dec 18 note | **r21 opposes/inferred** |
| energy-taxes (r19, r17) | **r19 opposes/reported, directional** (May 2026 gas-tax holiday). r17: none | None (The Hill: House Democrats "cold" to a holiday, which says nothing about an increase) | None | None | None (Thune on a holiday: "We do have a Highway Trust Fund") |
| new-taxes (r15, r16, r18) | None | None | None | None | None (H.R. 25, the FairTax bill, has a sponsor, not leadership backing) |

**Coding calls for the user**
- **Votes as evidence.** The farm-bill records for the House and Senate majorities rest on party-line yes votes reported by two outlets (`reported`, `directional`). The ladder doesn't name recorded votes, so a vote could also be read as `official`. Applied the same way to both parties.
- **`hmin-foreign-aid` open.** Their own bill cut State 6% and called it "cutting wasteful programs". I coded `open` (directional), not `wants`, because 6% is far from i1's 25%. The mirror: DeLauro's opposition to the same 6% cut is coded `opposes/similar`. In the first pass their 1.3% nondefense cut wasn't coded: the difference is that here the release itself presents the cut as the point.
- **`smaj-payroll-tax-cap` open vs wants.** Wyden proposes payroll tax on billionaires (official) and has suggested ending the cap (AP), but Schumer has said nothing. `open` matches `smaj-top-rates`. `wants` would let it offset opposition under the trade rule.
- **`pres-farm-subsidies`** becomes `formal` once an archived source confirms the Dec 23 signing.
- **`pres-gas-tax`: dropped (lead, Dec 24).** A temporary holiday ("take off the gas tax for a period of time", May 2026) doesn't show a position on a permanent increase (r19). It fails the same thin-evidence bar as `pres-tariff-repeal` and `hmaj-defense-increase`, so the cell reads "No public position found". It's still in `positions-staging.json`; don't re-merge it.
- **Lead decisions (Dec 24):** votes stay `reported`/`directional` for both majorities; `hmin-foreign-aid` stays `open`; `smaj-payroll-tax-cap` stays `open`; `pres-farm-subsidies` keeps `official` until an archived source confirms the Dec 23 signing.
- **Fact-checker, second pass (Dec 24):** accepted all 14 remaining new records. `pres-farm-subsidies` and `smin-farm-subsidies` moved from `similar` to `directional`. Like the majorities' records, they rest on support for the whole bill, so the fit must match. The `pres-farm-subsidies` note had quoted New York Times wording via GV Wire. The repo holds no NYT text, so the note now cites Roll Call's "base acres" line instead.

The asymmetry between the parties is in the sources. Republicans, the 2027 minority, have published no 2027 agenda: there is no Jordan or Thune fiscal statement through Dec 24. Their cells come from the 2026 bills they wrote, the farm-bill statement and inference from the 2025 law. Nothing is padded.

## Inference rule used (one rule, both parties; for fact-checker to confirm)

- **Republicans.** The President, House Republicans and Senate Republicans are read as `opposes`, `inferred`, on options that would reverse the 2025 law they enacted:
  - x2 and x3;
  - the income-tax-rates area, with the President's r2/r5 override to `open` from his May 9, 2025 post (Q4).
- **Democrats.** House and Senate Democrats are read as `opposes`, `inferred`:
  - on x4, which extends a law every Democrat voted against;
  - on the medicaid area (further federal cuts), from their stated reversal agenda.
- The shared source is the White House's Mar 31, 2026 release ("every single Democrat in Congress voted against it").
- Where a direct quote exists, it replaces the inference. Example: Senate Republicans on x3, "it is not a repeal".

**Fact-checker verdict (Dec 24): rule confirmed, with two adjustments.**
1. Apply it to every option that reverses a 2025-law provision. r21 (repeal the permanent 100% expensing, an OBBBA provision per docs/02 §4.6) is missing: the President, House Republicans and Senate Republicans each need an `opposes`, `inferred` record on r21 (business-taxes area, `fit: exact`), the same way x2/x3 are coded. Scout to add.
2. The 2025-law rule is symmetric: Republicans oppose reversing it, Democrats oppose extending it (x4). Neither side gets an inferred `wants`. The Democrats' medicaid-area records rest on a second basis (their own stated reversal agenda, extended to further cuts), not on the 2025-law vote. That's fine, but label it as its own rule. The Republican mirror would be inferring opposition from their own stated agenda. They have published no 2027 agenda, so no records follow from it.
- It doesn't extend to executive actions (the President's own tariffs): see the dropped `pres-tariff-repeal` below.

## Open calls for review

- `pres-ss-benefits`: **decided, stays `opposes`.** `rules-out` needs explicit "no benefit cuts" language for both parties.
- **Lead rule (Dec 24) for `rules-out`:** explicit language, repeated, from the role's leader or from a caucus or official document. One committee chair's statement isn't enough. That's why `smaj-ss-benefits` (Wyden's office) and `smaj-foreign-aid` (Schatz, "That's not going to happen") stay `opposes`. The `smaj-foreign-aid` note now says so.
- **GV Wire (NYT) citations, checked Dec 24:** `smaj-` and `smin-farm-subsidies` cite `gvwire-farm-bill-2026-12` only for Klobuchar and Thune quotes that appear only in the NYT story. I found neither quote in any non-NYT outlet: searches, plus the archived AP story (via abc7news and the Inquirer), KOTA/Dakota News Now and MPR. **Swapped (lead, Dec 24)** to non-NYT sources with different quotes:
  - `smaj-farm-subsidies` now cites `ap-senate-farm-bill-2026-12` (AP, Dec 18, via ABC7 News). Klobuchar said the vote showed that "you can still get things done" in a "crazy political environment".
  - `smin-farm-subsidies` now cites `kota-thune-farm-bill-2026-12` (KOTA via Dakota News Now, Dec 18). Thune on the floor: "The programs that support their operations shouldn’t be one of them." It fits o4 more directly, since it's about the farm programs themselves.
  - `gvwire-farm-bill-2026-12` is removed from `pres-farm-subsidies` and from the manifest (nothing else cited it). Its local copy stays in `.scratches/`.
  - fact-checker re-checked both quotes and hashes and is back on both records.
- **Dropped (lead, Dec 24): `pres-tariff-repeal` and `hmaj-defense-increase`.** Both cells now read "No public position found". `pres-tariff-repeal` quoted a spokesman's general line ("will never waver from putting Americans and America First, whether in trade negotiations…", AP via Boston.com, Nov 16, 2026), which doesn't address repeal. `hmaj-defense-increase` quoted only the section heading "Wrong on Priorities" from the House Budget Democrats' Apr 3, 2026 fact sheet. Recode either one only if a real quote turns up. For House Democrats, the same fact sheet's line "funding an unauthorized war outside of the appropriations process" touches the $350B reconciliation piece only. Don't reuse it for the full x5 level without a second look.
- `smaj-snap-restoration` held by fact-checker: only one outlet (Virginia Mercury, Kaine) carries a Senate Democrat on reversing the SNAP cuts. NPR's Klobuchar line is about the delay. That's short of `reported`. It needs a second outlet, or a decision on `inferred`.
- Tariff votes by Republicans are not coded. Six House Republicans voted to repeal the Canada tariffs (Feb 2026), and the Senate passed Wyden's repeal resolutions in Oct 2025. Both votes were on the IEEPA-era tariffs, not the replacement tariffs in x6, so the fit is directional at best and the members may have left. Candidate `divided` bloc notes.

## Leads not yet coded (fetched or found; need a second outlet or an archive)

- ~~Senate Democrats on payroll-tax-cap~~: coded Dec 24 (`smaj-payroll-tax-cap`, from Wyden's official Aug 5 statement plus AP).
- ~~President on medicare-beneficiaries~~: coded Dec 24 from the State of the Union (NPR transcript, archived).
- **President on medicare-payments:** checked Dec 24. CMS proposed, then mostly dropped, the 2027 MA coding limits. Mixed, so not coded (see the table above).
- **Senate Democrats on r21:** the Wyden–Schumer data-center discussion draft (Oct 23, 2026): `https://www.finance.senate.gov/imo/media/doc/102326_data_center_tax_package_leg_text_discussion_draft.pdf` (file name per Akin Gump). No archive yet.
- **Veterans (o5):** Blumenthal release `https://www.veterans.senate.gov/2026/6/blumenthal-slams-republican-package-slashing-disabled-veterans-benefits` (no archive). TCAVA isn't means-testing, so even archived it's directional at best.
- **House Republicans on tax increases:** Jason Smith (Ways and Means ranking) statement. It's secondhand; find the waysandmeans.house.gov release.
- **Nondefense (o1/o2) for both Republican roles:** their FY2027 bills didn't adopt the 10% cut (House −1.3% [ntu-house-fy27-2026-07]; Senate drafts mostly ≥ FY2026). Not coded, because "didn't adopt" isn't a stated position.
- **Senate Republicans' Senate bill summaries:** ten have no Wayback copy; local copies are in `.scratches/scout-2026-12/senate-sum/`. The URLs are in `scout-2026-12.md` Sources.
- **Not archived (usable only if archived later):**
  - NBC on Schumer (Dec 8): `https://www.nbcnewyork.com/news/national-international/chuck-schumer-legislative-agenda-senate-democrats/6580852/`
  - Spectrum News on Jeffries (Nov 13): "We have to reverse the Medicaid cuts", "we certainly need to extend the Affordable Care Act tax credits", "we have to end the tariffs". `https://baynews9.com/fl/tampa/politics/2026/11/13/democrats-chair-congress-top-committees-2027`
  - KPMG on Wyden's Nov 4 statement ("the ultra-rich and corporations to pay their fair share"): `https://kpmg.com/us/en/taxnewsflash/news/2026/11/wyden-senate-finance-democratic-agenda.html`
  - CBS on Jordan (Nov 12): `https://cbsnews.com/news/jim-jordan-house-republican-leader-democrats/`
  - CRA (Dec 4): `https://cra.org/govaffairs/blog/2026/12/fy27-senate-all/`

## Files

- URL lists and Wayback lookups: `.work/scout/urls.txt`, `urls2.txt`, `wayback.tsv`, `wayback2.tsv` (main checkout, gitignored).
- Archive download lists: `.work/scout/arch1.tsv` to `arch11.tsv`; most results are in `all.out`. `.work/scout/bin/wb.sh <url>...` prints the closest Wayback timestamp.
- Dec 24 batch: `.work/scout/gen/stage.py` checked the 15 new records' quotes and wrote the staging file, which has since been removed. **Don't rerun it.** It predates the review edits (fit changes, the dropped `pres-gas-tax`, the GV Wire swap) and would recreate stale records. `positions.json` is the source now. `gen/manifest_add.py` appended that batch's manifest entries.
- Scripts:
  - `.work/scout/bin/fetch_arch.py`: downloads the `id_` snapshots and extracts text.
  - `.work/scout/bin/checkq.py`: checks a quote against the text.
  - `.work/scout/gen/build_positions.py`: regenerates positions.json and verifies every quote.
