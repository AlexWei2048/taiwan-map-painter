#!/usr/bin/env python3
"""Build archive-only rows against the unchanged 1991 baselines.
Run from the repository root with the full library JPEG as the sole argument.
The original numeric table was transcribed visually; this script is not OCR.
"""
import csv
from decimal import Decimal, ROUND_DOWN, ROUND_HALF_UP
import hashlib
import json
from pathlib import Path
import subprocess
import sys

here = Path(__file__).resolve().parent
def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()
source_digest = "86e7035a9085fd2dd6cdbf54f486475fa90f405f2faad150de9e1b12da99f8d8"
assert sha(sys.argv[1]) == source_digest, "not library page 7"
assert sha(here/"table-page7.png") == "5f4f6569598625bd8f97d1c79b584922341d8baee5ce6add9ea01a7d1d27405c"
prior = subprocess.check_output([sys.executable, str(here/"compare.py")])
assert prior == (here/"reconciliation.json").read_bytes(), "baseline changed"
expected = json.loads(prior)
rows = list(csv.DictReader((here/"press-summary.csv").open()))
rates = "69.30 69.73 68.66 65.87 70.47 76.16 72.26 77.72 70.28 68.15 62.04 65.17 71.33 73.08 72.59 57.11 65.58 64.85 66.28 66.39 69.34 56.38 71.77 48.45 42.42 53.97".split()
assert len(rows) == len(rates) == len(expected["comparison"]) == 26
fields = ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes")
out = []
non_truncating = []
for i, (r, rate, b) in enumerate(zip(rows, rates, expected["comparison"]), 1):
    assert (r["scope"],r["printed_label"]) == (b["scope"],b["label"])
    electorate = int(r["registered_voters"]) if r["registered_voters"] else None
    cast = int(r["ballots_cast"])
    raw = cast*Decimal(100)/electorate if electorate else None
    q = Decimal("0.01")
    truncated = str(raw.quantize(q, rounding=ROUND_DOWN)) if raw else None
    rounded = str(raw.quantize(q, rounding=ROUND_HALF_UP)) if raw else None
    if electorate and rate != truncated: non_truncating.append((r["printed_label"],rate,truncated))
    out.append({"sourceRow":i,"printedLabel":r["printed_label"],"scope":r["scope"],
                "evidenceId":"p7-table","printedTurnoutPercent":rate,
                "paperStatistics":{f:int(r[f]) if r[f] else None for f in fields},
                "existingBaseline":b["baseline"],"differencePaperMinusBaseline":b["delta"],
                "samePaperInputsTrunc2":truncated,"samePaperInputsRounded2":rounded,
                "roundedDiffersFromPrint":rounded != rate if rounded else None})
county = [x for x in out if x["scope"]=="county_regional"]
assert len(county)==21
assert sum(v==0 for x in county for v in x["differencePaperMinusBaseline"].values())==82
assert non_truncating == [("宜蘭縣","65.87","65.86")]
assert sum(x["roundedDiffersFromPrint"] is True for x in out)==13
print(json.dumps({
    "electionDate":"1991-12-21","office":"national-assembly", "source":expected["source"],
    "disposition":"archive_only_no_production_patch", "archiveFieldsAdded":["printedTurnoutPercent"],
    "scopeNote":"台灣省區域21縣市；總計另含全轄兩類少數民族票，不當作全台。舊轉錄留空不等於原表無印；兩類分列的選舉人數本次保留未定。",
    "rows":out,
}, ensure_ascii=False, indent=2))
