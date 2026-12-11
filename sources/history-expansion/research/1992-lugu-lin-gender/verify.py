import hashlib, json, subprocess, sys
from pathlib import Path
d = json.loads(Path(__file__).with_name("evidence.json").read_text())
catalog = json.loads(Path(sys.argv[1]).read_text())
originals = Path(sys.argv[2])
contest, = [x for x in catalog["contests"] if x["id"] == d["contestId"]]
assert contest["date"] == d["date"] and contest["term"] == d["term"]
fc = d["fieldChange"]
row, = [r for r in contest["partial_candidate_returns"]["rows"] if r["name"] == fc["candidateName"]]
assert fc["field"] == "gender" and row[fc["field"]] is fc["oldValue"] is None
assert row["number"] is fc["candidateNumber"] is None and row["reportedElected"] is True
for doc in d["raw"]:
    assert hashlib.sha256((originals / doc["file"]).read_bytes()).hexdigest() == doc["sha256"]
doc = d["raw"][1]
page = str(doc["page"])
text = subprocess.check_output(["pdftotext", "-layout", "-f", page, "-l", page, str(originals / doc["file"]), "-"], text=True)
assert any(line.split()[:3] == ["南投縣", "林民政", "M"] for line in text.splitlines())
print("PASS: existing null gender, same contest/term, both PDF hashes and 2004 M row; 2005 gazette separately visually verified")
