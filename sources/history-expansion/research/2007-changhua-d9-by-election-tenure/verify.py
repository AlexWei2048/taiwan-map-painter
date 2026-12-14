import hashlib,html,json,re,subprocess,sys
from pathlib import Path
e=json.loads(Path(__file__).with_name("evidence.json").read_text())
repo,rev,work=sys.argv[1:]
def git_json(p): return json.loads(subprocess.check_output(["git","-C",repo,"show",rev+":"+p]))
def walk(x):
    if isinstance(x,dict):
        yield x
        for v in x.values(): yield from walk(v)
    elif isinstance(x,list):
        for v in x: yield from walk(v)
def plain(b,enc):
    return re.sub(r"\s+","",html.unescape(re.sub(r"<[^>]+>","",b.decode(enc,errors="replace"))))
checked={}
for k,s in e["sources"].items():
    b=(Path(work)/s["file"]).read_bytes()
    assert hashlib.sha256(b).hexdigest()==s["sha256"]
    checked[k]=b
n=[x["candidate"] for x in e["changes"] if x["field"]=="incumbent"]
r=plain(checked["registration"],"cp950")
t=plain(checked["tenure"],"utf-8")
a=plain(checked["election"],"cp950")
assert "、".join(n)+"等5人完成登記" in r
assert "陳榮妹女士得票283票當選" in a
assert "張新男議員" in t and "九十五年十二月十三日" in t
assert "陳榮妹議員" in t and "九十六年四月二十六日" in t
assert checked["regularBulletin"].startswith(b"%PDF")
local=git_json("assets/history-local-2005.json")
rr=e["district"]["regularContestId"]
assert [d["seats"] for d in local["contests"] if d["contest_id"]==rr]==[1]
cs=[c for c in local["candidacies"] if c["contest_id"]==rr]
assert [c["candidate_name_official"] for c in cs if c["elected_official"]]==["張新男"]
assert [(c["candidate_name_official"],c["gender"]) for c in cs if c["candidate_name_official"].startswith("卡照")]==[("卡照．撒都","男")]
d,=[x for x in walk(git_json("assets/history-by-elections.json")) if x.get("id")==e["contestId"] and "partial_candidate_returns" in x]
cs={r["name"]:r for r in d["partial_candidate_returns"]["rows"]}
assert sorted(cs)==sorted(n) and d["turnout"] is None
assert [r["votes"] for r in cs.values() if r["elected"]]==[283]
for r in e["changes"]:
    assert cs[r["candidate"]].get(r["field"]) is None
    assert r["field"] in ["incumbent","gender"]
assert any(x["taskId"]==e["taskId"] for x in git_json("reports/by-election-backfill-queue.json")["records"])
print("PASS: five source hashes, five official candidate names, seat vacancy, same-district gender record, six empty fields; no vote changes.")
