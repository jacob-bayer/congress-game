"""Extract year-by-year deficit effects from CBO's data workbooks (docs/05, "Re-extract from CBO").

Output: the CBO-sourced fact series, in the same shape as data/facts/options.json (`{"options":
{<fact id>: {kind, taxShare?, values, total10, source, confidence, method?, verifiedOn, notes?}}}`),
so a re-extract can be diffed against the committed facts.

Inputs (read-only, cell values only; the files are untrusted data, nothing in them is executed):
  xlsx            CBO 62259, "Options for Reducing the Deficit: 2027 to 2036" data tables
  --pb-xlsx       CBO 62385, "An Analysis of Spending Proposals in the President's 2027 Budget" data
                  (needed for o1 and x5)
  --out           write the fact series to this file (default: stdout); never data/facts/options.json
  --diff          compare with data/facts/options.json and print every change; exit 1 if any
  --extract       also write the full research extract (records, derived, candidates, catalog)
  --hash          extra files to fingerprint in the research extract (e.g. the PDFs); repeatable

Run isolated (openpyxl comes from uv; -I keeps the working directory off the import path):
  uv run --with openpyxl python -I scripts/extract-cbo.py \
      .scratches/cbo-2026-12/62259-budget-options-data.xlsx \
      --pb-xlsx .scratches/cbo-2026-12/62385-data.xlsx --diff data/facts/options.json

SIGN CONVENTION OF THE OUTPUT: `values` and `total10` are deficit REDUCTIONS in billions of nominal
dollars (positive = the deficit goes down). `cboValues` keep CBO's own signs. In 62259, CBO shows
negative outlay and "Decrease (-) in the deficit" numbers for savings and positive revenue numbers
for revenue gains, so values = -cbo for outlay/deficit lines and +cbo for revenue lines. In 62385
Table 1, positive = more outlays, so values = -cbo.

Rows are matched by CBO option number plus label regexes (never by hard-coded row number), so a
re-issued workbook with shifted rows still matches, and an ambiguous or missing match is an error.
The sheet and row actually used are recorded.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import re
import sys
from pathlib import Path

import openpyxl  # type: ignore  # provided by `uv run --with openpyxl`

YEARS = [str(y) for y in range(2027, 2037)]
TARGET_YEARS = ("2030", "2036")
OPTION_SHEETS = ["Mandatory Spending", "Discretionary Spending", "Revenues"]
FOOT = r"[a-e]?$"  # CBO appends footnote letters to some labels ("Outlaysa")

OUTLAYS = r"^Outlays" + FOOT
MANDATORY = r"^Change in mandatory outlays" + FOOT
DEFICIT = r"^Decrease \(-\) in the deficit$"

# Our option ids -> CBO rows. `alt`: regex on the alternative heading (None = no constraint).
# `line`: regex on the row label. `lines`: several rows summed (a net effect).
MATCHES = [
    # Chapter 2, mandatory spending
    dict(id="o4", option=1, line=MANDATORY),
    dict(id="h1", option=6, alt=r"^Caps on overall spending", line=DEFICIT),
    dict(id="h2", option=6, alt=r"^Caps on spending per enrollee / .*based on the CPI-U$", line=DEFICIT),
    dict(id="h4", option=7, alt=r"^Remove the FMAP floor$", line=DEFICIT),
    dict(id="h5", option=7, alt=r"^Reduce the matching rate for enrollees made eligible by the ACA$", line=DEFICIT),
    dict(id="h13", option=8, line=r"^Eliminate the coverage of allowable bad debt$"),
    dict(id="h12", option=9, line=r"based on the CPI-U$"),
    dict(id="h6", option=10, line=MANDATORY),
    dict(id="h18", option=7, alt=r"administrative services$", line=MANDATORY,
         note="Added Dec 24 (lead decision, fix 2). Caps (h1/h2) and the FMAP changes (h4/h5) apply to medical services, so no excludes."),
    dict(id="h17", option=12, line=r"minus 22\.5 percent", note="Added Dec 24 (lead decision, fix 2)."),
    dict(id="h19", option=13, alt=r"to 18 percent$", line=DEFICIT, taxShare=0.4,
         note="Added Dec 24 (lead decision, fix 2). Revenue is about 39% of the deficit effect in 2030 and 2036 (rows 221/222), so taxShare 0.4."),
    dict(id="h9", option=14, line=MANDATORY),
    dict(id="h7", option=15, line=r"^Reduce benchmarks .* by 10\.0 percent$"),
    dict(id="h8", option=15, line=r"^Increase the across-the-board reduction .* from 5\.9 percent to 8\.0 percent$"),
    dict(id="s7", option=17, line=r"50th percentile of earners and reduce PIA factors over 5 years$"),
    dict(id="s8", option=18, line=r"150 percent of the federal poverty guidelines$"),
    dict(id="s10", option=18, line=r"125 percent of the federal poverty guidelines$"),
    dict(id="s4", option=19, line=MANDATORY),
    dict(id="s11", option=20, line=MANDATORY),
    dict(id="o5", option=21, line=MANDATORY),
    dict(id="s5", option=22, line=DEFICIT),
    # Chapter 3, discretionary spending (outlays, not budget authority)
    dict(id="d1", option=23, line=OUTLAYS),
    dict(id="d4", option=26, line=OUTLAYS),
    dict(id="d5", option=30, line=OUTLAYS),
    dict(id="i1", option=32, line=OUTLAYS),
    dict(id="o7", option=35, alt=r"additional 1\.0 percentage point$", lines=[OUTLAYS, MANDATORY],
         note="Net effect: discretionary outlays plus the increase in mandatory outlays from lost intragovernmental receipts (CBO's table note)."),
    dict(id="o3", option=36, line=OUTLAYS),
    # Chapter 4, revenues
    dict(id="r1", option=37, line=r"in all tax brackets by 2 percentage points$"),
    dict(id="r2", option=37, line=r"in the two highest tax brackets by 2 percentage points$"),
    dict(id="r4", option=38, line=r"above \$100,000 for single filers"),
    dict(id="r5", option=38, line=r"above \$300,000 for single filers"),
    dict(id="r14", option=40, line=r"^Eliminate itemized deductions$"),
    dict(id="r13", option=40, line=r"^Limit the tax benefit of itemized deductions to 22 percent of their total value$"),
    dict(id="h11", option=41, alt=r"^Limit the income and payroll tax exclusion .* 50th percentile", line=DEFICIT),
    dict(id="h10", option=41, alt=r"^Limit the income and payroll tax exclusion .* 75th percentile", line=DEFICIT),
    dict(id="r7", option=46, line=DEFICIT),
    dict(id="r9", option=47, line=r"^Enact carryover basis for assets held until death$"),
    dict(id="r18", option=48, line=r"^Impose a payroll tax of 2 percent on all earnings$"),
    dict(id="s1", option=49, line=r"^Do not provide additional benefits on earnings above the taxable maximum$"),
    dict(id="s2", option=49, line=r"^Provide benefits on all taxed earnings" + FOOT),
    dict(id="r10", option=51, line=DEFICIT),
    dict(id="r19", option=59, line=r"gasoline by 15 cents per gallon and on diesel fuel by 20 cents"),
    dict(id="r16", option=60, line=r"^Apply a 5 percent VAT to a broad base$"),
    dict(id="r15", option=60, line=r"^Apply a 5 percent VAT to a narrow base$"),
    dict(id="r17", option=61, line=r"^Apply a \$15 tax per metric ton .* by 8 percent$"),
    dict(id="t1", option=63, line=DEFICIT),
]

# CBO lines not used in the game that are candidates for spending-side feasibility fixes (or that
# document an alternative we chose not to use).
CANDIDATES = [
    dict(cand="cbo12-asp", option=12, line=r"to a drug’s average sales price and end", overlaps="Alternative of h17 (same parameter, smaller cut)."),
    dict(cand="cbo07-dc-fmap", option=7, alt=r"District of Columbia$", line=DEFICIT, overlaps="Another alternative of Option 7."),
    dict(cand="cbo13-dsh-15", option=13, alt=r"to 15 percent$", line=DEFICIT, overlaps="Alternative of h19 (same parameter, lower threshold)."),
    dict(cand="cbo05-tricare-for-life", option=5, line=r"^Total$", overlaps="None in the game."),
    dict(cand="cbo11-part-b-addon", option=11, line=MANDATORY, overlaps="None in the game."),
    dict(cand="cbo04-fehb-voucher-cpi", option=4, alt=r"based on the CPI-U$", line=r"^Decrease \(-\) in the deficit from changes in mandatory outlays and revenues",
         overlaps="Mandatory part only. A further discretionary saving of similar size would overlap o1/o2."),
    dict(cand="cbo04-fehb-voucher-chained", option=4, alt=r"chained CPI-U$", line=r"^Decrease \(-\) in the deficit from changes in mandatory outlays and revenues",
         overlaps="Mandatory part only. A further discretionary saving of similar size would overlap o1/o2."),
    dict(cand="cbo03-gse-both", option=3, line=r"^Increase guarantee fees and decrease loan limits", overlaps="None in the game."),
    dict(cand="cbo16-school-meals", option=16, line=MANDATORY, overlaps="None in the game."),
    dict(cand="cbo06-per-enrollee-cpi-plus-1", option=6, alt=r"plus 1 percentage point$", line=DEFICIT, overlaps="Retired id h3; alternative of h1/h2."),
    dict(cand="cbo17-70th-9yr", option=17, line=r"70th percentile of earners", overlaps="Alternative of s7."),
    dict(cand="cbo17-50th-9yr", option=17, line=r"50th percentile of earners and reduce PIA factors over 9 years$", overlaps="Alternative of s7."),
    dict(cand="cbo34-pell", option=34, lines=[OUTLAYS, MANDATORY], overlaps="Discretionary part overlaps o1/o2."),
    dict(cand="cbo33-americorps", option=33, line=OUTLAYS, overlaps="Nondefense discretionary: overlaps o1/o2."),
    dict(cand="cbo02-base-acres", option=2, line=MANDATORY, overlaps="Overlaps o4 (eliminating Title I)."),
    dict(cand="cbo35-pay-0.5", option=35, alt=r"additional 0\.5 percentage points$", lines=[OUTLAYS, MANDATORY], overlaps="Alternative of o7."),
    dict(cand="cbo64-fers", option=64, line=DEFICIT, overlaps="CBO files it as a revenue option (retired id o8)."),
]

# 62385 Table 1 rows (positive = more outlays).
PB_MATCHES = [
    dict(id="o1", rows=["Nondefense"],
         note="Table 1, 'Changes to discretionary spending proposed in the President's budget': Nondefense outlays."),
    dict(id="x5", rows=["Defense", "Provide additional funding through the reconciliation process for the Department of Defense"],
         note="Discretionary defense outlays plus the proposed $350B of mandatory DoD funding through reconciliation (both are part of the $1.5T 2027 request)."),
    dict(id="x5-discretionary-only", rows=["Defense"], note="Alternative reading of x5 that leaves out the reconciliation funding."),
]


def half_up(x: float) -> int:
    from decimal import ROUND_HALF_UP, Decimal
    return int(Decimal(repr(round(x, 6))).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def derived(records: list[dict]) -> list[dict]:
    """Shipped options whose numbers are not CBO's but are built on a CBO series."""
    by = {r["id"]: r for r in records}
    r10, h8 = by["r10"], by["h8"]
    r11_vals = [round(v / 2 * 7 * 0.9, 3) for v in r10["values"]]
    h15_vals = [round(900 * v / h8["total10"], 3) for v in h8["values"]]
    return [
        {"id": "r11", "kind": "tax", "confidence": "scaled", "basedOn": "r10", "locator": r10["locator"],
         "method": "CBO's year values for a 2-point corporate rate increase (option 51), halved per point, x7 for 28 percent, minus 10 percent for behavior. Not a CBO estimate (Tax Foundation scores 28 percent at $1.41T).",
         "sourceId": "cbo-options-2026", "years": YEARS, "values": r11_vals, "total10": round(sum(r11_vals), 3),
         "shipped": {y: half_up(r11_vals[YEARS.index(y)]) for y in TARGET_YEARS}},
        {"id": "h15", "kind": "spending", "confidence": "secondary", "sourceId": "crfb-offsets-bank", "basedOn": "h8", "locator": h8["locator"],
         "method": "CRFB's $900B 10-year total (a linear extension of CBO's 8 percent alternative to a 20 percent coding adjustment), spread over the years on the year pattern of CBO's 8 percent alternative (option 15, which starts Jan 2029). The total is CRFB's extrapolation, not a CBO estimate.",
         "years": YEARS, "values": h15_vals, "total10": 900.0,
         "shipped": {y: half_up(h15_vals[YEARS.index(y)]) for y in TARGET_YEARS}},
    ]


