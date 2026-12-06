"""Verify independent 2005 Chiayi regional council town returns against repo data."""
import argparse
import csv
import hashlib
import json
from collections import Counter
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[3]
parser = argparse.ArgumentParser()
parser.add_argument("--original", type=Path)
args = parser.parse_args()
ev = json.loads((here / "source.json").read_text())
if args.original:
    with args.original.open("rb") as f:
        assert hashlib.file_digest(f, "sha256").hexdigest() == ev["sha256"]


def read(path, key):
    return json.loads((root / path).read_text())[key]


contests = {c["contest_id"]: c for c in read("assets/history-local-2005.json", "contests")
            if c["county_id"] == "嘉义县" and c["election_id"] == "2005-council" and c["electorate"] == "regional"}
mirror = {c["contest_id"]: c for c in read("assets/history-council-town-2005.json", "contests")
          if c["contest_id"] in contests}
profiles = {c["contest_id"]: c for c in read("sources/history-council-town-profiles-2005.json", "contests")
            if c["contest_id"] in contests}
people = {(c["contest_id"], int(c["ballot_number"])): c["votes"]
          for c in read("assets/history-local-2005.json", "candidacies") if c["contest_id"] in contests}
existing_votes = {(key, r["town"], int(r["ballot_number"])): r["votes"]
                  for key, c in mirror.items() for r in c["rows"]}
existing_profiles = {(key, r["town"]): r for key, c in profiles.items() for r in c["town_profiles"]}
with (here / "town-returns.csv").open(newline="", encoding="utf-8") as f:
    rows = list(csv.DictReader(f))
assert len(rows) == 18 and len(contests) == len(profiles) == 6
fields = ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes",
          "issued_not_cast", "issued_ballots", "unused_ballots")
seen_profiles, seen_votes = set(), set()
rollup, candidate_rollup, county = Counter(), Counter(), Counter()
for r in rows:
    key = f'2005-council:嘉义县:regional:第{r["district"]}选举区'
    town = r["town"]
    count = {k: int(r[k]) for k in fields}
    ballot = list(map(int, r["votes_by_ballot_number"].split("|")))
    assert town in contests[key]["scope_names"]
    assert (key, town) not in seen_profiles
    seen_profiles.add((key, town))
    assert int(r["pdf_page"]) in ev["subtotalPdfPages"]
    assert all(value >= 0 for value in (*count.values(), *ballot))
    assert sum(ballot) == count["valid_votes"]
    assert count["valid_votes"] + count["invalid_votes"] == count["ballots_cast"]
    assert count["ballots_cast"] + count["issued_not_cast"] == count["issued_ballots"]
    assert count["issued_ballots"] + count["unused_ballots"] == count["registered_voters"]
    for k in fields[:4]:
        assert count[k] == existing_profiles[key, town][k], (key, town, k)
        rollup[key, k] += count[k]
    for n, vote in enumerate(ballot, 1):
        assert vote == existing_votes[key, town, n], (key, town, n)
        seen_votes.add((key, town, n))
        candidate_rollup[key, n] += vote
    county.update(count)
assert seen_profiles == existing_profiles.keys()
assert seen_votes == existing_votes.keys() and len(seen_votes) == 162
assert candidate_rollup == people
assert all(contests[key][k] == value for (key, k), value in rollup.items())
assert county == ev["regionalTotals"]
print(f"{len(rows)} towns, {len(seen_votes)} candidate vote cells, 72 required statistics, 54 ballot-accounting statistics; all checks passed")
