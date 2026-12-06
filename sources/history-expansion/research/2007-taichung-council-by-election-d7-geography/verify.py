"""Reconcile the signed rolls, joint station table and current by-election data."""
import argparse
import csv
import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[3]
p = argparse.ArgumentParser()
p.add_argument("--original", type=Path)
o = p.parse_args()
e = json.loads((here / "source.json").read_text())
if o.original:
    with o.original.open("rb") as f:
        assert hashlib.file_digest(f, "sha256").hexdigest() == e["sha256"]


def table(name):
    with (here / name).open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


doc = json.loads((root / "assets/history-by-elections.json").read_text())
c = next(c for c in doc["contests"] if c["id"] == e["contest_id"])
assert c["date"] == e["date"] and c["seats"] == e["seats"] and c["electorate"] == e["electorate"]
for a,b in zip(c["candidates"],e["candidates"],strict=True):
    assert a["name"].replace("溫","温") == b["name_as_printed"]
    assert all(a[k]==b[k] for k in ("number","gender","elected","votes"))
    if b["recommendation_as_printed"]:
        assert a["party"] == b["recommendation_as_printed"]
admin, roll = defaultdict(list), Counter()
for a in table("registered-by-administrative-unit.csv"):
    n,m,f = [int(a[k]) for k in ("registered_voters", "registered_voters_male", "registered_voters_female")]
    assert m+f == n
    admin[int(a["polling_station"])].append((a["administrative_unit"],n))
    roll.update({"n":n,"m":m,"f":f})
assert roll=={"n":1638,"m":734,"f":904} and admin[1]==[("中區",14),("西區",83)]
data = {x["name"]:x for x in c["town_results"]}
s = Counter()
inconsistent = 0
rows = table("returns.csv")
assert len(rows)==len(data)==7 and len({a["administrative_unit"] for a in table("registered-by-administrative-unit.csv")})==8
for r in rows:
    town = data[r["source_label"]]
    rr = {k:int(r[k]) for k in r if k not in {"source_label","covered_administrative_units","polling_station","pdf_page"}}
    members=admin[int(r["polling_station"])]
    assert [x[0] for x in members] == r["covered_administrative_units"].split("|")
    assert sum(x[1] for x in members) == rr["registered_voters"]
    assert rr["valid_votes"]==rr["ballot_1_votes"]+rr["ballot_2_votes"]
    assert rr["ballots_cast"]==rr["valid_votes"]+rr["invalid_votes"]
    assert rr["issued_ballots"]==rr["ballots_cast"]+rr["issued_not_cast"]
    assert rr["unused_ballots"]+rr["issued_ballots"]==rr["registered_voters"]
    for old,new in {"electorate":"registered_voters","valid":"valid_votes","invalid":"invalid_votes","ballots":"ballots_cast"}.items():
        assert town["turnout"][old]==rr[new]
    for cand in town["candidates"]:
        assert cand["votes"]==rr[f'ballot_{cand["number"]}_votes']
        if cand["party"] != c["candidates"][cand["number"]-1]["party"]:
            assert cand["number"]==1 and cand["party"]=="政党资料缺失"
            inconsistent += 1
    s.update(rr)
assert s=={"registered_voters":1638,"ballots_cast":484,"valid_votes":484,"invalid_votes":0,
           "issued_not_cast":0,"issued_ballots":484,"unused_ballots":1154,"ballot_1_votes":211,"ballot_2_votes":273}
assert inconsistent in {0,7}
print(f"7 reporting groups, 8 administrative units, 14 vote cells and 28 turnout fields; nomination display discrepancies: {inconsistent}")
