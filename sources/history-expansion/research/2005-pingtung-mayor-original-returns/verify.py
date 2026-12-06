#!/usr/bin/env python3
"""Cross-check the 2005 Pingtung county mayor original precinct rollups."""
import argparse
import csv
import hashlib
from html import unescape
import json
import re
import subprocess
from pathlib import Path
from collections import defaultdict

ap = argparse.ArgumentParser()
ap.add_argument("pdf", type=Path)
ap.add_argument("--repo", type=Path, default=Path.cwd())
ap.add_argument("--write", action="store_true")
ap.add_argument("--nccu",type=Path)
ap.add_argument("--bulletin",type=Path)
a = ap.parse_args()
here = Path(__file__).resolve().parent
source = json.loads((here/"source.json").read_text())
assert hashlib.sha256(a.pdf.read_bytes()).hexdigest()==source["sha256"]
pages = subprocess.check_output(["pdftotext","-layout",str(a.pdf),"-"],text=True).split("\f")
assert len(pages)==37 and not pages[-1].strip()
base = json.loads((a.repo/"assets/history-local-2005.json").read_text())
contest, = (r for r in base["contests"] if r["contest_id"]=="2005-mayor:屏东县:regional:屏东县")
profiles = {r["town"]:r for r in base["townProfiles"] if r["office"]=="mayor" and r["county"]=="屏东县"}
rows = {(r["town"],int(r["number"])):r["votes"] for r in base["rows"]
        if r["type"]=="mayor" and r["county"]=="屏东县"}
assert len(profiles)==33 and len(rows)==136
# Use same-date, same-county township names for historical script/orthography only.
mapping = {r["district_name_official"]:r["district_name"] for r in base["contests"]
           if r["election_id"]=="2005-township" and r["county_name"]=="屏东县"}
assert set(mapping.values())==set(profiles)

cnames = ["曹啟鴻","宋麗華","王進士","李景雯"]
assert any(line.split()[:4]==cnames for line in pages[0].splitlines())
for k,n in enumerate(cnames,1):
    row, = (r for r in base["candidacies"] if r["contest_id"]==contest["contest_id"] and int(r["ballot_number"])==k)
    assert row["candidate_name_official"]==n
stats_fields = "valid_votes invalid_votes ballots_cast issued_not_cast issued unused registered_voters".split()
fields = [f"candidate_{i}_votes" for i in range(1,5)] + stats_fields
town = None
parsed_num = 0
subtotals = {}
precincts = defaultdict(list)
anomalies = []
diffs = []
county = None

def ints(r):
    return [int(x.replace(",","")) for x in r.split()]

for p,text in enumerate(pages[:-1],1):
    lines = text.splitlines()
    for i,line in enumerate(lines):
        if m := re.fullmatch(r"\s*總\s*計\s+([\d ,]+)\s*",line):
            assert county is None
            county = ints(m[1])
        if m := re.fullmatch(r"\s*([^\d.]+?合\s*計)\s+([\d ,]+)\s*",line):
            town = re.sub(r"\s+","",m[1])[:-2]
            assert town in mapping and town not in subtotals
            subtotals[town] = (p,ints(m[2]))
        if m := re.match(r"^\s*(\d+)\.",line):
            assert int(m[1]) == parsed_num + 1, (p,parsed_num,m[1])
            parsed_num += 1
            if parsed_num == 409:
                assert p == 23 and ".77" in line and line.split()[-3:] == ["371",".77","448"]
                # Original fractional glyph is invalid for a count; derived only from G-E.
                anomalies.append([town,p,parsed_num,"printed_unused_non_integer",448-371,".77"])
                line = line.replace(".77",str(448-371))
            found = re.search(r"((?:\s+\d[\d,]*)+)\s*$",line)
            if not found or len(found[1].split()) != 11:
                found = re.fullmatch(r"\s*((?:\d[\d,]*\s+)*\d[\d,]*)\s*",lines[i+1])
            assert found and len(found[1].split())==11, (p,parsed_num,line)
            values = ints(found[1])
            precincts[town].append((p,values))
            checks = {
                "sum_candidate_votes": (sum(values[:4]),values[4]),
                "valid_plus_invalid": (values[4]+values[5],values[6]),
                "cast_plus_issued_not_cast": (values[6]+values[7],values[8]),
                "issued_plus_unused": (values[8]+values[9],values[10]),
            }
            for k,(l,r) in checks.items():
                if l!=r:
                    anomalies.append([town,p,parsed_num,k,l,r])
