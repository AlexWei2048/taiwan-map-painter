"""Recompute the frozen research comparison, not production data.

Pass local copies of the two earlier CSVs in PR order #194 then #193.
The relative paths, commits and SHA-256s are in reconciliation.json.
"""
import csv
import hashlib
import json
import sys
from collections import defaultdict
from pathlib import Path

root = Path(__file__).resolve().parent
report = json.loads((root / "reconciliation.json").read_text())
ours = root / "transcription.csv"
paths = list(map(Path, sys.argv[1:]))
if len(paths) != 2:
    raise SystemExit("Usage: python check.py PR194.csv PR193.csv")
for path, origin in zip(paths, report["priorTranscriptions"]):
    assert hashlib.sha256(path.read_bytes()).hexdigest() == origin["sha256"]

totals = defaultdict(lambda: [0] * 5)
raw = {}
for path in [ours, *paths]:
    with path.open() as source:
        for row in csv.DictReader(source):
            precinct = int(row["precinct_printed"])
            area = row["area_printed"]
            votes = [int(row[f"ballot_{i}"]) for i in range(1, 6)]
            assert precinct not in raw and min(votes) >= 0
            raw[precinct] = area, votes
            for i, value in enumerate(votes):
                totals[area][i] += value

assert list(raw) == list(range(1, 108))
assert sorted({area: sum(raw[i][0] == area for i in raw) for area in totals}.values()) == [6, 9, 12, 15, 22, 43]
assert totals == report["sixTownSubtotalsUnadjusted"]
sum_cols = lambda items: list(map(sum, zip(*items)))
delta = lambda values: [v - ref for v, ref in zip(values, report["baselineCandidateVotes"])]
combined = sum_cols(totals.values())
assert combined == report["countySumUnadjusted"]
assert delta(combined) == report["deltaUnadjusted"]

for row in report["priorGlyphRereads"]:
    area, votes = raw[row["precinctPrinted"]]
    i = row["candidateNumber"] - 1
    assert votes[i] == row["priorValue"]
    totals[area][i] += row["reread"] - row["priorValue"]
assert totals == report["sixTownSubtotalsWithRereads"]
combined = sum_cols(totals.values())
assert combined == report["countySumWithRereads"]
assert delta(combined) == report["deltaWithRereads"]
assert report["fourTownStatistics"] is None
print("107 distinct precincts, 6 towns; county delta with documented rereads:", delta(combined))