DECISIONS = [
    "General rule (lead, Dec 24): CBO alternatives that change different parameters may be combined (no combined CBO estimate; the notes say interacting options overstate somewhat). Different levels of the same parameter stay in a choose-one-or-none group.",
    "h4 + h5 stay combinable: CBO lists them as alternatives of option 7, but they change different parameters (the FMAP floor vs. the expansion-adult match).",
    "Medicare Advantage: h7 (benchmarks) is combinable with a coding adjustment; h8 (8%) and h15 (20%) stay one exclusive group (g-ma-coding).",
    "Added h17 (option 12), h18 (option 7, first alternative), h19 (option 13, second alternative, taxShare 0.4). None excludes another option.",
    "x5 counts the proposed $350B of mandatory reconciliation funding for the Pentagon as well as discretionary defense outlays (-339/-224); x5-discretionary-only (-284/-224) is recorded but not shipped.",
    "h15 uses CBO's year pattern for the 8% alternative (93/146) instead of the earlier assumed profile (99/140).",
]


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def text(v) -> str:
    return "" if v is None else str(v).strip()


def num(v):
    """A CBO cell: a number, '*' (a small amount CBO rounds to zero; see the table note), or blank."""
    if isinstance(v, (int, float)):
        return float(v), False
    if text(v) == "*":
        return 0.0, True
    return None, False


