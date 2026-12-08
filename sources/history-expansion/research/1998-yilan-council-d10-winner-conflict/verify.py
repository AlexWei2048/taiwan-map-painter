import hashlib, json, re, subprocess, sys
from pathlib import Path

repo, raw = map(Path, sys.argv[1:3])
record = json.loads(Path(__file__).with_name("evidence.json").read_text())
for s in [record["officialLocalReturn"], *record["newSources"]]:
    assert hashlib.sha256((raw / s["file"]).read_bytes()).hexdigest() == s["sha256"], s["file"]
def git_json(path):
    return json.loads(subprocess.check_output(["git","-C",str(repo),"show",f"HEAD:{path}"]))
asset = git_json("assets/history-local-1998.json")
queue = git_json("reports/backfill-task-library.json")
assert any(t["taskId"] == record["taskId"] and t["auditStatus"] == "conflict" for t in queue["records"])
cid = record["contestId"]
contest, = [c for c in asset["contests"] if c["contest_id"] == cid]
assert contest["election_date"] == record["pollDate"]
main = {int(c["ballot_number"]): c for c in asset["candidacies"] if c["contest_id"] == cid}
assert len(main) == len(record["officialRows"]) == 6
pdf = subprocess.check_output(["pdftotext","-layout","-f","3","-l","3",str(raw / "yl-1998.pdf"),"-"],text=True)
block = pdf.split("第十一選區")[0]
assert sum(r["votes"] for r in record["officialRows"]) == contest["valid_votes"] == 23240
assert sum(r["elected"] for r in record["officialRows"]) == contest["seats"] == 3
for r in record["officialRows"]:
    b,name,votes,elected = (r[k] for k in ("ballot","name","votes","elected"))
    c = main[b]
    assert (c["candidate_name_official"],c["votes"],c["elected_official"]) == (name,votes,elected)
    assert re.search(rf"\b{b}\s+{name}\s+男[^\n]*?{votes:,}\s+{'是' if elected else '否'}\b",block), name
assert [s["reportedCountyCouncilTerms"] for s in record["newSources"]] == [[13,15,16],[13,15,16,17]]
print("3 original-file hashes; 6 official rows; 23,240 valid votes; 3 seats; production matches; 2 bulletin images transcribed separately")
