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
    assert (r["name"], r["gender"], r["printed_party"] or "無") == (c["name"], c["gender"], c["party"])
    assert nccu[k] == (c["name"], c["gender"], c["votes"], c["elected"]), (k, nccu[k], c)
assert seen == {(d["code"], c["number"]) for d in by_code.values() if d["countyCode"] == "03|001" for c in d["candidates"] if not c["elected"]}
districts = {d for d, _ in seen}
assert len(districts) == meta["districtCount"]
for code in districts:
    d = by_code[code]
    assert d["registered_voters"] >= d["ballots_cast"] == d["valid_votes"] + d["invalid_votes"], code
    assert sum(c["votes"] for c in d["candidates"]) == d["valid_votes"], code
    assert sum(c["elected"] for c in d["candidates"]) == d["seats"], code

previous = json.loads(Path("sources/history-expansion/national-assembly-taipei-1996-original-review.json").read_text())
keys = set()
for r in previous["regionalWinners"]:
    code = f'03|001|{r["district"]:02d}'
    c, = [c for c in by_code[code]["candidates"] if c["name"] == r["name"]]
    k = code, c["number"]
    assert k not in keys and k not in seen and c["elected"]
    assert (r["name"],r["gender"],r["votes"],True) == nccu[k]
    keys.add(k)
assert len(keys) == 33
assert len(seen | keys) == sum(len(by_code[code]["candidates"]) for code in districts) == 59
print("26 new registration rows; 33 previous official winners disjoint; 7 districts / 59 candidate identities covered.")
print("20 printed party names; six original blanks. District arithmetic and independent vote/marker checks passed.")