assert set(subtotals)==set(precincts)==set(mapping) and county and len(county)==11
stats=[]; sums=[]
for n,(p,v) in subtotals.items():
    key=mapping[n]
    subset=precincts[n]
    z=list(map(sum,zip(*(x for _,x in subset))))
    stats.append([n,key,p,*v])
    for i,k in enumerate(fields):
        main=rows[(key,i+1)] if i<4 else profiles[key].get(k)
        if main is not None and v[i]!=main:
            diffs.append([n,k,v[i],main,p])
        sums.append([n,k,p,f"{subset[0][0]}-{subset[-1][0]}",len(subset),v[i],z[i],z[i]-v[i]])
assert all(len(v)==11 for _,v in subtotals.values())
county_sums=list(map(sum,zip(*(v for _,v in subtotals.values()))))
for i,k in enumerate(fields):
    main=rows[("",i+1)] if i<4 else contest.get(k)
    if main is not None and county[i]!=main:
        diffs.append(["總計",k,county[i],main,1])
    if county[i]!=county_sums[i]:
        diffs.append(["總計",f"{k}:town_sum",county[i],county_sums[i],1])

def output(name,header,data):
    with (here/name).open("w" if a.write else "r",encoding="utf-8",newline="") as f:
        if a.write:
            w=csv.writer(f,lineterminator="\n"); w.writerow(header);w.writerows(data)
        else:
            assert list(csv.reader(f))==[header,*[[str(x) for x in r] for r in data]],name
output("town-results.csv",["printed_town","main_town","pdf_page",*fields],stats)
output("county-results.csv",fields,[county])
output("source-differences.csv","scope field printed comparison pdf_page".split(),diffs)
output("precinct-rollups.csv","town field subtotal_pdf_page precinct_pdf_pages precinct_count printed_subtotal summed_precincts delta".split(),sums)
output("accounting-flags.csv","town pdf_page precinct_number check calculated printed".split(),anomalies)
print("towns",len(stats),"stations",parsed_num)
print("county/town differences",diffs)
print("precinct rollup differences",*[r for r in sums if r[-1]],sep="\n")
print("accounting flags",*anomalies,sep="\n")

if a.bulletin:
    assert hashlib.sha256(a.bulletin.read_bytes()).hexdigest() == source["bulletin"]["sha256"]
bulletin = [("男","民主進步黨"),("女",""),("男","中國國民黨"),("男","")]
if a.nccu:
    raw = a.nccu.read_bytes()
    assert hashlib.sha256(raw).hexdigest()==source["nccu"]["sha256"]
    p = r'<tr><td[^>]*><a href="[^"]*">屏東縣</a></td><td[^>]*><a href="[^"]*">([^<]+)</a></td>(.*?)</tr>'
    found=[]
    for name,rest in re.findall(p,unescape(raw.decode()),re.S):
        b,s,_birth,party,v,pct,win,inc = [item.strip() for item in re.findall(r"<td[^>]*>([^<]+)</td>",rest)]
        k=int(b)
        sex = {"M":"男","F":"女"}[s]
        assert name==cnames[k-1] and sex==bulletin[k-1][0]
        c, = (r for r in base["candidacies"] if r["contest_id"]==contest["contest_id"] and int(r["ballot_number"])==k)
        assert int(v)==c["votes"] and (win=="Y")==c["elected_official"] and (inc=="Y")==c["incumbent_at_election"] and sex==c["gender"]
        assert abs(float(pct.strip("%"))-100*int(v)/county[4]) <= 0.00501
        assert c["party_name_official"]==("無" if party=="無黨籍及未經政黨推薦" else party)
        found.append([b,name,sex,bulletin[k-1][1],party,v,pct,win,inc])
    assert len(found)==4
    output("candidate-crosscheck.csv","ballot printed_name printed_sex bulletin_membership nccu_recommendation votes printed_share nccu_elected nccu_incumbent".split(),found)
assert not diffs and parsed_num==620 and all(r[-1]==0 for r in sums)
