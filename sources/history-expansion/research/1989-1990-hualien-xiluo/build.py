"""Validate handoff data against tracked baseline; no imports or writes to formal data."""
import csv
import json
from decimal import Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
load = lambda p: json.loads(p.read_text())
evidence = load(HERE / "evidence.json")
rows = evidence["rows"]
leg, council, x, g = [next(r for r in rows if r["id"] == id_) for id_ in ("hl-1989-leg", "hl-1990-council", "yl-1990-xiluo", "hl-1990-guangfu")]

for row in (leg, council):
    p = row["profile"]
    assert p["valid_votes"] + p["invalid_votes"] == p["ballots_cast"] <= p["registered_voters"]
    assert p["male_candidates"] + p["female_candidates"] == p["candidate_count"]
    assert p["male_elected"] + p["female_elected"] == p["elected_count"] <= p["candidate_count"]
    assert p["male_elected"] <= p["male_candidates"] and p["female_elected"] <= p["female_candidates"]
    assert round(Decimal(100) * p["ballots_cast"] / p["registered_voters"], 2) == Decimal(p["turnout_as_printed"])
    assert round(Decimal(100) * p["elected_count"] / p["candidate_count"], 2) == Decimal(p["elected_candidate_rate_as_printed"])
    assert row["candidate_level"] is None
source_dir = ROOT / "sources/history-expansion"
base = load(source_dir / "legislative-1989-secondary-staging.json")
def walk(v):
    if isinstance(v, dict):
        yield v
        for x in v.values():
            yield from walk(x)
    elif isinstance(v, list):
        for x in v:
            yield from walk(x)
matches = [r for r in walk(base) if r.get("county") == "花蓮縣" and r.get("electorate") == "regional" and "statistics" in r]
assert len(matches) == 1
baseline = matches[0]
assert baseline["district"] == leg["district"]
assert all(leg["profile"][k] == val for k, val in baseline["statistics"].items())
assert sum(c["votes"] for c in baseline["candidates"]) == leg["profile"]["valid_votes"]
assert len(baseline["candidates"]) == leg["profile"]["candidate_count"]
assert sum(c["elected_as_listed"] for c in baseline["candidates"]) == leg["profile"]["elected_count"]
assert load(source_dir / "hualien-1990-council-profile-review.json")["profile"] == council["profile"]
assert x["name"] == "程錦倫" and g["name"] == "陳文光"
assert x["date"] == g["date"] == "1990-01-20"
for r in (x, g):
    assert all(r[k] is None for k in ("votes", "gender", "nomination", "incumbent"))
cols = ["date","county","township","term","office","name","evidence_type","source_id","pages","votes","gender","nomination","incumbent"]
with (HERE / "town-winner-evidence.csv").open("w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, cols, extrasaction="ignore", lineterminator="\n")
    w.writeheader()
    w.writerows([r for r in rows if "name" in r])
print("Verified election arithmetic, four Hualien regional vote totals, council row versus baseline, and research evidence boundaries.")
