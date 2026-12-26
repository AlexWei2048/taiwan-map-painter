#!/usr/bin/env python3
"""Reproduce comparisons from two official Pingtung mayoral return sheets."""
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
src=json.loads((here/"source.json").read_text())
fields="candidate_1_votes candidate_2_votes candidate_3_votes valid_votes invalid_votes ballots_cast issued_not_cast issued unused registered_voters".split()
data,diffs,account=[],[],[]
precinct_cross=[]

def output(name,header,rows):
    with (here/name).open("w" if a.write else "r",encoding="utf-8",newline="") as f:
        if a.write:
            w=csv.writer(f,lineterminator="\n"); w.writerow(header); w.writerows(rows)
        else:
            assert list(csv.reader(f))==[header,*[[str(v) for v in r] for r in rows]]

def integer(s):
    return int(s.replace(",",""))

def profile_fields(r):
    return [r.get(k) for k in fields[3:]]

for year in (1997,2001):
    spec=src[str(year)]
    pdf=a.inputs/f"{year}.pdf"
    assert hashlib.sha256(pdf.read_bytes()).hexdigest()==spec["sha256"]
    pages=subprocess.check_output(["pdftotext","-layout",str(pdf),"-"],text=True).split("\f")
    assert len(pages)-1 == spec["page_count"]
    assert all(n in pages[0] for n in spec["printed_candidates"])
    left=[]
    for line in pages[0].splitlines():
        m=re.fullmatch(r"\s*(總\s*計|[\u3400-\u9fff]+[市鎮鄉])\s+((?:[\d,]+\s+)*[\d,]+)(?:\s+([\d.]+%))?\s*",line)
        if m:
            n=re.sub(r"\s+","",m[1])
            v=[integer(x) for x in m[2].split()]
            assert len(v)==(10 if year==1997 else 8)
            left.append((n,v,m[3]))
    assert len(left)==34 and left[0][0]=="總計"
    if year==2001:
        # Columns F–H are on the adjacent page, without labels. Every row
        # is independently constrained by registered=issued+unused and the rate.
        right=[row.split() for row in pages[1].splitlines()
               if re.fullmatch(r"\s*\d+\s+\d+\s+[\d.]+%\s*",row)]
        assert len(right)==34
        left=[(town,v+[int(u),int(g)],pct) for (town,v,_),(u,g,pct) in zip(left,right)]

    base=json.loads((a.repo/f"assets/history-local-{year}.json").read_text())
    match=[r for r in base["contests"] if r["election_id"]==f"{year}-mayor" and r["county_name"]=="屏东县"]
    assert len(match)==1
    contest=match[0]
    profiles={r["town"]:r for r in base["townProfiles"] if r["office"]=="mayor" and r["county"]=="屏东县"}
    b={(r["town"],int(r["number"])):r["votes"] for r in base["rows"] if r["type"]=="mayor" and r["county"]=="屏东县"}
    # Map source spelling through same-county official township registration names.
    refs=json.loads((a.repo/"assets/history-local-2005.json").read_text())
    mapping={r["district_name_official"]:r["district_name"] for r in refs["contests"]
             if r["election_id"]=="2005-township" and r["county_name"]=="屏东县"}
    mapping["霧台鄉"]=mapping["霧臺鄉"]
    mapping["恒春鎮"]=mapping["恆春鎮"]
    assert len(profiles)==33 and len(b)==102, (year,len(profiles),len(b))
    for i,n in enumerate(spec["printed_candidates"],1):
        r,=(r for r in base["candidacies"] if r["contest_id"]==contest["contest_id"] and int(r["ballot_number"])==i)
        assert r["candidate_name_official"]==n,(year,i,n,r["candidate_name_official"])
    for name,v,pct in left:
        k="" if name=="總計" else mapping[name]
        cur=contest if k=="" else profiles[k]
        old=[b[(k,i)] for i in range(1,4)] + profile_fields(cur)
        for field,x,y in zip(fields,v,old):
            if y is not None and x!=y:
                diffs.append([year,name,field,x,y])
        expect=[sum(v[:3]),v[3]+v[4],v[5]+v[6],v[7]+v[8],round(v[5]/v[9]*100,2)]
        printed=[v[3],v[5],v[7],v[9],float(pct.rstrip("%"))]
        for field,x,y in zip(["candidate_sum","valid_plus_invalid","cast_plus_uncast","issued_plus_unused","turnout_pct"],expect,printed):
            if x!=y:
                account.append([year,name,field,x,y])
        data.append([year,name,k,"1" if year==1997 else "1–2",*v,pct])
    for field, value, summed in zip(fields,left[0][1],map(sum,zip(*(v for _,v,_ in left[1:])))):
        if value!=summed:
            account.append([year,"總計","town_sum_"+field,summed,value])
    if year==2001:
        p_rows=[]
        for page,t in enumerate(pages[2:-1],3):
            for l in t.splitlines():
                # Last 11 integer columns are precinct ID followed by 10 values.
                l=l.replace("投票所編號1","投票所編號 1")
                m=re.search(r"((?:\s+[\d,]+){11})\s*$",l)
                if m:
                    v=[integer(x) for x in m[1].split()]
                    if v[0]==len(p_rows)+1:
                        p_rows.append(v[1:])
        assert len(p_rows)==spec["precinct_count"],len(p_rows)
        for k,value,ps in zip(fields,left[0][1],map(sum,zip(*p_rows))):
            precinct_cross.append([year,k,value,ps,ps-value,"3–15"])
assert len(data)==68 and len(precinct_cross)==10
assert not diffs and not account and all(row[-2]==0 for row in precinct_cross)
output("county-town-totals.csv",["year","printed_scope","main_town","pdf_page",*fields,"printed_turnout_pct"],data)
output("comparison-differences.csv","year scope field printed main".split(),diffs)
output("arithmetic-flags.csv","year scope check computed printed".split(),account)
output("county-precinct-rollup.csv","year field county_printed summed_precincts delta precinct_pdf_pages".split(),precinct_cross)
print("compared:",len(data),"rows; diffs:",diffs,"; accounting:",account)
print("precinct differences",[r for r in precinct_cross if r[-2]])
