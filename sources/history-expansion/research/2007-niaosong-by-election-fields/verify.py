import csv
import hashlib
import json
from pathlib import Path
import subprocess
import sys

e = json.loads(Path(__file__).with_name("evidence.json").read_text())
base, archive, roster = map(Path, sys.argv[1:4])
for key, p in [("cec2002Archive", archive), ("official2007Roster", roster)]:
    assert hashlib.sha256(p.read_bytes()).hexdigest() == e["sources"][key]["sha256"]
with archive.open(encoding="utf-8", newline="") as f:
    rows = list(csv.reader(f))
r = rows[e["sources"]["cec2002Archive"]["row"] - 1]
assert r[:5] == ["03","012","01","007","0000"]
assert r[5:9] == ["2","陳金川","99","1"]
assert rows[632][6:9] == ["張美瑤","1","2"]
pdf = subprocess.check_output(["pdftotext", "-layout", str(roster), "-"], text=True)
assert "0961650315" in pdf and "1.張美瑤、2.王慧玲、3.陳金川" in pdf
obj = json.loads(base.read_text())
def walk(value):
    if isinstance(value, dict):
        yield value
        for item in value.values():
            yield from walk(item)
    elif isinstance(value, list):
        for item in value:
            yield from walk(item)
matches = [d for d in walk(obj) if d.get("id") == e["contestId"] and "partial_candidate_returns" in d]
assert len(matches) == 1
cs = matches[0]["partial_candidate_returns"]["rows"]
assert [(c["number"], c["name"]) for c in cs] == [(1,"張美瑤"),(2,"王慧玲"),(3,"陳金川")]
assert cs[2]["gender"] is None and cs[1]["party"] is None
assert cs[0]["votes"] == 5219 and cs[1]["votes"] is None and cs[2]["votes"] is None
assert e["candidateFieldSuggestions"][0]["proposedValue"] == "男"
assert e["notForImport"][0]["formalRegistrationParty"] is None
print("Passed: raw archive, both hashes, match, empty field, and no unsupported ballot/recommendation claims.")
