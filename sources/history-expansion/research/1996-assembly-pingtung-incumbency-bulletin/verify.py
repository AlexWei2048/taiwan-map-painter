#!/usr/bin/env python3
"""Check the transcribed public bulletin against the county election table."""
import csv
import hashlib
import json
import re
import sys
from html import unescape
from pathlib import Path

here=Path(__file__).resolve().parent
src=json.loads((here/"evidence.json").read_text())
html_bytes=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(html_bytes).hexdigest()==src["sources"]["nccu"]["sha256"]
if len(sys.argv)>2:
    assert hashlib.sha256(Path(sys.argv[2]).read_bytes()).hexdigest()==src["sources"]["bulletin"]["sha256"]
with (here/"printed-registration.tsv").open(newline="") as f:
    bulletin={(int(r["district"]),int(r["ballot"])):r for r in csv.DictReader(f,delimiter="\t")}
assert len(bulletin)==16
snap=json.loads(Path("sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json").read_text())
districts={int(d["code"][-2:]):d for d in snap["districts"] if d["county"]=="屏東縣"}
nccu={}
for r in unescape(html_bytes.decode()).split("<tr>"):
    if not ("屏東縣第一選區" in r or "屏東縣第二選區" in r):
        continue
    cells=[re.sub(r'<a href="[^"]*">|</a>',"",x).strip() for x in re.findall(r"<td[^>]*>(.*?)</td>",r)]
    dist,name,b,sex,_birth,party,votes,_pct,elected,incumbent=cells
    d=1 if "第一" in dist else 2
    nccu[d,int(b)]=[name,{"M":"男","F":"女"}[sex],party,int(votes),elected=="Y",incumbent=="Y"]
assert set(nccu)==set(bulletin)
scope_changes=[]
diff=[]
for d,raw in sorted(districts.items()):
    scope=src["scope"][str(d)]
    expected={t["town"] for t in raw["towns"]}
    nmap={"三地門鄉":"地門鄉","霧台鄉":"霧臺鄉"}
    assert {nmap.get(n,n) for n in scope}==expected
    scope_changes.extend((d,nmap[n],n) for n in scope if n in nmap)
    for c in raw["candidates"]:
        key=(d,c["number"])
        name,sex,party,votes,elected,inc=nccu[key]
        pub=bulletin[key]
        assert name==pub["name"]==c["name"] and sex==pub["sex"]==c["gender"]
        assert votes==c["votes"] and elected==c["elected"]
        if pub["printed_party_column"]=="[blank]":
            assert party=="無黨籍及未經政黨推薦"
        else:
            assert party==pub["printed_party_column"]==c["party"]
        if inc!=c["incumbent"]:diff.append((d,c["number"],name,c["incumbent"],inc))
assert diff==[(2,1,"廖婉汝",False,True)],diff
assert len(src["scope"]["1"])==12 and len(src["scope"]["2"])==21
print("16 candidates match identities; one incumbency discrepancy:",diff)
print("Text scopes reconcile across 33 townships; raw spelling notes:",scope_changes)
