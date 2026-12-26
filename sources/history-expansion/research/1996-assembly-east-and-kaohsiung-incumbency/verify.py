"""Verify sources and the exact staging differences. Run from repository root."""
import csv
import hashlib
import json
import re
import sys
from html import unescape
from pathlib import Path

here = Path(__file__).resolve().parent
src = Path(sys.argv[1])
meta = json.loads((here / "evidence.json").read_text())
for file, ev in meta["pinnedFiles"].items():
    assert hashlib.sha256((src / file).read_bytes()).hexdigest() == ev["sha256"], file
base = json.loads(Path("sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json").read_text())
names = {"臺東縣", "花蓮縣", "高雄市"}
districts = {d["district"]: d for d in base["districts"] if d["county"] in names}
candidates = {
    (d["code"], c["number"]): c for d in districts.values() for c in d["candidates"]
}
html = unescape((src / "nccu.html").read_text())
seen, diff = set(), {}
for tr in html.split("<tr>"):
    t = [re.sub(r'<a href="[^"]*">|</a>', "", x).strip()
         for x in re.findall(r"<td[^>]*>(.*?)</td>", tr)]
    if not t:
        continue
    district = districts.get(t[0]) or districts.get(t[0] + "選區")
    if not district:
        continue
    _, name, n, sex, _, party, votes, _, elected, incumbent = t
    key = district["code"], int(n)
    c = candidates[key]
    assert key not in seen
    seen.add(key)
    assert (name, int(votes), elected == "Y") == (c["name"], c["votes"], c["elected"])
    if c["incumbent"] != (incumbent == "Y"):
        diff[key] = c["name"], c["incumbent"], incumbent == "Y", c["elected"]
assert len(seen) == len(candidates) == 41
assert len(diff) == 13
with (here / "rows.csv").open(newline="") as f:
    proposals = list(csv.DictReader(f))
assert len(proposals) == 3
for r in proposals:
    key = r["district_code"], int(r["ballot"])
    assert diff[key] == (r["name"], False, True, r["elected"] == "true")
    assert r["current"] == "false" and r["nccu"] == r["proposed"] == "true"
    assert r["bulletin"] + ".pdf" in meta["pinnedFiles"] and r["page"] == "1"
with (here / "east-roster.csv").open(newline="") as f:
    roster = list(csv.DictReader(f))
assert len(roster) == 12
for r in roster:
    c = candidates[r["district_code"], int(r["number"])]
    assert (c["name"], c["gender"], c["party"]) == (
        r["name"], r["gender"], r["printed_party"] or "無")
assert sum(not r["printed_party"] for r in roster) == 2
print("Compared 41 candidate rows; 12 original registration rows, 3 supported proposals.")
