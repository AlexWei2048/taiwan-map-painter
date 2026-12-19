import json, sys
from pathlib import Path
e = json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
def walk(x):
    if isinstance(x, dict):
        yield x
        for v in x.values():
            yield from walk(v)
    elif isinstance(x, list):
        for v in x:
            yield from walk(v)
assets, queue = [list(walk(json.loads(Path(p).read_text(encoding="utf-8")))) for p in sys.argv[1:3]]
def matching(o):
    return o.get("office") == "township" and o.get("district") in ("成功鎮","成功镇") and o.get("county") in ("台东县","臺東縣","台東縣")
assert not any(matching(o) and (str(o.get("date","")).startswith(("2006","2007")) or o.get("year") in (2006,2007) or o.get("term")==15) for o in assets+queue)
assert any(o.get("id") == "by:mayor:2006-04-01:台东县:all" for o in assets)
assert e["year"] == 1911 + next(s["rawElectionYearROC"] for s in e["sources"] if s["id"]=="annals")
assert e["date"] is None and e["turnout"] is None and e["rosterComplete"] is False
c, = e["candidateEvidence"]
assert all(c[k] is None for k in ("number","party","votes"))
print("2006 Chenggong contest absent; 2006 county mayor distinct; no inferred vote date, roster or returns.")
