"""Offline check; keeps transcribed counts separate from conflicted percentages."""
import csv
import json
from decimal import Decimal
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[3]
def load(name):
    return list(csv.DictReader((here / name).open(encoding="utf-8")))
meta = json.loads((here / "evidence.json").read_text())
s = json.loads((root / "sources/history-expansion/legislative-1989-secondary-staging.json").read_text())
r, = [r for r in s["contests"] if r["county"] == meta["countyAsStaged"] and r["electorate"] == "regional"]
assert r["district"] == meta["districtAsStaged"]
by_name = {c["name"]: c for c in r["candidates"]}
votes = load("printed-votes.csv")
pcts = load("printed-percentages-conflicted.csv")
roster = load("printed-roster.csv")
assert len(by_name) == len(votes) == len(pcts) == len(roster) == 8
assert {row["candidate"] for row in votes} == {row["candidate"] for row in pcts} == {row["candidate"] for row in roster} == by_name.keys()
party = {"國民黨": "中國國民黨", "民進黨": "民主進步黨", "無黨籍": "無黨籍"}
for rr in roster:
    c = by_name[rr["candidate"]]
    assert party[rr["party_affiliation_as_printed"]] == c["party_as_listed"]
    assert (rr["winner_star_as_printed"] == "true") == c["elected_as_listed"]
assert sum(rr["winner_star_as_printed"] == "true" for rr in roster) == 5
towns = list(votes[0])[1:-1]
assert len(towns) == 6
for row in votes:
    subtotal = sum(int(row[t]) for t in towns)
    assert all(int(row[t]) >= 0 for t in towns)
    assert subtotal == int(row["printed_subtotal"]) <= by_name[row["candidate"]]["votes"]
sums = {t: sum(int(v[t]) for v in votes) for t in towns}
assert sums == meta["derivedCandidateVoteSums"]
assert sum(sums.values()) == 274766 <= r["candidateVoteSum"] == meta["countyAggregateCandidateVoteSumAsStaged"]
v_by = {v["candidate"]: v for v in votes}
hundred = Decimal(100)
assert len(pcts[0]) == 13
for town in list(pcts[0])[1:]:
    total = sum(Decimal(p[town]) for p in pcts)
    assert total > 100
    assert abs(sum(Decimal(p[town]) for p in pcts if p["candidate"] != "黃主文") - 100) <= Decimal("0.02")
    if town in sums:
        omitted = sums[town] - int(v_by["黃主文"][town])
        for p in pcts:
            n = int(v_by[p["candidate"]][town])
            assert round(hundred * n / omitted, 2) == Decimal(p[town])
            assert round(hundred * n / sums[town], 2) != Decimal(p[town])
tasks = json.loads((root / "reports/backfill-task-library.json").read_text())["records"]
for field, task_id in meta["taskIds"].items():
    t, = [t for t in tasks if t["taskId"] == task_id]
    assert (t["year"], t["office"], t["county"], t["field"]) == (1989, "legislative", "桃园市／桃园县", field)
print("OK: 48 printed vote cells; 8 six-town subtotals; 8 roster matches; denominator conflict reproduced for 48/48 cells, with 12/12 printed columns exceeding 100%.")
