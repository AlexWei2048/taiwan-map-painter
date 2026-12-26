"""Recheck the transcribed aggregates against main; never mutate production data."""
import csv
import json
from pathlib import Path
from decimal import Decimal

here = Path(__file__).resolve().parent
repo = here.parents[3]
evidence = json.loads((here / "evidence.json").read_text())
staging = json.loads((repo / "sources/history-expansion/legislative-1989-secondary-staging.json").read_text())
tasks = json.loads((repo / "reports/backfill-task-library.json").read_text())["records"]
regional = [r for r in staging["contests"] if r["electorate"] == "regional"]
def name(r):
    if r["county"] == "金門縣、連江縣":
        return "福建省"
    if r["county"] in ("臺北市", "高雄市"):
        return r["district"].replace("選舉區", "選區").replace("臺", "台")
    return r["county"].replace("臺", "台")
by_district = {name(r): r for r in regional}
assert len(regional) == len(by_district) == 26
rows = list(csv.reader((here / "original-table-4.csv").open()))
assert len(rows) == 27
assert {row[0] for row in rows[1:]} == by_district.keys()
values = []
for district, *raw in rows[1:]:
    seats, count, affiliated, recommended, tw, other, permission = map(int, raw)
    r = by_district[district]
    assert all(int(v) >= 0 for v in raw), district
    assert seats == r["sourceSeats"] and count == len(r["candidates"]), district
    assert affiliated == sum(c["party_as_listed"] == "中國國民黨" for c in r["candidates"]), district
    assert 0 <= recommended <= affiliated <= count, district
    assert recommended + permission == affiliated and tw + other == recommended, district
    values.append(list(map(int, raw)))
assert list(map(sum, zip(*values))) == evidence["sources"][0]["printedTotals"]
k_rows = [r for r in regional if r["county"] == "高雄市"]
s = evidence["sources"][1]["oldKaohsiungCityRegionalTotals"]
assert len(k_rows) == 2
assert s["registeredVoters"] == sum(r["statistics"]["registered_voters"] for r in k_rows)
assert s["ballotsCast"] == sum(r["statistics"]["ballots_cast"] for r in k_rows)
assert s["reportedCandidateCount"] == sum(len(r["candidates"]) for r in k_rows)
assert s["reportedElectedCount"] == sum(sum(c["elected_as_listed"] for c in r["candidates"]) for r in k_rows)
assert round(Decimal(100) * s["ballotsCast"] / s["registeredVoters"], 2) == Decimal(str(s["turnoutPercentAsPrinted"]))
assert s["validVotesAsPrinted"] is s["invalidVotesAsPrinted"] is None
ids = {r["taskId"] for r in tasks if r["year"] == 1989 and r["office"] == "legislative" and r["county"] == "原高雄市"}
assert set(evidence["sources"][1]["taskIds"]) <= ids
assert len([r for r in tasks if r["year"] == 1989 and r["office"] == "legislative" and r["field"] == "party"]) == 25
print("OK: 26 districts, 7 column totals, 5 Kaohsiung checks; no candidate-level inferred nomination")
