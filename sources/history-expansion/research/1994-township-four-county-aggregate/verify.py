#!/usr/bin/env python3
"""Validate the 1994 county aggregate evidence against sources and main."""
import argparse
import csv
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
from pathlib import Path
import subprocess

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--repo", type=Path, default=Path("."))
parser.add_argument("--source-dir", type=Path)
args = parser.parse_args()
here = Path(__file__).resolve().parent

def read(path):
    return json.loads(path.read_text(encoding="utf-8"))

p = read(here / "provenance.json")
asset = read(args.repo / "assets/history-local-1994.json")
tasks = read(args.repo / p["taskLibrary"])["tasks"]
with (here / "county-turnout.csv").open(newline="", encoding="utf-8") as f:
    rows = list(csv.DictReader(f))
assert len(rows) == len({r["county"] for r in rows}) == 4
fields = ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes")
for r in rows:
    s = p["sources"][r["source_id"]]
    assert r["date"] == "1994-01-29"
    n, v, good, bad = [int(r[f]) for f in fields]
    assert n >= v == good + bad
    assert Decimal(r["reported_turnout_pct"]) == (Decimal(v) * 100 / n).quantize(Decimal(".01"), rounding=ROUND_HALF_UP)
    current = [d for d in asset["contests"] if d["election_id"] == "1994-township" and d["county_name"] == r["county"]]
    assert not any(d["district_name"] in (r["county"], "全县", "全縣") for d in current)
    for f in fields:
        assert sum(d.get(f) or 0 for d in current) <= int(r[f])
    assert sum(t["county"] == r["original_county"] and t["status"] == "missing_complete_candidate_returns" for t in tasks) == s["queuePendingTowns"]
    if args.source_dir:
        pdf = args.source_dir / s["file"]
        assert hashlib.sha256(pdf.read_bytes()).hexdigest() == s["sha256"]
        start, end = s["pages"]
        text = subprocess.check_output(["pdftotext", "-f", str(start), "-l", str(end), "-layout", str(pdf), "-"], text=True)
        for value in (n, v, good, bad):
            assert format(value, ",") in text, (pdf, value)
print("PASS: 4 nonduplicated county aggregates / 16 fields; turnout, totals, and existing township coverage reconciled")
