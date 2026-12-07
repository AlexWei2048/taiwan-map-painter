"""Recheck pinned input files and staged research joins from the repository root."""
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
for file, row in meta["pinnedFiles"].items():
    assert hashlib.sha256((src / file).read_bytes()).hexdigest() == row["sha256"], file
table = json.loads(Path("sources/history-expansion/national-assembly-1996-regional-raw-reconciled.json").read_text())
by_code = {d["code"]: d for d in table["districts"]}
by_district_name = {d["district"]: d for d in table["districts"]}
html = unescape((src / "nccu.html").read_text())
nccu = {}
for tr in html.split("<tr>"):
    items = [re.sub(r'<a href="[^"]*">|</a>', "", x).strip()
             for x in re.findall(r"<td[^>]*>(.*?)</td>", tr)]
    if len(items) != 10:
        continue
    d = by_district_name.get(items[0]) or by_district_name.get(items[0] + "選區")
    if d:
        _, name, number, gender, _, party, votes, _, elected, incumbent = items
        nccu[d["code"], int(number)] = name, {"M":"男", "F":"女"}.get(gender,gender), int(votes), elected == "Y"
with (here / "roster.csv").open(newline="") as file:
    roster = list(csv.DictReader(file))
assert len(roster) == meta["candidateCount"]
assert sum(not x["printed_party"] for x in roster) == meta["partyBlank"]
assert sum(x["printed_party"] in ("無", "無黨無派") for x in roster) == meta["partyExplicitNone"]
assert sum(x["printed_party"] not in ("", "無", "無黨無派") for x in roster) == meta["partyPrintedNamed"]
seen = set()
for r in roster:
    k = r["district_code"], int(r["ballot"])
    assert k not in seen
    seen.add(k)
    c, = (x for x in by_code[k[0]]["candidates"] if x["number"] == k[1])
    assert (r["name"], r["gender"], {"無黨無派":"無"}.get(r["printed_party"], r["printed_party"])) == (c["name"], c["gender"], c["party"])
    assert nccu[k] == (c["name"], c["gender"], c["votes"], c["elected"]), (k, nccu[k], c)
assert len(seen) == sum(len(by_code[k]["candidates"]) for k in {d for d, _ in seen})
districts = {d for d, _ in seen}
assert len(districts) == meta["districtCount"]
for code in districts:
    d = by_code[code]
    assert d["registered_voters"] >= d["ballots_cast"] == d["valid_votes"] + d["invalid_votes"], code
    assert sum(c["votes"] for c in d["candidates"]) == d["valid_votes"], code
    assert sum(c["elected"] for c in d["candidates"]) == d["seats"], code
dispute = meta["genderConflict"]
key = dispute["contestCode"], dispute["ballot"]
registered, = [r for r in roster if (r["district_code"], int(r["ballot"])) == key]
assert registered["gender"] == dispute["registrationBulletin"] == dispute["proposal"]
assert nccu[key] == ("張慶文", "女", 4768, False)
county = json.loads(Path("sources/history-expansion/national-assembly-yilan-1991-1996-official.json").read_text())["audit1996"]
official, = [c for d in county["districts"] if d["number"] == 1 for c in d["candidates"] if c["number"] == 1]
assert (official["name"], official["party"], official["gender"], official["votes"], official["elected"]) == ("張慶文", "新黨", "男", 4768, False)
assert county["sha256"] == meta["pinnedFiles"]["yi-official.pdf"]["sha256"]
print("18 registration rows, 4 districts; all NCCU vote/elected pairs and district arithmetic checked.")
print("Yilan 1/1 registration 女 vs previous result roster 男 confirmed; proposal only.")
