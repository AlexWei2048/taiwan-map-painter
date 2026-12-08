import csv, hashlib, json, subprocess, sys
from pathlib import Path

e = json.loads(Path(__file__).with_name("evidence.json").read_text())
repo, rev, inputs = sys.argv[1:4]
inputs = Path(inputs)
def archive(name, source):
    p = inputs / name
    assert hashlib.sha256(p.read_bytes()).hexdigest() == source["sha256"], name
    return p
def show(name):
    return json.loads(subprocess.check_output(["git", "-C", repo, "show", rev+":"+name]))
def walk(d):
    if isinstance(d, dict):
        yield d
        for v in d.values(): yield from walk(v)
    elif isinstance(d, list):
        for v in d: yield from walk(v)
src=e["sources"]
rows=list(csv.reader(archive("2002.csv",src["cec2002"]).open()))
assert rows[435][:9]==["03","009","01","001","0000","1","陳慶興","1","1"]
assert rows[438][6]=="張和平"
cna=archive("cna.html",src["cna2008"]).read_text()
assert "陳慶興二千九百五十九票" in cna and "張和平一萬零三百九十二票" in cna
npf=archive("npf.html",src["contemporaneousTenure"]).read_text()
assert "張和平於去年十一月" in npf and "辭職" in npf
case=archive("case.html",src["civilJudgment"]).read_text()
assert "0950089262" in case and "張和平，因故自95年9 月11日起停止市長職務" in case
archive("356.pdf",src["countyMinutes"])
base2005=show("assets/history-local-2005.json")
assert len([r for r in base2005["candidacies"] if r.get("candidacy_id")=="2005-township:云林县:regional:斗六市:2" and r["candidate_name_official"]=="陳慶興" and r["gender"]=="男"])==1
base=show("assets/history-by-elections.json")
d,=[x for x in walk(base) if x.get("id")==e["contestId"] and "partial_candidate_returns" in x]
cs={r["name"]:r for r in d["partial_candidate_returns"]["rows"]}
assert set(cs)=={"張和平","高孟定","周秀月","陳慶興"}
assert sum(x["votes"] for x in cs.values())==23729 and d["turnout"] is None
for s in e["suggestions"]:
    assert cs[s["candidate"]].get(s["field"]) is None
q=show("reports/by-election-backfill-queue.json")
assert sum(t["taskId"] in e["taskIds"] for t in q["records"])==1
b=e["unrelatedBlocker"]
r=list(csv.reader(archive("elprof.csv",b["source"]).open()))
r=[v for v in r if v[:3]==["01","004","11"]]
assert len(r)==7
tot,=[v for v in r if v[3]=="000"]
target,=[v for v in r if v[3]=="011"]
assert [int(i) for i in target[6:10]]==[5,2,7,6]
remain=sum(int(v[9]) for v in r if v[3] not in ["000","011"])
assert int(tot[9])==4018 and remain==4012 and int(tot[9])-remain==6<7
print("PASS: source hashes, 2002/2005 identity, 2008 missing fields, prior tickets preserved, 1998 conflict replay.")
