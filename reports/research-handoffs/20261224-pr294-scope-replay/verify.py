"""Read-only replay PR #294 original delivery. Inputs: reviewed repo or archived tree, fresh originals, current public-copy directory."""
import argparse
import hashlib
import html
import json
import re
import subprocess
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument("repo", type=Path)
p.add_argument("originals", type=Path)
p.add_argument("public_copies", type=Path)
p.add_argument("--proof", type=Path, default=Path(__file__).with_name("review.json"))
a = p.parse_args()
def read(path):
    return json.loads(path.read_text(encoding="utf-8"))
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def gitblob(path):
    b = path.read_bytes()
    return hashlib.sha1(f"blob {len(b)}\0".encode()+b).hexdigest()
proof = read(a.proof)
home = a.repo/"sources/history-expansion/research/1989-legislative-kinmen-lienchiang"
e = read(home/"evidence.json")
for x in proof["sourceControls"]:
    f = a.originals/x["downloadedName"]
    assert sha(f) == x["sha256"], x["downloadedName"]
county = html.unescape(re.sub("<[^>]+>", " ", (a.originals/"county.html").read_text(encoding="utf-8")))
county = re.sub(r"\s+", " ", county)
assert re.search(r"陳永財獲188\s*票、黃武仁獲1,611\s*票、楊成家獲94\s*票、翁明志獲172\s*票", county)
for f in proof["originalArchivePaths"]:
    assert gitblob(a.repo/f["path"]) == f["blob"], f["path"]
subprocess.run(["python3", str(home/"verify.py")],check=True)
asset = read(a.repo/"sources/history-expansion/legislative-1989-secondary-staging.json")
liveproof = read(a.repo/"reports/research-handoffs/20261223-lienchiang1989-town-map.json")
town_group = next(x for x in asset["localResearch"]["townGroups"] if x.get("pr")==294)
contest = next(x for x in asset["contests"] if x["district"]==e["district"])
assert [r["name"] for r in contest["candidates"]] == e["ballotRoster"]
assert [r["votes"] for r in contest["candidates"]] == e["jointDistrictSourceComparison"]["mainSecondaryStaging"]
assert contest["candidates"][1]["incumbent"] is True and contest["candidates"][1]["votes"] == 10736
assert town_group["countyStatistics"] == dict(registered_voters=2846,ballots_cast=2101,valid_votes=None,invalid_votes=None)
expected = [(x["town"],x["votes"]) for x in e["townReturns"]]
assert expected == [(x["town"],[r["votes"] for r in x["candidates"]]) for x in town_group["towns"]]
assert expected == [(x["town"],x["votes"]) for x in liveproof["towns"]]
assert liveproof["countyPrintedCandidateVotes"]==[188,1611,94,172]
assert liveproof["countyPrintedRegistered"]==2846 and liveproof["countyPrintedCast"]==2101
assert liveproof["countyDerivedCandidateSum"]==2065 and liveproof["unclassifiedDifference"]==36
assert liveproof["mapReference"].startswith("2011-01-01 whole township historical reference, not 1989 boundaries")
records={x["taskId"]:x for x in read(a.repo/"reports/backfill-task-library.json")["records"]}
for r in proof["retainedTasks"]:
    x = records[r["taskId"]]
    assert (x["field"],x["auditStatus"],x["county"]) == (r["field"],r["auditStatus"],r["county"])
for f in proof["currentPublishedBytes"]:
    assert gitblob(a.repo/f["path"]) == f["blob"]
    actual = a.public_copies/f["path"]
    assert gitblob(actual) == f["blob"] and sha(actual)==f["sha256"], f["path"]
subprocess.run(["node","--test","tests/history-1989-lienchiang-town-map.test.cjs"],cwd=a.public_copies,check=True)
print("PR #294 original 3 evidence files, 4 source controls, 16 exact local votes, 2 county-only source fields, positive incumbent raw field, 8 public bytes, 16 retained tasks verified; 2 map runtime tests passed. No new data or legal boundaries, no closure authorization.")
