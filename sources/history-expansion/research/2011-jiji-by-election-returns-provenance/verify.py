import hashlib,json,subprocess,sys
from pathlib import Path
e=json.loads(Path(__file__).with_name("evidence.json").read_text())
repo,rev,files=sys.argv[1:]
files=Path(files)
def check(filename, key):
    b=(files/filename).read_bytes()
    assert hashlib.sha256(b).hexdigest()==e["sourceRecords"][key]["sha256"]
    return b.decode("utf-8",errors="replace")
cna=check("cna.html","electionNight")
page=check("18896.html","cecListing")
assert "集集鎮第16屆鎮長補選結果" in page
assert "集集鎮公所統計" in cna and "政黨未推荐" in cna and "僅差43票" in cna
def git_json(path):
    return json.loads(subprocess.check_output(["git","-C",repo,"show",rev+":"+path]))
def walk(x):
    if isinstance(x,dict):
        yield x
        for y in x.values(): yield from walk(y)
    elif isinstance(x,list):
        for y in x: yield from walk(y)
d,=[x for x in walk(git_json("assets/history-by-elections.json")) if x.get("id")==e["contestId"] and "candidates" in x]
c=e["candidateProvenance"]
for a,r in zip(c,d["candidates"],strict=True):
    assert (a["number"],a["name"],a["reportedVotes"])==(r["number"],r["name"],r["votes"])
    assert f'{a["name"]}{a["reportedVotes"]}票' in cna
    assert r["party"]=="無黨籍" and a["voteChange"] is None
assert sum(r["reportedVotes"] for r in c)==5512
assert c[0]["reportedVotes"]-c[2]["reportedVotes"]==43
assert d["turnout"] is None and d["candidates"][2]["gender"] is None
assert set(e["taskIds"])<={r["taskId"] for r in git_json("reports/by-election-backfill-queue.json")["records"]}
print("PASS: two document fingerprints; three reported counts and 43-vote margin; no changed counts or inferred turnout.")