def parse_options(path: Path) -> dict[int, dict]:
    """Every option block: {number: {title, sheet, effective, rows: [{row, alt, label, raw, raw5, raw10, star}]}}.

    Layout: 'Option N' in column A, the title on the next non-empty row, a 'Billions of dollars' row
    with 2027..2036 in columns D..M and the 5- and 10-year totals in N and O. An alternative heading
    sits in column D with no numbers; a sub-heading sits in column A with no numbers. Notes start at
    'Data source:' and the block ends at 'Back to Table of Contents'.
    """
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    options: dict[int, dict] = {}
    for sheet in OPTION_SHEETS:
        ws = wb[sheet]
        cur = None
        state = "title"
        group: str | None = None
        sub: str | None = None
        for r, row in enumerate(ws.iter_rows(values_only=True), start=1):
            cells = (list(row) + [None] * 15)[:15]
            a = text(cells[0])
            m = re.fullmatch(r"Option (\d+)", a)
            if m:
                n = int(m.group(1))
                if n in options:
                    raise SystemExit(f"Option {n} appears twice")
                cur = {"number": n, "sheet": sheet, "headerRow": r, "title": None, "effective": None, "rows": []}
                options[n] = cur
                group = sub = None
                state = "title"
                continue
            if cur is None:
                continue
            if a.startswith("Back to Table of Contents"):
                cur = None
                continue
            if state == "title":
                if a:
                    cur["title"] = a
                    state = "head"
                continue
            if a.startswith("Billions of dollars"):
                got = [text(c) for c in cells[3:13]]
                if got != YEARS:
                    raise SystemExit(f"{sheet} row {r}: unexpected year header {got}")
                state = "data"
                continue
            if a.startswith("Data source"):
                state = "notes"
            if state == "notes":
                if a.startswith("This option would take effect"):
                    cur["effective"] = a
                continue
            vals = [num(c) for c in cells[3:15]]
            label = " ".join(t for t in (text(cells[0]), text(cells[1]), text(cells[2])) if t)
            if any(v is not None for v, _ in vals):
                cur["rows"].append({
                    "row": r, "alt": " / ".join(x for x in (group, sub) if x) or None, "label": label,
                    "raw": [v for v, _ in vals[:10]], "raw5": vals[10][0], "raw10": vals[11][0],
                    "star": [YEARS[i] for i, (_, s) in enumerate(vals[:10]) if s],
                })
                continue
            heading = text(cells[3])
            if heading and not label:
                group, sub = heading, None
            elif label and not re.match(r"^(Change in|Budget authority|Spending authority|Decrease \(-\)|Increase or decrease)", label):
                sub = label
    return options


