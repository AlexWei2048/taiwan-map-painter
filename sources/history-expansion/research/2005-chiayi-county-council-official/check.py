"""Run from anywhere: python3 check.py [--original local_scan.pdf]."""
import argparse
import csv
import hashlib
import json
from collections import Counter
from pathlib import Path

here = Path(__file__).resolve().parent
root = here.parents[3]


def read_csv(name):
    with (here / name).open(newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def obj(p):
    return json.loads(p.read_text(encoding="utf-8"))


cli = argparse.ArgumentParser()
cli.add_argument("--original", type=Path)
args = cli.parse_args()
ev = obj(here / "evidence.json")
if args.original:
    with args.original.open("rb") as f:
        assert hashlib.file_digest(f, "sha256").hexdigest() == ev["source"]["sha256"]
db = obj(root / "assets/history-local-2005.json")
supp = obj(root / "assets/history-local-council-supplement.json")["years"]["2005"]
contests = {int(c["district_number"]): c for c in db["contests"]
            if c["election_id"] == ev["election_id"] and c["county_id"] == ev["county_id"]}
ids = {c["contest_id"]: d for d, c in contests.items()}
people = {(ids[c["contest_id"]], str(c["ballot_number"])): c for c in db["candidacies"]
          if c["contest_id"] in ids}
results = read_csv("candidates.csv")
districts = read_csv("districts.csv")
assert len(results) == len(people) == 56
assert {(int(r["district"]), r["ballot_number"]) for r in results} == people.keys()
assert len(districts) == len(contests) == 7
totals = Counter()
name_variants = []
f4 = ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes")
registry_pop = set()
for r in districts:
    d = int(r["district"])
    c = contests[d]
    group = [p for p in results if int(p["district"]) == d]
    assert c["election_date"] == ev["election_date"] and c["electorate"] == r["electorate"]
    if d <= 6:
        scope = set(r["scope_names"].split("|"))
        assert scope == set(c["scope_names"])
        assert not scope & registry_pop
        registry_pop |= scope
        assert r["reserved_seats_raw"] == "1"
    else:
        assert r["reserved_seats_raw"] == "" and c["scope_names"]
    for k in (*f4, "seats"):
        assert int(r[k]) == c[k], (d, k, r[k], c[k])
    quota = supp.get("quotas", {}).get(c["contest_id"], c["reserved_seats"])
    if quota is None and c["electorate"] == "regional":
        quota = c["seats"] // 4
    assert int(r["reserved_seats_proposed"]) == quota
    assert c["ballots_cast"] == c["valid_votes"] + c["invalid_votes"] <= c["registered_voters"]
    assert sum(int(p["votes"]) for p in group) == c["valid_votes"]
    assert sum(int(p["elected_official"]) for p in group) == c["seats"]
    assert sum(people[d, p["ballot_number"]]["incumbent_at_election"] is True for p in group) == int(r["incumbents_aggregate"])
    for k in (*f4, "seats", "issued_not_cast", "incumbents_aggregate"):
        totals[k] += int(r[k])
    for p in group:
        base = people[d, p["ballot_number"]]
        assert int(p["votes"]) == base["votes"]
        assert bool(int(p["elected_official"])) == base["elected_official"]
        assert bool(p["winner_notice_pdf_page"]) == base["elected_official"]
        assert p["gender"] == base["gender"]
        if p["party_recommendation_raw"]:
            assert p["party_recommendation_raw"] == base["party_name_official"]
        if p["candidate_name_official"] != base["candidate_name_official"]:
            name_variants.append((d, p["ballot_number"], p["candidate_name_official"], base["candidate_name_official"]))
        totals["candidates"] += 1
        totals["women_candidates"] += p["gender"] == "女"
        totals["women_elected"] += p["gender"] == "女" and base["elected_official"]
assert registry_pop == set(contests[7]["scope_names"]) and len(registry_pop) == 18
assert totals == ev["countyTotals"], (totals, ev["countyTotals"])
assert Counter(p["party_recommendation_raw"] for p in results) == {
    "中國國民黨": 17, "民主進步黨": 19, "": 20
}
assert all(v == (2, "2", "王幸悅", "王幸悦") for v in name_variants), name_variants
print(f"7 districts; 56 results; 37 signed winners; 28 turnout fields; 36 printed nominations; 7 existing runtime quotas verified; name variants: {name_variants}")
