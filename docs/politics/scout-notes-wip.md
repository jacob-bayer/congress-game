# Scout: work-in-progress notes (Dec 24, 2026)

So the next session can resume `data/facts/positions.json`. The report is `scout-2026-12.md`.

## State

- `data/facts/positions.json` has **42 draft records**. Every quote was checked by script against the archived text (0 misses). `reviewers` is `["scout"]` only, so the records are drafts. Next step: fact-checker's mirror-question pass, which adds `"fact-checker"` to each record it accepts.
- Areas: engineer's 24 (`data/content/politics-2026.json`), used unchanged. Every shipped option id is in exactly one area. `x5-discretionary-only` is not mapped (not a shipped option).
- 23 manifest entries were added (ids ending `-2026-12`, `-2026-11`, etc.). Local copies are in `.scratches/scout-2026-12/arch/` (main checkout), with sha256 in the manifest.
- Not yet run on the final file: `pnpm test` with engineer's `validatePositions` (its guard test lands in engineer's step 2).

## Coverage (records by stance/evidence)

| Role | Records | Areas touched (of 24) | Stance/evidence |
|---|---|---|---|
| president | 12 | 11 | wants/formal 2, wants/official 2, open/official 1, opposes/formal 2, opposes/official 2, opposes/inferred 3 |
| house-majority | 9 | 8 | wants/reported 4, opposes/reported 1, opposes/official 2, opposes/inferred 2 |
| house-minority | 4 | 4 | opposes/official 1, opposes/inferred 3 |
| senate-majority | 11 | 10 | wants/reported 4, open/reported 1, opposes/reported 1, opposes/official 3, opposes/inferred 2 |
| senate-minority | 6 | 6 | divided/reported 1, opposes/official 3, opposes/inferred 2 |

There is no record for any role in foreign-aid, farm-subsidies, veterans-disability, medicare-payments, medicare-beneficiaries, health-tax-exclusion, payroll-tax-cap, itemized-deductions, business-taxes, energy-taxes or new-taxes.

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

## Open calls for review

- `pres-ss-benefits` is coded `opposes` (official, repeated). It could be `rules-out` under §4.1 (official + repeated), but no document says "no benefit cuts" in so many words. Left for the user.
- `pres-tariff-repeal` rests on a vague spokesman line, plus the fact that the administration imposed the tariffs. It may be better as `none`.
- `hmaj-defense-increase` quotes only the fact sheet's heading "Wrong on Priorities". It's thin.
- Tariff votes by Republicans are not coded. Six House Republicans voted to repeal the Canada tariffs (Feb 2026), and the Senate passed Wyden's repeal resolutions in Oct 2025. Both votes were on the IEEPA-era tariffs, not the replacement tariffs in x6, so the fit is directional at best and the members may have left. Candidate `divided` bloc notes.

## Leads not yet coded (fetched or found; need a second outlet or an archive)

- **Senate Democrats on payroll-tax-cap (s1/s2):** AP, Dec 15 [ap-social-security-2026-12]: Wyden "has suggested ... eliminating the payroll tax cap". It needs a second outlet for `reported`. The same AP story covers Merkley's SECURED Act.
- **President on medicare-beneficiaries:** PolitiFact's 2023 quote "I will not lay a finger on Medicare or Social Security." needs a second outlet. The President's Feb 24, 2026 State of the Union ("always protect Social Security, Medicare, Medicaid") is not yet archived or fetched: try presidency.ucsb.edu.
- **President on medicare-payments:** PolitiFact says the administration proposed lower Medicare Advantage payments (a directional lead for h7/h8/h15).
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
- Archive download lists: `.work/scout/arch1.tsv` to `arch4.tsv`; results in `all.out`.
- Scripts:
  - `.work/scout/bin/fetch_arch.py`: downloads the `id_` snapshots and extracts text.
  - `.work/scout/bin/checkq.py`: checks a quote against the text.
  - `.work/scout/gen/build_positions.py`: regenerates positions.json and verifies every quote.
