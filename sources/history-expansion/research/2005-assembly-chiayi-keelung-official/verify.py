import argparse
import csv
import json
import re
from pathlib import Path
from decimal import Decimal

D = Path(__file__).parent
FIELDS = ["reporting_area",*[f"list{i}" for i in range(1,13)],"valid_votes","invalid_votes",
          "ballots_cast","issued_not_cast","issued_ballots","unused_ballots","registered_voters","turnout_pct_printed"]

def extract(path):
    a,b,c,*_ = Path(path).read_text().split("\f")
    page1 = [m.groups() for line in a.splitlines() if (m:=re.fullmatch(r"([\u3400-\u9fff]{2,4})\s+((?:\d+\s+){7}\d+)\s*",line))]
    page2 = [line.split() for line in b.splitlines() if re.fullmatch(r"\s*(?:\d+\s+){8}\d+\s*",line)]
    page3 = [line.split() for line in c.splitlines() if re.fullmatch(r"\s*\d+\s+\d+\s+[\d.]+\s+\d+\s*",line)]
    assert len(page1)==len(page2)==len(page3)==19
    data=[]
    for ((area, first),second,(unused,voters,rate,duplicate)) in zip(page1,page2,page3,strict=True):
        assert voters==duplicate
        data.append(dict(zip(FIELDS,[area,*first.split(),*second,unused,voters,rate],strict=True)))
    return data

def verify(rows):
    asset = json.loads(Path("assets/history-national-assembly-2005.json").read_text())
    county = "嘉義縣"
    ref = {x["town"] or "合計":x for key in ("counties","towns") for x in asset[key] if x["county"]==county}
    assert len(rows)==len(ref)==19 and {x["reporting_area"] for x in rows}==set(ref)
    for r in rows:
        x=ref[r["reporting_area"]]
        keys=FIELDS[1:13]
        assert [int(r[k]) for k in keys]==[v["votes"] for v in x["votes"]]
        assert sum(int(r[k]) for k in keys)==int(r["valid_votes"])
        assert all(int(r[k])==x[k] for k in ("valid_votes","invalid_votes","ballots_cast","registered_voters"))
        assert int(r["valid_votes"])+int(r["invalid_votes"])==int(r["ballots_cast"])
        assert int(r["ballots_cast"])+int(r["issued_not_cast"])==int(r["issued_ballots"])
        assert int(r["issued_ballots"])+int(r["unused_ballots"])==int(r["registered_voters"])
        assert abs(Decimal(r["turnout_pct_printed"])-Decimal(r["ballots_cast"])*100/int(r["registered_voters"])) < Decimal(".001")
    total=next(x for x in rows if x["reporting_area"]=="合計")
    assert all(sum(int(r[k]) for r in rows if r is not total)==int(total[k]) for k in FIELDS[1:-1])
    e = json.loads((D/"evidence.json").read_text())["keelung"]
    n = next(x for x in asset["counties"] if x["county"]=="基隆市")
    assert n["registered_voters"]==e["final_reported"] and e["final_reported"]-e["preliminary_reported"]==-88

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--extract-layout",type=Path)
    args=p.parse_args()
    target=D/"chiayi-town-official.tsv"
    if args.extract_layout:
        with target.open("w",newline="") as f:
            out=csv.DictWriter(f,fieldnames=FIELDS,delimiter="\t",lineterminator="\n")
            out.writeheader()
            out.writerows(extract(args.extract_layout))
    with target.open() as f:
        verify(list(csv.DictReader(f,delimiter="\t")))
    print("PASS: Chiayi 228 party cells + 76 required statistics; Keelung finalized electorate")