def find_row(options, option: int, alt: str | None, line: str) -> tuple[dict, dict]:
    blk = options.get(option)
    if blk is None:
        raise SystemExit(f"Option {option} not found in the workbook")
    rows = [x for x in blk["rows"]
            if re.search(line, x["label"], re.I) and (alt is None or (x["alt"] and re.search(alt, x["alt"], re.I)))]
    if len(rows) != 1:
        listing = "\n  ".join(f"row {x['row']}: alt={x['alt']!r} label={x['label']!r}" for x in blk["rows"])
        raise SystemExit(f"Option {option}: {len(rows)} rows match alt={alt!r} line={line!r}. Rows:\n  {listing}")
    return blk, rows[0]


def revenue_line(label: str) -> bool:
    return bool(re.match(r"^Change in revenues", label))


GENERIC_LABELS = re.compile(r"^(Outlays|Change in mandatory outlays|Decrease \(-\) in the deficit|Total)" + FOOT)


def record_for(options, spec: dict, key: str) -> dict:
    lines = spec.get("lines") or [spec["line"]]
    found = [find_row(options, spec["option"], spec.get("alt"), ln) for ln in lines]
    if not found:
        raise SystemExit(f"{spec[key]}: no rows to read")
    blk = found[0][0]
    parts = [row for _, row in found]
    values = [0.0] * 10
    cbo_values = [0.0] * 10
    total10 = 0.0
    for p in parts:
        s = 1 if revenue_line(p["label"]) else -1
        for i in range(10):
            values[i] += s * (p["raw"][i] or 0.0)
            cbo_values[i] += p["raw"][i] or 0.0
        total10 += s * (p["raw10"] or 0.0)
    first = parts[0]
    alternative = first["alt"] or (None if GENERIC_LABELS.match(first["label"]) else first["label"])
    rec = {
        key: spec[key],
        "sourceId": "cbo-options-2026",
        "cboOption": spec["option"],
        "cboTitle": blk["title"],
        "alternative": alternative,
        "sheet": blk["sheet"],
        "rows": [p["row"] for p in parts],
        "rowLabels": [p["label"] for p in parts],
        "locator": f"62259 data, sheet '{blk['sheet']}', Option {spec['option']}, row{'s' if len(parts) > 1 else ''} "
                   + " + ".join(str(p["row"]) for p in parts),
        "effective": blk["effective"],
        "years": YEARS,
        "cboValues": [round(v, 3) for v in cbo_values] if len(parts) == 1 else [p["raw"] for p in parts],
        "values": [round(v, 3) for v in values],
        "total10": round(total10, 3),
        "sumOfYears": round(sum(values), 3),
        "starYears": sorted({y for p in parts for y in p["star"]}),
    }
    rec["kind"] = "tax" if blk["sheet"] == "Revenues" else "spending"
    rec["confidence"] = "cbo-year"
    rec["shipped"] = {y: half_up(rec["values"][YEARS.index(y)]) for y in TARGET_YEARS}
    for k in ("note", "overlaps", "taxShare"):
        if spec.get(k) is not None:
            rec[k] = spec[k]
    return rec


