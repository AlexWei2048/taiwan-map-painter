from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
import csv
import json

here = Path(__file__).parent
assets = json.loads(Path("assets/history-national-assembly-2005.json").read_text())
ev = json.loads((here/"evidence.json").read_text())
with (here/"kaohsiung-county.tsv").open() as f:
    entries = list(csv.DictReader(f, delimiter="\t"))
fields = ["registered_voters","ballots_cast","valid_votes","invalid_votes"]
votes = ["list"+str(i) for i in range(1,13)]
expected = {x["town"] or "高雄縣":x for k in ("counties","towns")
            for x in assets[k] if x["county"]=="高雄縣"}
assert len(expected) == len(entries) == 28
assert {x["reporting_area"] for x in entries} == set(expected)
assert "三民鄉" in expected
for x in entries:
    y = expected[x["reporting_area"]]
    assert [(i,int(x[key])) for i,key in enumerate(votes,1)] == [(v["number"],v["votes"]) for v in y["votes"]]
    assert all(int(x[k]) == y[k] for k in fields)
    assert sum(int(x[k]) for k in votes) == int(x["valid_votes"])
    assert int(x["valid_votes"])+int(x["invalid_votes"]) == int(x["ballots_cast"]) <= int(x["registered_voters"])
    assert (x["pdf_page_first_six"],x["pdf_page_last_six_and_statistics"]) == (
        ("1","1") if x["reporting_area"]=="高雄縣" else ("2","3"))
county = next(x for x in entries if x["reporting_area"]=="高雄縣")
towns = [x for x in entries if x is not county]
assert all(sum(int(x[k]) for x in towns) == int(county[k]) for k in votes+fields)
assert any(int(x[k])==0 for x in towns for k in votes)
for c in ev["partial_city_checks"]:
    y = next(x for x in assets["counties"] if x["county"]==c["county"])
    assert all(c[k]==y[k] for k in fields[:2])
    assert Decimal(c["ballots_cast"]*100)/c["registered_voters"] > 0
    assert (Decimal(c["ballots_cast"]*100)/c["registered_voters"]).quantize(
        Decimal(".01"), rounding=ROUND_HALF_UP) == Decimal(str(c["printed_turnout_pct"]))
print("PASS: 336 list votes + 112 county/town statistics; 4 city-level counts; all county aggregations close")
