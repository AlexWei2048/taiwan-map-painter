#!/usr/bin/env python3
"""Verify the pinned original pages and 1996 NCCU incumbency discrepancies."""
import csv
import hashlib
import json
import re
import sys
from html import unescape
from pathlib import Path

here=Path(__file__).resolve().parent
inputs=Path(sys.argv[1])
spec=json.loads((here/"evidence.json").read_text())
for key,info in spec["bulletins"].items():
    assert hashlib.sha256((inputs/f"{key}.pdf").read_bytes()).hexdigest()==info["sha256"],key
raw=(inputs/"nccu.html").read_bytes()
assert hashlib.sha256(raw).hexdigest()==spec["nccu"]["sha256"]
with (here/"rows.csv").open(newline="") as fh:
    evidence=list(csv.DictReader(fh))
expected={(r["district_code"],int(r["ballot"])):r for r in evidence}
base=json.loads(Path("sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json").read_text())
districts={d["district"]:d for d in base["districts"] if d["county"] in ["臺北縣"]}
aliases={k.removesuffix("選區"): k for k in districts if k.removesuffix("選區")==districts[k]["county"]}
seen=set(); differences=set(); nccu_incumbent_winners=0
for tr in unescape(raw.decode()).split("<tr>"):
    cells=[re.sub(r'<a href="[^"]*">|</a>',"",x).strip() for x in re.findall(r"<td[^>]*>(.*?)</td>",tr)]
    if cells:
        cells[0]=aliases.get(cells[0], cells[0])
    if not cells or cells[0] not in districts:
        continue
    d,name,b,sex,_birth,party,raw_votes,share,elected,inc=cells
    district=districts[d]
    ballot=int(b)
    candidate,=(c for c in district["candidates"] if c["number"]==ballot)
    assert candidate["name"]==name and candidate["votes"]==int(raw_votes) and candidate["elected"]==(elected=="Y")
    nccu_incumbent_winners += elected=="Y" and inc=="Y"
    k=(district["code"],ballot)
    assert k not in seen
    seen.add(k)
    if (inc=="Y")!=candidate["incumbent"]:
        r=expected[k]
        assert r["district"]==d and r["name"]==name and r["current"]=="false" and r["nccu"]=="true"
        differences.add(k)
assert len(seen)==sum(len(d["candidates"]) for d in districts.values())
assert differences==set(expected)
assert nccu_incumbent_winners==spec["coverage"]["nccuCandidateIncumbentWinners"]
assert hashlib.sha256((inputs/"c1996004.pdf").read_bytes()).hexdigest()==spec["nccuAggregate"]["sha256"]
assert sum(r["proposed"]=="true" for r in evidence)==12
assert [r["name"] for r in evidence if r["proposed"]=="pending"]==[]
print("Compared",len(seen),"candidate records across",len(districts),"districts. Twelve differences: twelve source-backed proposals.")