def parse_pb(path: Path) -> list[dict]:
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    ws = wb["Table 1"]
    header = None
    rows: dict[str, list] = {}
    for r, row in enumerate(ws.iter_rows(values_only=True), start=1):
        cells = list(row)
        if len(cells) > 2 and text(cells[1]) == "2026" and text(cells[2]) == "2027":
            header = [text(c) for c in cells]
            continue
        label = text(cells[0]) if cells else ""
        if header and label and len(cells) > 13 and isinstance(cells[2], (int, float)):
            rows.setdefault(label, []).append((r, cells))
    if header is None or header[2:12] != YEARS or not header[13].startswith("2027"):
        raise SystemExit(f"62385 Table 1: unexpected header {header}")
    out = []
    for spec in PB_MATCHES:
        values, cbo_values, total10, found = [0.0] * 10, [0.0] * 10, 0.0, []
        for lab in spec["rows"]:
            hits = rows.get(lab, [])
            if len(hits) != 1:
                raise SystemExit(f"62385 Table 1: {len(hits)} rows labelled {lab!r}")
            r, cells = hits[0]
            found.append(r)
            for i in range(10):
                cbo_values[i] += float(cells[2 + i])
                values[i] -= float(cells[2 + i])
            total10 -= float(cells[13])
        out.append({
            "id": spec["id"], "sourceId": "cbo-presidents-budget-2027", "sheet": "Table 1", "rows": found, "rowLabels": spec["rows"],
            "locator": "62385 data, sheet 'Table 1', row" + ("s " if len(found) > 1 else " ") + " + ".join(map(str, found)),
            "years": YEARS, "cboValues": [round(v, 3) for v in cbo_values], "values": [round(v, 3) for v in values],
            "total10": round(total10, 3), "sumOfYears": round(sum(values), 3), "note": spec["note"],
            "kind": "spending", "confidence": "cbo-year",
            "shipped": {y: half_up(values[YEARS.index(y)]) for y in TARGET_YEARS} if spec["id"] != "x5-discretionary-only" else None,
        })
    return out


