from pathlib import Path
from hashlib import sha256
import json, subprocess, sys
repo, ref, archive = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
data = json.loads(Path(__file__).with_name("evidence.json").read_text())
assert ref == data["baselineMain"]
def read(path):
    return json.loads(subprocess.check_output(["git","-C",str(repo),"show",f"{ref}:{path}"]))
queue = read("reports/backfill-task-library.json")
tasks = [q for q in queue["records"] if q["taskId"] == data["taskId"]]
assert len(tasks) == 1 and tasks[0]["auditStatus"] == "missing" and tasks[0]["field"] == "gender"
source = read("sources/history-expansion/research/1990-lienchiang-township-returns/evidence.json")
assert source["contest"]["date"] == data["contest"]["date"]
entries = {(d["district"],r["name"]):r for d in source["districts"] for r in d["candidates"]}
keys = {(r["district"],r["name"]) for r in data["rows"]}
assert keys == set(entries) and len(keys) == len(data["rows"]) == 5
for r in data["rows"]:
    existing = entries[r["district"],r["name"]]
    assert existing["gender"] == r["previousGender"] is None
    assert (existing["votes"],existing["elected"]) == (r["knownVotes"],r["knownElected"])
    assert r["proposedGender"] == "男" and r["locator"] and r["sourceUrl"].startswith("https://")
assert sum(r["knownVotes"] for r in data["rows"]) == 2471
assert sum(r["knownElected"] for r in data["rows"]) == 4
assert sha256(archive.read_bytes()).hexdigest() == data["examinedArchives"][0]["sha256"]
print("5 target null fields, 5 matched candidates, 2,471 unchanged votes, 4 unchanged winners, newspaper SHA-256 verified")
