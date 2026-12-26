#!/usr/bin/env python3
"""Reproduce 1993 vote/profile checks and three visually transcribed bulletins."""
import argparse
import csv
import hashlib
import json
import re
import subprocess
from pathlib import Path

ap=argparse.ArgumentParser()
ap.add_argument("inputs",type=Path)
ap.add_argument("--repo",type=Path,default=Path.cwd())
ap.add_argument("--write",action="store_true")
a=ap.parse_args()
here=Path(__file__).resolve().parent
sources=json.loads((here/"source.json").read_text())
for p,s in sources["files"].items():
    assert hashlib.sha256((a.inputs/p).read_bytes()).hexdigest()==s["sha256"],p

def base(y):
    return json.loads((a.repo/f"assets/history-local-{y}.json").read_text())

def cands(d,y):
    return {int(r["ballot_number"]):r for r in d["candidacies"]
            if r["contest_id"]==f"{y}-mayor:屏东县:regional:屏东县"}

def export(name, header, rows):
    with (here/name).open("w" if a.write else "r",encoding="utf-8",newline="") as f:
        if a.write:
            w=csv.writer(f,lineterminator="\n");w.writerow(header);w.writerows(rows)
        else:
            assert list(csv.reader(f))==[header,*[[str(x) for x in row] for row in rows]]

txt=subprocess.check_output(["pdftotext","-layout",str(a.inputs/"returns.pdf"),"-"],text=True)
left,right,_blank=txt.split("\f")
assert "82.11.27" in right and "第12屆縣長選舉" in left
fields="candidate_1_votes candidate_2_votes candidate_3_votes candidate_4_votes valid_votes invalid_votes ballots_cast issued_not_cast issued unused registered_voters".split()
left_rows=[]
for l in left.splitlines():
    m=re.fullmatch(r"\s*(總計|[\u3400-\u9fff]+[市鄉鎮])\s+((?:[\d,-]+\s+){7}[\d,-]+)\s*",l)
    if m:
        left_rows.append((m[1],m[2].split()))
right_rows=[l.split() for l in right.splitlines()
            if re.fullmatch(r"\s*(?:[\d,]+\s+){3}[\d.]+%\s*",l)]
assert len(left_rows)==len(right_rows)==34
d=base(1993)
contest,=(r for r in d["contests"] if r["contest_id"]=="1993-mayor:屏东县:regional:屏东县")
profiles={r["town"]:r for r in d["townProfiles"] if r["county"]=="屏东县" and r["office"]=="mayor"}
town_keys={r["district_name_official"]:r["district_name"] for r in base(2005)["contests"]
           if r["county_name"]=="屏东县" and r["election_id"]=="2005-township"}
assert len(profiles)==33 and set(town_keys.values())==set(profiles)
town_rows={(r["town"],int(r["number"])):r["votes"] for r in d["rows"] if r["county"]=="屏东县" and r["type"]=="mayor"}
assert len(town_rows)==136
col_names=["伍澤元","張文安","李景雯","蘇貞昌"]
assert any(l.split() == ["候選人姓名", *col_names] for l in left.splitlines())
for b, name in enumerate(col_names,1):
    assert cands(d,1993)[b]["candidate_name_official"]==name

results=[]; diffs=[]
for (name,x),(*y,pct) in zip(left_rows,right_rows):
    orig=x+y
    nums=[int(v.replace(",","")) if v!="-" else 0 for v in orig]
    dash=[k for k,v in zip(fields,orig) if v=="-"]
    b1,b2,b3,b4,valid,invalid,cast,uncast,issued,unused,registered=nums
    assert b1+b2+b3+b4==valid and valid+invalid==cast and cast+uncast==issued and issued+unused==registered
    assert abs(100*cast/registered-float(pct.rstrip("%")))<=.00501
    town="" if name=="總計" else town_keys[name]
    official=contest if not town else profiles[town]
    base_nums=[town_rows[(town,i)] for i in range(1,5)] + [official.get(k) for k in fields[4:]]
    for k,p,q in zip(fields,nums,base_nums):
        if q is not None and p!=q:
            diffs.append([name,k,p,q])
    results.append([name,town,*nums,pct,"|".join(dash)])
assert results[0][0]=="總計"
assert [sum(row[2+i] for row in results[1:]) for i in range(11)]==results[0][2:13]
export("1993-county-town-returns.csv",["printed_scope","main_town",*fields,"printed_turnout","raw_dash_fields"],results)
export("1993-comparison-differences.csv",["scope","field","printed","existing"],diffs)
records={
    1993: [("伍澤元","男","中國國民黨"),("張文安","男",""),("李景雯","男",""),("蘇貞昌","男","民主進步黨")],
    1997: [("蘇嘉全","男","民主進步黨"),("李景雯","男",""),("曾永權","男","中國國民黨")],
    2001: [("李景雯","男",""),("王進士","男","中國國民黨"),("蘇嘉全","男","民主進步黨")],
}
out=[]
for y,rs in records.items():
    local=cands(base(y),y)
    assert len(rs)==len(local)
    for b,(name,sex,party) in enumerate(rs,1):
        assert local[b]["candidate_name_official"]==name and local[b]["gender"]==sex
        out.append([y,b,name,sex,party,1])
export("registration-bulletins.csv","year ballot_number printed_name printed_sex printed_membership_column pdf_page".split(),out)
assert not diffs and len(out)==10 and sum(bool(r[4]) for r in out)==6
print("1993: 33 township rows plus county;",len(diffs),"differences:",diffs)
print("Bulletins: 10 ballot/name/sex matches, 6 nonempty membership entries.")
