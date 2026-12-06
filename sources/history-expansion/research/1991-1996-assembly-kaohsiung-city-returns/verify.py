#!/usr/bin/env python3
"""Validate manual transcriptions against the current research baseline."""
import csv
import json
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[3]
read = lambda path: json.loads(path.read_text())
ev = read(here / "evidence.json")
rows = {y: {} for y in (1991, 1996)}
with (here / "candidate-vote-observations.csv").open() as f:
    for r in csv.DictReader(f):
        key = (int(r["district"]), int(r["ballot"]))
        dest = rows[int(r["year"])]
        assert key not in dest
        dest[key] = (int(r["votes_raw"]), int(r["elected_raw"]))

p = root / "sources/history-expansion"
d91 = [d for d in read(p / "national-assembly-1991-taipei-kaohsiung-cities-secondary-staging.json")["districts"] if d["county"] == "高雄市"]
d96 = [d for d in read(p / "national-assembly-1996-regional-raw-reconciled.json")["districts"] if d["county"] == "高雄市"]
assert len(d91) == len(d96) == 2
t = ev["turnout1991"]
for v in t.values():
    assert v[0] >= v[1] == v[2] + v[3]
assert [a+b for a,b in zip(t["regional1"], t["regional2"])] == t["regionalTotal"]
assert [a+b for a,b in zip(t["plainsCityOnly"], t["mountainCityOnly"])] == t["minorityTotalCityOnly"]
assert len(set(sum(ev["regionalAreaMembership1991"].values(), []))) == 11
summary = {}
for year, ds in ((1991, d91), (1996, d96)):
    diff = []
    seen = 0
    for i, d in enumerate(ds, 1):
        if year == 1991:
            assert d["number"] == i
            assert set(d["reportedTownScope"]) == set(ev["regionalAreaMembership1991"][str(i)])
            assert [d["statistics"][k] for k in ev["turnoutFields"][:4]] == t[f"regional{i}"][:4]
            valid = d["statistics"]["valid_votes"]
        else:
            assert d["code"].endswith(f"|{i:02d}")
            assert d["seats"] == ev["1996LegalSeats"][f"district{i}"]
            valid = d["valid_votes"]
        raw_sum = 0
        for c in d["candidates"]:
            b = c["number"]
            votes, winner = rows[year][i, b]
            assert winner == c["elected"]
            raw_sum += votes
            seen += 1
            if votes != c["votes"]:
                diff.append((i, b, c["name"], votes, c["votes"]))
        assert raw_sum == valid - (4000 if year == 1991 and i == 1 else 0)
    assert seen == len(rows[year])
    assert diff == ([(1,1,"黃丁全",35155,39155)] if year == 1991 else [])
    summary[year] = (seen, len(diff), sum(w for _, w in rows[year].values()))
assert summary == {1991:(30,1,14), 1996:(29,0,15)}
assert [sum(d[k] for d in d96) for k in ev["turnoutFields"][:2]] == [934369,729099]
print("59 observations; one documented conflict; 29 elected markers agree; 4 1991 statistical bands and 11 memberships checked.")
