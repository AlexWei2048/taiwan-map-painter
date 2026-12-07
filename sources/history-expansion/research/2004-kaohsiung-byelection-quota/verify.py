#!/usr/bin/env python3
"""Verify this research-only delta against project snapshots and optional source PDFs."""
import argparse
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
import json
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--repo", type=Path, default=Path("."))
parser.add_argument("--source-dir", type=Path)
ns = parser.parse_args()

def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))

record = read_json(Path(__file__).with_name("evidence.json"))
catalog = read_json(ns.repo / "assets/history-by-elections.json")
queue = read_json(ns.repo / "reports/by-election-backfill-queue.json")
live = {x["id"]: x for x in catalog["contests"]}
tasks = {t["taskId"] for t in queue["records"]}
districts = record["districts"]
assert len({d["taskId"] for d in districts}) == len(districts) == 5
assert [d["womenGuaranteedSeats"] for d in districts] == [1, 0, 0, 0, None]
assert sum(d["initialSeats"] for d in districts) == 17
assert sum(d["finalSeats"] for d in districts) == 18
counts, winners = [], []
for d in districts:
    tid = d["taskId"]
    assert tid in tasks and tid.endswith("#tickets"), tid
    row = live[tid.removesuffix("#tickets")]
    assert row["date"] == record["electionDate"] and row["scheduledSeats"] == d["finalSeats"]
    assert row["turnout"] is None and row["seats"] is None
    candidates = row["partial_candidate_returns"]["rows"]
    assert len({c["name"] for c in candidates}) == len(candidates)
    counts.append(len(candidates))
    winners.append(sum(c["elected"] is True for c in candidates))
    assert all(c["votes"] is None for c in candidates)

assert counts == [9, 7, 8, 18, 5] and winners == [3, 4, 3, 7, 1]
city = record["existingCitywideCrosscheck"]
stored = read_json(ns.repo / city["alreadyRecordedIn"])["citywide"]
assert all(city[key] == value for key, value in stored.items())
assert (sum(counts), sum(winners)) == (city["candidateCount"], city["electedCount"])
rate = (100 * Decimal(city["ballotsCast"]) / city["eligibleVoters"]).quantize(Decimal(".01"), rounding=ROUND_HALF_UP)
assert rate == Decimal(str(city["turnoutPercent"])) and city["validVotes"] is None and city["invalidVotes"] is None
if ns.source_dir:
    for src in record["sources"].values():
        if "file" in src:
            assert sha256((ns.source_dir / src["file"]).read_bytes()).hexdigest() == src["sha256"], src["file"]
print("PASS: 5 task IDs and distinct scopes; 4 new quota values; 47 rows / 18 winners; pre-existing citywide turnout unchanged")
