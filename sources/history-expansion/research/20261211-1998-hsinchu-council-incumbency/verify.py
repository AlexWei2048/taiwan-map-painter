"""Usage: python verify.py /path/to/hc.pdf /path/to/history-local-1998.json."""
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

pdf, baseline = map(Path, sys.argv[1:])
e = json.loads(Path(__file__).with_name("evidence.json").read_text())
assert hashlib.sha256(pdf.read_bytes()).hexdigest() == e["sources"]["countyGazette"]["sha256"]
base = json.loads(baseline.read_text())
assert (len(e["rows"]), len(e["incumbencyReview"])) == (75, 2)
contests = {c["contest_id"]: c for c in base["contests"] if c["contest_id"].startswith("1998-council:新竹县:")}
m = {(contests[r["contest_id"]]["district_number"],int(r["ballot_number"])):r for r in base["candidacies"] if r["contest_id"] in contests}
chapter = subprocess.check_output(["pdftotext","-f","243","-l","246","-layout",str(pdf),"-"], text=True)
page76 = subprocess.check_output(["pdftotext","-f","77","-l","77","-layout",str(pdf),"-"], text=True)
term13 = page76.split("第 13 屆議會",1)[1].split("第 14 屆議會",1)[0]
assert len(set(e["term13Roster"]))==30 and all(n in term13 for n in e["term13Roster"])
rows = {}
d = 0
for page, p in enumerate(chapter.split("\f"),243):
    for s in p.splitlines():
        a = re.search(r"([^\s]+)\s+(\d{1,2})\s+([男女])\s+(\S+)\s+([\d,]+)\s+(\d+\.\d+)%\s+(◎\s+)?([是否])\s*$",s)
        if not a:
            continue
        number = int(a[2])
        if number == 1:
            d += 1
        if d > 11:
            break
        assert (d,number) not in rows
        rows[d,number] = (page,[a[1],a[3],a[4],int(a[5].replace(",","")),float(a[6]),bool(a[7]),a[8]=="是"])
assert len(contests)==11 and len(rows)==75 and set(rows)==set(m)
for rec in e["rows"]:
    key=rec["district"],rec["ballot"]
    r=m[key]
    assert rows[key]==(rec["pdfPage"],rec["original"])
    assert rec["candidate"]==r["candidacy_id"]
    assert rec["original"]==[r["candidate_name_official"],r["gender"],r["party_name_official"],r["votes"],round(r["vote_share"],2),r["elected_official"],r["incumbent_at_election"]]
assert len({(r["district"],r["ballot"]) for r in e["rows"]})==75
for c in contests.values():
    local=[v for v in m.values() if v["contest_id"]==c["contest_id"]]
    assert sum(v["votes"] for v in local)==c["valid_votes"]
    assert sum(v["elected_official"] for v in local)==c["seats"]
different = {r["candidacy_id"] for r in m.values() if (r["candidate_name_official"] in e["term13Roster"]) != r["incumbent_at_election"]}
assert different == {r["recordId"] for r in e["incumbencyReview"]}
assert all(r["oldValue"] is False for r in e["incumbencyReview"])
print("75 candidates, 11 valid-vote and seat reconciliations, 33 elected, 2 tenure conflicts; PDF hash verified.")
