#!/usr/bin/env python3
"""Reproduce from official 3-7.xls, 3-8.xls and 3-11.xls with xlrd, or validate the committed JSON."""
import argparse
from collections import Counter
from datetime import date
from decimal import Decimal
from hashlib import sha256
import json
from pathlib import Path

P = Path(__file__).resolve().parent
R = P.parents[3]
FIELDS = ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes")
TOWNS = {
    "南投市":"南投市", "埔里鎮":"埔里镇", "草屯鎮":"草屯镇", "竹山鎮":"竹山镇",
    "集集鎮":"集集镇", "名間鄉":"名间乡", "鹿谷鄉":"鹿谷乡", "中寮鄉":"中寮乡",
    "魚池鄉":"鱼池乡", "國姓鄉":"国姓乡", "水里鄉":"水里乡", "信義鄉":"信义乡", "仁愛鄉":"仁爱乡",
}
FOOTERS = {"3-7":44, "3-8":43, "3-11":47}
GROUPS = [
    ("3-7", range(14,22), "legislative", "regular", "county"),
    ("3-7", range(22,35), "legislative", "regular", "town"),
    ("3-7", [35], "legislative", "by-election", "district"),
    ("3-7", range(37,44), "legislative", "by-election", "town"),
    ("3-8", range(22,30), "mayor", "regular", "county"),
    ("3-8", range(30,43), "mayor", "regular", "town"),
    ("3-11", [25], "township", "by-election", "town"),
]
EVIDENCE = P/"evidence.json"
def load(s):
    return json.loads((R/s).read_text())
def clean(v):
    return int(v) if isinstance(v,float) and v.is_integer() else v
def convert(sheets):
    out = []
    for tab, rows, office, nature, level in GROUPS:
        for row in rows:
            raw = [clean(v) for v in sheets[tab].row_values(row-1)]
            town = None
            if level == "town":
                town = ("草屯鎮" if tab=="3-11" else
                        "".join(raw[0].split())[:3] if tab=="3-8" else raw[0].strip())
                assert town in TOWNS
            stats = dict(zip(FIELDS, (raw[i] for i in (5,9,10,11))))
            entry = dict(table=tab,row=row,raw_cells=raw,office=office,nature=nature,level=level,
                         election_date=date(raw[2]+1911,raw[3],raw[4]).isoformat(),town=town,
                         statistics=stats,verification="official_yearbook_match_against_existing")
            if level!="town" or tab=="3-11":
                entry["candidate_counts_as_printed"] = dict(zip(("total","male","female"),raw[6:9]))
            if tab=="3-7" and level!="town":
                entry["elected_counts_as_printed"] = dict(zip(("total","male","female"),raw[12:15]))
            if tab in {"3-8","3-11"} and isinstance(raw[12],str) and raw[12] and (level!="town" or tab=="3-11"):
                entry["winner_name_as_printed"] = raw[12]
            if nature=="by-election":
                entry["contest_id"] = ("by:legislative:2015-02-07:南投县:2" if tab=="3-7"
                                       else "by:township:2011-01-08:南投县:草屯鎮")
            if office=="mayor" and entry["election_date"]=="1989-12-02":
                entry["verification"]="new_official_county_profile_candidate_votes_and_winner_corroborated"
            out.append(entry)
    return out

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("--workbook-dir",type=Path)
parser.add_argument("--generate",action="store_true")
args=parser.parse_args()
if args.workbook_dir:
    import xlrd
    files={k:args.workbook_dir/f"{k}.xls" for k in FOOTERS}
    sheets={k:xlrd.open_workbook(str(f)).sheet_by_index(0) for k,f in files.items()}
    tables={k:{"member":f"110年/03行政組織/{k}.xls","sha256":sha256(files[k].read_bytes()).hexdigest(),
               "sheet":s.name,"published_title":next(v for v in s.row_values(1) if v),
               "source_credit_row":FOOTERS[k],"source_credit_as_printed":s.row_values(FOOTERS[k]-1)[0]}
            for k,s in sheets.items()}
    assert all("本縣選舉委員會" in t["source_credit_as_printed"] for t in tables.values())
    extracted=convert(sheets)
    if args.generate:
        package={"schema_version":1,"baseline_main":"41af7ed7f40090b971754de1be0b3f10b48fba90",
                 "county":"南投縣","publisher":"南投縣政府主計處","publication":"110年南投縣統計要覽",
                 "source_index":"https://www.nantou.gov.tw/big5/bureau/download_detail.php?cid=1375&dptid=376480000au230000&id=143746",
                 "source_archive":"https://www.nantou.gov.tw/upload/143746_f1.rar",
                 "source_archive_sha256":"b2e35ae198d922e3cb1a09c6d4515689d82f68a4f0151a316644f46f2153726d",
                 "tables":tables,"records":extracted}
        EVIDENCE.write_text(json.dumps(package,ensure_ascii=False,indent=2)+"\n")
