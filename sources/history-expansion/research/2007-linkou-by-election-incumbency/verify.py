import hashlib, json, subprocess, sys
from datetime import date
from pathlib import Path

e=json.loads(Path(__file__).with_name("evidence.json").read_text())
def walk(x):
    if isinstance(x,dict):
        yield x
        for v in x.values():
            yield from walk(v)
    elif isinstance(x,list):
        for v in x:
            yield from walk(v)
matches=[p for p in walk(json.loads(Path(sys.argv[1]).read_text())) if p.get("id")==e["contestId"] and "partial_candidate_returns" in p]
assert len(matches)==1
rows=matches[0]["partial_candidate_returns"]["rows"]
assert [(r["number"],r["name"]) for r in rows]==[(s["number"],s["candidate"]) for s in e["newCandidateFields"]]
assert all(r.get("incumbent") is None for r in rows)
assert [r["votes"] for r in rows]==[None,None,8844] and matches[0]["turnout"] is None
for key,file in zip(("leaders","merit","roster","plan","returns"),sys.argv[2:], strict=True):
    p=Path(file)
    assert hashlib.sha256(p.read_bytes()).hexdigest()==e["sources"][key]["sha256"]
    if key in {"leaders","merit"}:
        raw=p.read_text()
        assert all(s in raw for s in ({"leaders":["黃世榮","2006年6月16日~2007年7月31日","2007年8月1日"],"merit":["全鄉十七個村","三十四個票箱","辭職參選"]}[key]))
    else:
        page="1" if key=="roster" else "3"
        s=subprocess.check_output(["pdftotext","-layout","-f",page,"-l",page,str(p),"-"],text=True)
        assert all(k in s for k in {"roster":["陳建財","王忠廉","蔡宗一"],"plan":["34 處投票所","湖南村","林口國中"],"returns":["蔡宗一得 8,844"]}[key])
t=e["officeTimeline"]
d=date.fromisoformat
assert d(t["actualActingHolder"]["from"])<=d(t["pollDate"])<=d(t["actualActingHolder"]["through"])<d(t["winnerStart"])
print("PASS: five source hashes and text, three absent incumbency fields, dated overlap, unchanged incomplete votes.")
