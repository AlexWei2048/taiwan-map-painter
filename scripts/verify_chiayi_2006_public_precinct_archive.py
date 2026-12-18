#!/usr/bin/env python3
"""Replay the Chiayi PDF with the accepted extractor and check the public-only projection."""
import csv
import json
from pathlib import Path
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
src = root / "sources/history-expansion/research/2006-chiayi-shoufeng-precincts"
public = json.loads((root / "assets/historical-by-election-returns/2006-chiayi-city-legislative.json").read_text(encoding="utf-8"))
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run([sys.executable, str(src / "extract.py"), tmp, str(src / "chiayi-original.pdf")], cwd=root, check=True)
    fresh = Path(tmp) / "chiayi-precincts.csv"
    assert fresh.read_bytes() == (src / "chiayi-precincts.csv").read_bytes()
    with fresh.open(encoding="utf-8", newline="") as inp:
        rows = list(csv.DictReader(inp))
fields = ("votes1", "votes2", "electorate", "ballots", "valid", "invalid", "pdfPage")
want = [dict(station=int(r["station"]), districtAsPrinted=r["districtSource"], villageLabelAsPrinted=r["villageSource"], villageId=None,
             **{k: int(r[k]) for k in fields}) for r in rows]
assert public["rows"] == want
print("189 public precinct rows match the official PDF replay and omit ballot-control fields")
