#!/usr/bin/env python3
"""Verify NCCU turnout and candidate details; omit personal birth data."""
import argparse
import csv
import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("inputs", type=Path, help="Directory with four NCCU HTML responses")
ap.add_argument("--repo", type=Path, default=Path.cwd())
ap.add_argument("--write", action="store_true")
args = ap.parse_args()
here = Path(__file__).resolve().parent

class Table(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows, self.row, self.cell = [], [], None

    def handle_starttag(self, tag, attrs):
        if tag in ("td", "tr"):
            self.close_cell()
        if tag == "tr":
            self.close_row()
        if tag == "td":
            self.cell = []

    def handle_endtag(self, tag):
        if tag in ("td", "tr", "table"):
            self.close_cell()
        if tag in ("tr", "table"):
            self.close_row()

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)

    def close_cell(self):
        if self.cell is not None:
            self.row.append(" ".join("".join(self.cell).split()))
            self.cell = None

    def close_row(self):
        if self.row:
            self.rows.append(self.row)
            self.row = []

def load(key):
    return json.loads((args.repo / key).read_text())

def rows(key):
    p = args.inputs / key
    data = p.read_bytes()
    source = json.loads((here / "source.json").read_text())
    assert hashlib.sha256(data).hexdigest() == source[key]["sha256"], key
    h = Table()
    h.feed(data.decode("utf-8-sig"))
    return h.rows

def export(name, fields, data):
    with (here / name).open("w" if args.write else "r", encoding="utf-8", newline="") as f:
        if args.write:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(fields)
            w.writerows(data)
        else:
            assert list(csv.reader(f)) == [fields, *[[str(x) for x in r] for r in data]], name

from collections import Counter
fields="registered_voters ballots_cast valid_votes invalid_votes".split()
dst, cand, diffs, checks = [], [], [], []
for year in (1998,2002):
    d=load(f"assets/history-local-{year}.json")
    contest={r["district_name_official"]:r for r in d["contests"]
             if r["election_id"]==f"{year}-township" and r["county_name"]=="屏东县"}
    names={r["contest_id"]:n for n,r in contest.items()}
    currents={(names[r["contest_id"]],int(r["ballot_number"])):r for r in d["candidacies"]
              if r["contest_id"] in names}
    summary={}
    def norm_town(s):
        return s.removeprefix("屏東縣").replace("霧台鄉","霧臺鄉").replace("恒春鎮","恆春鎮")
    for row in rows(f"{year}-summary.html"):
        if not row[0].startswith("屏東縣"):
            continue
        town=norm_town(row[0])
        assert town in contest and town not in summary and len(row)==15
        v=[int(row[i]) for i in (2,9,10,11)]
        assert v[0]>=v[1]==v[2]+v[3]
        for k,x in zip(fields,v):
            old=contest[town].get(k)
            if x!=old: diffs.append([year,town,"",k,x,old])
        n,w=int(row[3]),int(row[6])
        summary[town]=(v,n,w)
        dst.append([year,town,*v,n,w])
    assert set(summary)==set(contest) and len(summary)==33
    seen=set(); sv,ncount,wcount=Counter(),Counter(),Counter()
    for row in rows(f"{year}-candidates.html"):
        if not row[0].startswith("屏東縣"):
            continue
        assert len(row)==10
        district,name,b,sex,_birth,party,v,pct,win,inc=row
        town=norm_town(district)
        b=int(b);v=int(v)
        key=(town,b)
        assert key not in seen;seen.add(key)
        old=currents[key]
        pcheck=party
        if party=="無黨籍及未經政黨推薦" and old["party_name_official"] in ("無","無黨籍"):
            pcheck=old["party_name_official"]
        if pcheck.replace("臺","台")==old["party_name_official"].replace("臺","台"):
            pcheck=old["party_name_official"]
        for k,x in zip("candidate_name_official gender party_name_official votes elected_official incumbent_at_election".split(),
                       [name,{"M":"男","F":"女"}[sex],pcheck,v,win=="Y",inc=="Y"]):
            if x!=old[k]: diffs.append([year,town,b,k,x,old[k]])
        assert abs(float(pct.strip("%"))-100*v/summary[town][0][2])<=.00501
        sv[town]+=v;ncount[town]+=1;wcount[town]+=(win=="Y")
        cand.append([year,town,b,name,sex,party,v,pct,win,inc])
    assert seen==set(currents)
    for town,(v,n,w) in summary.items():
        assert (sv[town],ncount[town],wcount[town])==(v[2],n,w)
        assert w==contest[town]["seats"]==1
    checks.append((year,len(summary),len(seen),sum(wcount.values())))
assert checks == [(1998,33,83,33),(2002,33,88,33)] and not diffs
export("returns.csv",["year","nccu_town",*fields,"candidates","winners"],dst)
export("candidates.csv","year town ballot_number printed_name sex recommendation votes printed_share elected incumbent".split(),cand)
export("differences.csv","year town ballot_number field nccu existing".split(),diffs)
print(checks)
print(*diffs,sep="\n")
