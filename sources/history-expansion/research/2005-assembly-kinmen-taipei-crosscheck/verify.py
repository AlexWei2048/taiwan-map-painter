from pathlib import Path
from decimal import Decimal, ROUND_HALF_UP
import csv
import json

here = Path(__file__).parent
main = json.loads(Path("assets/history-national-assembly-2005.json").read_text())

def read(name):
    with (here/name).open() as f:
        return list(csv.DictReader(f, delimiter="\t"))

def pct(num, den, digits="0.01"):
    return (Decimal(num)*100/den).quantize(Decimal(digits), rounding=ROUND_HALF_UP)

datum = {x["town"] or x["county"]:x for field in ("counties","towns") for x in main[field] if x["county"]=="金門縣"}
k = read("kinmen-press.tsv")
assert set(x["reporting_area"] for x in k) == set(datum)-{"烏坵鄉"}
assert len(k) == 6
matched = 0
differences = []
for r in k:
    a = datum[r["reporting_area"]]
    assert [int(r[f"list{i}"]) for i in range(1,13)] == [p["votes"] for p in a["votes"]]
    assert sum(int(r[f"list{i}"]) for i in range(1,13)) == int(r["valid_votes"])
    for field in ("registered_voters","ballots_cast","valid_votes","invalid_votes"):
        raw = r["ballots_as_reported" if field=="ballots_cast" else field]
        if not raw:
            assert (r["reporting_area"],field)==("烈嶼鄉","registered_voters")
            continue
        if int(raw)==a[field]:
            matched+=1
        else:
            differences.append((r["reporting_area"],field,int(raw),a[field]))
assert matched == 22
assert differences == [("金門縣","ballots_cast",12991,12990)]
assert sum(x["ballots_cast"] for x in datum.values() if x["town"]) == datum["金門縣"]["ballots_cast"]
assert datum["金門縣"]["valid_votes"]+datum["金門縣"]["invalid_votes"] == 12990
assert pct(datum["烏坵鄉"]["ballots_cast"],datum["烏坵鄉"]["registered_voters"]) == Decimal("13.04")

t = read("taipei-county.tsv")
a = next(x for x in main["counties"] if x["county"]=="臺北縣")
assert [(int(r["list_number"]),int(r["list_votes"])) for r in t] == [(p["number"],p["votes"]) for p in a["votes"]]
assert sum(int(r["list_votes"]) for r in t) == a["valid_votes"] == 599235
for r in t:
    assert pct(int(r["list_votes"]),a["valid_votes"]) == Decimal(r["printed_share_pct"])
print("PASS: 84 list vote cells, 22 matching mandatory statistics, 12 Taipei County shares, one exact Kinmen variance")
