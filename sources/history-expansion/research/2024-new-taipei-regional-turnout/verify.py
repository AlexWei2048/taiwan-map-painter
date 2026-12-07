"""Run from repo root; optionally pass original PDF path for SHA-256 check."""
import csv
import hashlib
import json
import sys
from collections import defaultdict
from pathlib import Path

pre = Path(__file__).parent
src = json.loads((pre / "source.json").read_text())
if len(sys.argv) > 1:
    assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest() == src["sha256"]
county = src["county"]
turnout = json.loads(Path("assets/history-legislative-turnout-2024.json").read_text())["ballots"]["regional"]
existing = json.loads(Path("assets/history-legislative-2024.json").read_text())["rows"]
turn_fields = ("registered", "cast", "valid", "invalid")
summaries, towns, parts = {}, defaultdict(list), defaultdict(list)
cells = 0
with (pre / "returns.tsv").open() as f:
    for row in csv.DictReader(f, delimiter="\t"):
        d, town, votes = row.pop("district"), row.pop("town"), row.pop("candidate_votes")
        votes = list(map(int, votes.split(",")))
        n = {k: int(v) for k, v in row.items()}
        assert all(v >= 0 for v in n.values()) and all(v >= 0 for v in votes)
        assert n["valid"] == sum(votes)
        assert n["cast"] == n["valid"] + n["invalid"]
        assert n["issued"] == n["cast"] + n["issued_not_cast"]
        assert n["registered"] == n["issued"] + n["unused"]
        totals = [n[k] for k in turn_fields]
        if town == "-":
            assert d not in summaries
            summaries[d] = votes + list(n.values())
            assert turnout["district"][county][d] == totals
        else:
            assert not any(x[0] == d for x in towns[town])
            towns[town].append((d, totals))
            parts[d].append(votes + list(n.values()))
        target = [x for x in existing if x["county"] == county and x["electorate"] == "regional"
                  and x["district"] == f"{county}第{int(d):02d}选区"
                  and ((town == "-" and x["level"] == "district")
                       or (x["level"] == "town" and x["town"] == town))]
        assert len(target) == len(votes), (d, town, target)
        assert {int(x["number"]): x["votes"] for x in target} == dict(enumerate(votes, 1)), (d, town, target)
        cells += len(votes)
assert len(summaries) == 12 and set(summaries) == set(parts)
for d in summaries:
    assert list(map(sum, zip(*parts[d]))) == summaries[d], d
assert set(towns) == set(turnout["town"][county]) and len(towns) == 29
for town, values in towns.items():
    assert list(map(sum, zip(*(x[1] for x in values)))) == turnout["town"][county][town], town
assert list(map(sum, zip(*turnout["district"][county].values()))) == turnout["county"][county]
split = {(name, int(d)) for name, parts in towns.items() if len(parts) > 1 for d, _ in parts}
assert split == {(x["town"], x["district"]) for x in src["newSubdivisions"]}
print(f"{sum(map(len, towns.values()))} parts, {len(towns)} towns, {len(summaries)} districts, {cells} candidate cells; {len(split)} independently transcribed turnout splits.")