NOT_SHIPPED = "Not shipped: an alternative reading kept for reference."
# Fields the extractor owns. source.url (a confirmed deep link), verifiedOn and notes are not diffed.
DIFFED = ("kind", "taxShare", "values", "total10", "source.sourceId", "source.locator", "confidence", "method")


def locator_for(rec: dict) -> str:
    """The CBO option number comes first: it is the primary reference (docs/05)."""
    head = f"CBO option {rec['cboOption']}" if rec.get("cboOption") else None
    if head and rec.get("cboTitle"):
        head = f"{head} ({rec['cboTitle']})"
    alt = f"alternative: {rec['alternative']}" if rec.get("alternative") else None
    return "; ".join(p for p in (head, alt, rec["locator"]) if p)


def to_fact(rec: dict, verified_on: str) -> dict:
    """One record in data/facts/options.json's shape (without source.url, which needs a confirmed link)."""
    fact: dict = {"kind": rec["kind"]}
    if rec.get("taxShare") is not None:
        fact["taxShare"] = rec["taxShare"]
    fact["values"] = dict(zip(rec["years"], rec["values"]))
    fact["total10"] = rec["total10"]
    fact["source"] = {"sourceId": rec.get("sourceId", "cbo-options-2026"), "locator": locator_for(rec)}
    fact["confidence"] = rec["confidence"]
    if rec.get("method"):
        fact["method"] = rec["method"]
    fact["verifiedOn"] = verified_on
    notes = [rec.get("effective"), rec.get("note"),
             f"Derived from {rec['basedOn']}." if rec.get("basedOn") else None,
             NOT_SHIPPED if rec.get("shipped", True) is None else None]
    if any(notes):
        fact["notes"] = " ".join(n for n in notes if n)
    return fact


def field(fact: dict, path: str):
    value = fact
    for part in path.split("."):
        value = value.get(part) if isinstance(value, dict) else None
    return value