data=json.loads(EVIDENCE.read_text())
if args.workbook_dir:
    assert data["tables"]==tables and data["records"]==extracted

by={c["id"]:c for c in load("assets/history-by-elections.json")["contests"]}
checks=Counter()
for e in data["records"]:
    y=int(e["election_date"][:4])
    office,level,town=e["office"],e["level"],e["town"]
    proposed=list(e["statistics"].values())
    assert 0 <= proposed[1] <= proposed[0] and proposed[1] == proposed[2]+proposed[3], e
    cand=e.get("candidate_counts_as_printed"); elected=e.get("elected_counts_as_printed")
    for counter in (cand,elected):
        if counter and "-" not in counter.values():
            assert counter["total"]==counter["male"]+counter["female"],e
    if "contest_id" in e:
        d=by[e["contest_id"]]
        if town and office=="legislative":
            d=next(t for t in d["town_results"] if t["name"]==town)
        if "winner_name_as_printed" in e:
            assert [c["name"] for c in d["candidates"] if c["elected"]]==[e["winner_name_as_printed"]]
        orig=[d["turnout"][k] for k in ("electorate","ballots","valid","invalid")]
    elif office=="mayor":
        if y==1989:
            d=next(c for c in load("sources/history-expansion/mayor-1989-secondary-staging.json")["contests"] if c["county"]=="南投縣")
            w=next(c for c in load("sources/history-expansion/mayor-1989-provincial-winners-p411.json")["winners"] if c["county"]=="南投縣")
            assert sum(c["votes"] for c in d["candidates"])==proposed[2]
            assert len(d["candidates"])==cand["total"]==3 and w["name"]==e["winner_name_as_printed"]=="林源朗"
            assert all(d.get(k) in (None,v) for k,v in zip(FIELDS,proposed))
            checks["new_mayor_statistics"]+=4
            continue
        d=load(f"assets/history-local-{y}.json")
        if town:
            c=next(c for c in d["townProfiles"] if c["office"]==office and c["county"]=="南投县" and c["town"]==TOWNS[town])
        else:
            c=next(c for c in d["contests"] if c["election_id"]==f"{y}-mayor" and c["county_name"]=="南投县")
            w=[r["candidate_name_official"] for r in d["candidacies"] if r["contest_id"]==c["contest_id"] and r["elected_official"]]
            assert w==[e["winner_name_as_printed"]], (y,w)
        orig=[c[k] for k in FIELDS]
    elif y==1989:
        c=next(c for c in load("sources/history-expansion/legislative-1989-secondary-staging.json")["contests"] if c["county"]=="南投縣")
        assert c["district"]=="臺灣省第八選舉區" and len(c["candidates"])==cand["total"]==7
        assert sum(r["votes"] for r in c["candidates"])==proposed[2]
        assert sum(r["elected_as_listed"] for r in c["candidates"])==elected["total"]==2
        orig=[c["statistics"][k] for k in FIELDS]
    else:
        b=load(f"assets/history-legislative-turnout-{y}.json")["ballots"]["regional"]
        orig=b["town"]["南投县"][TOWNS[town]] if town else b["county"]["南投县"]
    if proposed!=orig:
        print("SOURCE DIFFERENCE",e["table"],e["row"],office,y,town,proposed,orig)
    for a,b in zip(proposed,orig):
        checks["matching_existing_statistics" if a==b else "conflicting_existing_statistics"]+=1

for group in [("3-7",21,22,34),("3-7",35,37,43),("3-8",29,30,42)]:
    tab,total,start,end=group
    allrows={e["row"]:e["statistics"] for e in data["records"] if e["table"]==tab}
    for k in FIELDS:
        assert sum(allrows[row][k] for row in range(start,end+1))==allrows[total][k],(group,k)
assert len(data["records"])==51 and checks=={"new_mayor_statistics":4,"matching_existing_statistics":200}, checks
print(len(data["records"]), dict(checks))
