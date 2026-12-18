#!/usr/bin/env python3
"""Replay the Penghu regional PDF into the public-only precinct rows."""
from pathlib import Path
import hashlib
import json
import re
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
path = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "sources/history-expansion/research/2020-penghu-local-election-night/original/regional.pdf"
data = json.loads((root / "assets/historical-election-returns/2020-penghu-legislative-regional.json").read_text(encoding="utf-8"))
assert hashlib.sha256(path.read_bytes()).hexdigest() == data["source"]["sha256"]
pages = subprocess.check_output(["pdftotext", "-layout", str(path), "-"], text=True).strip().split("\f")
assert len(pages) == 7
towns = dict(zip(("馬公市","湖西鄉","白沙鄉","西嶼鄉","望安鄉","七美鄉"),("马公市","湖西乡","白沙乡","西屿乡","望安乡","七美乡")))
rows = []
for i, (original, town) in enumerate(towns.items(), 2):
    page = pages[i-1]
    assert f"（{original}）" in page
    for line in page.splitlines():
        row = line.split()
        if len(row) < 3 or not row[0].isdigit() or row[1].isdigit():
            continue
        assert len(row) == 13 and re.fullmatch(r"\d+\.\d+%?", row[-1])
        v = [int(x.replace(",", "")) for x in row[2:-1]]
        assert sum(v[:3]) == v[3] and v[3]+v[4] == v[5]
        rows.append(dict(station=f"{int(row[0]):04d}", town=town, villageLabelAsPrinted=row[1], villageId=None,
                         ballotVotes=v[:3], electorate=v[9], ballots=v[5], valid=v[3], invalid=v[4], pdfPage=i))
assert len(rows) == 119 and rows == data["rows"]
print("119 polling stations, 357 vote cells and 476 core statistics exactly match the regional reference PDF")
