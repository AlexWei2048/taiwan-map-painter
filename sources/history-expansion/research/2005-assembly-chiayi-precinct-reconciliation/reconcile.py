import argparse
import csv
import hashlib
import json
from pathlib import Path
import re

HERE = Path(__file__).parent
CENTERS = [206,240.5,274.85,309.4,343.8,378.2,412.65,447.2,481.55,516.1,548.3,577.25,
           608,639,670,699,728.3,762.2,796]
EXPECTED_SHA = "742debbe00677a4585ebf9ac9282fa6f5281c1ae3af908fbce7afa70f3e4c870"
TOWNS = [
    ("太保市",1),("朴子市",28),("布袋鎮",60),("大林鎮",91),("民雄鄉",115),("溪口鄉",156),
    ("新港鄉",173),("六腳鄉",201),("東石鄉",231),("義竹鄉",258),("鹿草鄉",284),
    ("水上鄉",304),("中埔鄉",342),("竹崎鄉",374),("梅山鄉",409),("番路鄉",431),
    ("大埔鄉",445),("阿里山鄉",454),
]
FIELDS = ["town","first_station","last_station","first_page","last_page","count_stations",
          *[f"list{i}" for i in range(1,13)],"valid_votes","invalid_votes","ballots_cast",
          "issued_not_cast","issued_ballots","unused_ballots","registered_voters"]

def extract(pdf):
    import fitz

    assert hashlib.sha256(Path(pdf).read_bytes()).hexdigest() == EXPECTED_SHA
    observations = {}
    with fitz.open(pdf) as doc:
        assert len(doc)==20
        for page_idx,page in enumerate(doc,1):
            assert abs(page.rect.width - 841.92) < .1
            words = page.get_text("words")
            numeric = [(x,y,u,text) for x,y,u,_,text,*_ in words if re.fullmatch(r"[\d,]+",text)]
            for x,y,_,sid in numeric:
                if not (54<x<67 and y>128):
                    continue
                row = [None]*19
                for a,b,c,n in numeric:
                    if a<190 or abs(b-y)>2.9:
                        continue
                    center = (a+c)/2
                    j = min(range(19),key=lambda j:abs(center-CENTERS[j]))
                    assert abs(center-CENTERS[j])<=8 and row[j] is None
                    row[j] = int(n.replace(",",""))
                if not any(row):
                    continue
                station = int(sid.replace(",",""))
                assert station not in observations
                # Blanks in list columns must contribute zero to the nonnegative total.
                assert row[12] is not None and row[14] is not None and all(row[j] is not None for j in range(15,19))
                z = [0 if n is None else n for n in row]
                assert sum(z[:12]) == z[12] and z[12]+z[13] == z[14]
                assert z[14]+z[15] == z[16] and z[16]+z[17] == z[18]
                observations[station] = (page_idx,z)
    assert sorted(observations) == list(range(1,467))
    totals=[]
    for j,(town,start) in enumerate(TOWNS):
        end = TOWNS[j+1][1]-1 if j+1<len(TOWNS) else 466
        group=[observations[i] for i in range(start,end+1)]
        sums=list(map(sum,zip(*(r for _,r in group),strict=True)))
        result=[town,start,end,group[0][0],group[-1][0],len(group),*sums]
        totals.append(dict(zip(FIELDS,result,strict=True)))
    return totals

def verify(totals):
    asset=json.loads(Path("assets/history-national-assembly-2005.json").read_text())
    towns={x["town"]:x for x in asset["towns"] if x["county"]=="嘉義縣"}
    county=next(x for x in asset["counties"] if x["county"]=="嘉義縣")
    assert len(totals)==18 and {r["town"] for r in totals}==set(towns)
    official_keys=FIELDS[18:21]+["registered_voters"]
    assert official_keys==["valid_votes","invalid_votes","ballots_cast","registered_voters"]
    assert sum(int(r["count_stations"]) for r in totals)==466
    for r in totals:
        t=towns[r["town"]]
        assert int(r["last_station"])-int(r["first_station"])+1==int(r["count_stations"])
        assert [int(r[k]) for k in FIELDS[6:18]]==[v["votes"] for v in t["votes"]]
        assert all(int(r[k])==t[k] for k in official_keys)
    assert [sum(int(r[k]) for r in totals) for k in FIELDS[6:18]]==[v["votes"] for v in county["votes"]]
    assert all(sum(int(r[k]) for r in totals)==county[k] for k in official_keys)
    assert sum(int(r["issued_not_cast"]) for r in totals)==3

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--pdf",type=Path)
    p.add_argument("--write",action="store_true")
    args=p.parse_args()
    target=HERE/"chiayi-aggregation.tsv"
    assert not args.write or args.pdf
    if args.pdf:
        extracted=extract(args.pdf)
        if args.write:
            with target.open("w",newline="") as f:
                w=csv.DictWriter(f,fieldnames=FIELDS,delimiter="\t",lineterminator="\n")
                w.writeheader()
                w.writerows(extracted)
    with target.open() as f:
        current=list(csv.DictReader(f,delimiter="\t"))
    if args.pdf:
        assert current==[{k:str(v) for k,v in r.items()} for r in extracted]
    verify(current)
    print("PASS: 466 contiguous precincts aggregated to 18 towns, 304 required county/town cells match")