def diff_facts(new: dict, committed_path: Path) -> list[str]:
    committed = json.loads(committed_path.read_text(encoding="utf-8"))["options"]
    changes = []
    for fid, fact in new.items():
        old = committed.get(fid)
        if old is None:
            changes.append(f"{fid}: new fact (not in {committed_path})")
            continue
        for path in DIFFED:
            a, b = field(old, path), field(fact, path)
            if path == "values" and isinstance(a, dict) and isinstance(b, dict):
                for y in sorted(set(a) | set(b)):
                    if a.get(y) != b.get(y):
                        changes.append(f"{fid}.values[{y}]: {a.get(y)} -> {b.get(y)}")
            elif a != b:
                changes.append(f"{fid}.{path}: {a!r} -> {b!r}")
    return changes


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("xlsx", type=Path, help="CBO 62259 options data workbook")
    ap.add_argument("--pb-xlsx", type=Path, help="CBO 62385 President's budget data workbook")
    ap.add_argument("--out", type=Path, help="write the fact series here (default: stdout)")
    ap.add_argument("--diff", type=Path, help="data/facts/options.json to compare with")
    ap.add_argument("--extract", type=Path, help="also write the full research extract here")
    ap.add_argument("--hash", action="append", default=[], type=Path)
    args = ap.parse_args(argv)
    args.options_xlsx = args.xlsx
    committed = Path(__file__).resolve().parent.parent / "data" / "facts" / "options.json"
    if args.out and args.out.resolve() == committed:
        raise SystemExit("--out would overwrite data/facts/options.json, which also holds the non-CBO facts and the confirmed "
                         "URLs. Write the series elsewhere and apply the --diff changes by hand.")

    options = parse_options(args.options_xlsx)
    records = [record_for(options, m, "id") for m in MATCHES]
    candidates = [record_for(options, c, "cand") for c in CANDIDATES]
    pb = parse_pb(args.pb_xlsx) if args.pb_xlsx else []

    files = [args.options_xlsx] + ([args.pb_xlsx] if args.pb_xlsx else []) + list(args.hash)
    out = {
        "generated": dt.date.today().isoformat(),
        "generator": "scripts/extract-cbo.py",
        "optionPageUrls": "CBO's per-option pages are https://www.cbo.gov/budget-options/<62947 + option number>: every id known from secondary sources fits; options 7, 12, 13, 14, 26 and 59 are inferred from that sequence.",
        "signConvention": "values and total10: deficit reduction in billions of nominal dollars, positive = the deficit goes down. "
                          "cboValues: CBO's own signs (62259: negative outlays / negative 'Decrease (-) in the deficit' and positive revenues reduce the deficit; "
                          "62385 Table 1: positive = more outlays). Cells CBO shows as '*' (a small amount) are read as 0 and listed in starYears.",
        "fiscalYears": YEARS,
        "sourceFiles": [{"file": p.name, "sha256": sha256(p), "bytes": p.stat().st_size} for p in files],
        "sources": {
            "cbo-options-2026": {"title": "CBO, Options for Reducing the Deficit: 2027 to 2036 (December 2026)",
                                  "url": "https://www.cbo.gov/publication/62259", "dataFile": args.options_xlsx.name},
            "cbo-presidents-budget-2027": {"title": "CBO, An Analysis of Spending Proposals in the President's 2027 Budget (June 2026)",
                                            "url": "https://www.cbo.gov/publication/62385",
                                            "dataFile": args.pb_xlsx.name if args.pb_xlsx else None},
            "crfb-offsets-bank": {"title": "Committee for a Responsible Federal Budget, Budget Offsets Bank", "url": "https://www.crfb.org/our-work/issues/budget-offsets-bank"},
        },
        "records": records + pb,
        "derived": derived(records),
        "decisions": DECISIONS,
        "candidates": candidates,
        "catalog": [
            {"cboOption": n, "title": b["title"], "sheet": b["sheet"], "effective": b["effective"],
             "rows": [{"row": x["row"], "alt": x["alt"], "label": x["label"], "cboValues": x["raw"], "cboTotal10": x["raw10"]} for x in b["rows"]]}
            for n, b in sorted(options.items())
        ],
    }
    if args.extract:
        args.extract.write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    facts = {r["id"]: to_fact(r, out["generated"]) for r in out["records"] + out["derived"]}
    series = {"$comment": f"CBO-sourced fact series from {', '.join(f.name for f in files[:2])}, by scripts/extract-cbo.py. Same shape as data/facts/options.json.",
              "options": facts}
    js = json.dumps(series, indent=2, ensure_ascii=False) + "\n"
    if args.out:
        args.out.write_text(js, encoding="utf-8")
    elif not args.diff:
        sys.stdout.write(js)

    if args.diff:
        changes = diff_facts(facts, args.diff)
        for c in changes:
            print(c)
        print(f"{len(changes)} change(s) against {args.diff} across {len(facts)} CBO-sourced facts", file=sys.stderr)
        sys.exit(1 if changes else 0)


if __name__ == "__main__":
    main()
