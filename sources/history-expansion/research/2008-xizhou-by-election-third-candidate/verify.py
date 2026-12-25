import hashlib, html, json, re, subprocess, sys
from pathlib import Path
e=json.loads(Path(__file__).with_name("evidence.json").read_text())
repo, rev, work=sys.argv[1:]
src=e["sources"]
def git_json(path):
    return json.loads(subprocess.check_output(["git","-C",repo,"show",rev+":"+path]))
def walk(v):
    if isinstance(v,dict):
        yield v
        for item in v.values(): yield from walk(item)
    elif isinstance(v,list):
        for item in v: yield from walk(item)
def plain(s):
    return re.sub(r"\s+","",html.unescape(re.sub(r"<[^>]+>","",s)))
for v in src.values():
    assert hashlib.sha256((Path(work)/v["file"]).read_bytes()).hexdigest()==v["sha256"]
reg=plain((Path(work)/"252.html").read_bytes().decode("cp950",errors="replace"))
res=plain((Path(work)/"254.html").read_bytes().decode("cp950",errors="replace"))
assert "補選林連堂等3人" in reg or "補選候選人林連堂等3人" in reg
assert "炉山先生得票5,331票當選" in res
ret=(Path(work)/"ct.html").read_text()
pre=(Path(work)/"local.html").read_text()
assert "2008年就曾參與彰化縣溪州鄉長補選的江淑芬" in ret
assert "江淑芬二人也有意參選，但均未獲得證實" in pre
pdf=subprocess.check_output(["pdftotext","-f","1","-l","1","-layout",str(Path(work)/"official2022.pdf"),"-"],text=True)
assert re.search(r"江淑芬.{0,1200}女",pdf,re.S) and "溪州鄉第十九屆鄉長選舉" in pdf
d,=[x for x in walk(git_json("assets/history-by-elections.json")) if x.get("id")==e["id"] and "partial_candidate_returns" in x]
p=d["partial_candidate_returns"]
assert p["expectedCandidates"]==3 and not p["rosterComplete"]
assert set(c["name"] for c in p["rows"])=={"呂炉山","林連堂"}
assert [c["votes"] for c in p["rows"] if c["elected"]]==[5331]
assert e["stagedCandidates"][0]["votes"] is None and e["stagedCandidates"][0]["elected"] is None
assert any(r["taskId"]==e["taskId"] for r in git_json("reports/by-election-backfill-queue.json")["records"])
print("PASS: five fingerprints, registration count, known winner unchanged, media limits, official cross-term gender, no invented votes.")
