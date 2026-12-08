"""Verify the 1994 Kaohsiung County originals against a repository checkout."""
import csv
from decimal import Decimal, ROUND_HALF_UP
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
ROOT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parents[3]


def read(path):
    return json.loads((ROOT / path).read_text())


def unique(rows, key):
    out = {key(r): r for r in rows}
    assert len(out) == len(rows), "Duplicate key"
    return out


county = "高雄县"
governor = read("assets/history-governor-1994.json")
stats_fields = ["valid_votes", "invalid_votes", "ballots_cast", "registered_voters"]
vote_fields = [f"votes_{i}" for i in range(1, 6)]
pdf_fields = ["valid_votes", "invalid_votes", "ballots_cast", "issued_not_cast",
              "ballots_issued", "unused_ballots", "registered_voters"]
alias = {"鄉": "乡", "鎮": "镇", "園": "园", "蓮": "莲", "龜": "龟"}
def key_name(s):
    return s.translate(str.maketrans(alias))

with (HERE / "governor-town-returns.csv").open(newline="") as handle:
    src = list(csv.DictReader(handle))
fields = vote_fields + pdf_fields
records = unique(src, lambda r: key_name(r["town_printed"]))
for row in src:
    row.update({f: int(row[f]) for f in fields})
    assert sum(row[f] for f in vote_fields) == row["valid_votes"], row
    assert row["valid_votes"] + row["invalid_votes"] == row["ballots_cast"], row
    assert row["ballots_cast"] + row["issued_not_cast"] == row["ballots_issued"], row
    assert row["ballots_issued"] + row["unused_ballots"] == row["registered_voters"], row
    # The historical rate column uses issued, not cast, in all 28 rows.
    pct = Decimal(100 * row["ballots_issued"]) / row["registered_voters"]
    assert pct.quantize(Decimal(".01"), rounding=ROUND_HALF_UP) == Decimal(row["turnout_pct"]), row

total = records.pop("合計")
assert len(records) == 27 and len(src) == 28
assert all(sum(r[f] for r in records.values()) == total[f] for f in fields)
profiles = unique([r for r in governor["townProfiles"] if r["county"] == county],
                  lambda r: key_name(r["town"]))
county_profile = unique([r for r in governor["countyProfiles"] if r["county"] == county], lambda r: r["county"])
assert profiles.keys() == records.keys()
votes = unique([r for r in governor["rows"] if r["county"] == county and r["level"] in {"county", "town"}],
               lambda r: (key_name(r["town"]), int(r["number"])))
assert len(votes) == 140
for town, row in [("", total), *records.items()]:
    current = profiles[town] if town else county_profile[county]
    assert all(row[f] == current[f] for f in stats_fields), row
    assert all(row[field] == votes[town, i]["votes"] for i, field in enumerate(vote_fields, 1)), row

council = read("assets/history-provincial-council-1994.json")
old = read("reports/history-expansion-provincial-council-1994-kaohsiung-minority-original.json")
report = json.loads((HERE / "council-counties.json").read_text())
for record in report["records"]:
    category = record["electorate"]
    r = dict(zip(report["columns"], record["statistics"], strict=True))
    candidate_values = record["votesInBallotNumberOrder"]
    assert sum(candidate_values) == r["valid_votes"]
    assert r["valid_votes"] + r["invalid_votes"] == r["ballots_cast"]
    assert r["ballots_cast"] + r["issued_not_cast"] == r["ballots_issued"]
    assert r["ballots_issued"] + r["unused_ballots"] == r["registered_voters"]
    if category == "regional":
        c, = [x for x in council["contests"] if x.get("county_name") == county and x["electorate"] == category]
        v = [x for x in council["rows"] if x["contest_id"] == c["contest_id"] and x["level"] == "district"]
        assert [x["votes"] for x in sorted(v, key=lambda x: int(x["number"]))] == candidate_values
        assert all(c[f] == r[f] for f in stats_fields)
    else:
        assert record["reportedCountyPartOnly"]
        p, = [x for x in old["minority"] if x["districtCode"] == category]
        prior = [x["countyVotes"] for x in p["candidates"]]
        sums = [sum(t["votes"][i] for t in p["towns"]) for i in range(len(prior))]
        assert prior == sums
        differences = [(i, old, new) for i, (old, new) in enumerate(zip(prior, candidate_values, strict=True), 1) if old != new]
        assert differences == ([(1, 22, 21), (2, 39, 40)] if category == "mountain" else []), differences
        assert all(sum(t["statistics"][f] for t in p["towns"]) == r[f] for f in stats_fields)
        assert sum(t["statistics"]["received_not_cast"] for t in p["towns"]) == r["issued_not_cast"]

print("Governor: 27 towns + county; 140 candidate votes, 112 main stats; 84 accounting cells, 28 printed rates.")
print("Council: three county report rows; 20 candidate vote cells (18 match, 2 disputed), 12 main/research stats; closed accounting.")
