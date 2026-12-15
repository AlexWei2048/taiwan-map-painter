import csv
import json
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

p = Path(__file__).parent
e = json.loads((p/"evidence.json").read_text())
asset = json.loads(Path("assets/history-national-assembly-2005.json").read_text())
with (p/"list-votes.tsv").open() as f:
    table = list(csv.DictReader(f, delimiter="\t"))
assert [int(r["list_number"]) for r in table] == list(range(1,13))
labels = {x["number"]:x["name"] for x in asset["lists"]}
assert all(r["party_as_printed"].replace(" ", "")==labels[int(r["list_number"])].replace(" ","") for r in table)
for field, evidence in zip(("taipei_county_votes","miaoli_county_votes"),e["counties"],strict=True):
    c = next(c for c in asset["counties"] if c["county"]==evidence["county"])
    assert [(int(r["list_number"]),int(r[field])) for r in table] == [(r["number"],r["votes"]) for r in c["votes"]]
    assert sum(int(r[field]) for r in table) == c["valid_votes"] == evidence["derived_valid_votes"]
    if "reported_turnout_pct" in evidence:
        pct = (Decimal(c["ballots_cast"])*100/c["registered_voters"]).quantize(Decimal("0.01"),rounding=ROUND_HALF_UP)
        assert pct == Decimal(str(evidence["reported_turnout_pct"]))
print("PASS: official county returns, 12 source upgrades + 12 new corroborations, 2 valid totals and 1 printed turnout")
