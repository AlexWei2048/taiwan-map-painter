import json, sys
from pathlib import Path

e = json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
a = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
q = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))

def walk(x):
    if isinstance(x, dict):
        yield x
        for v in x.values():
            yield from walk(v)
    elif isinstance(x, list):
        for v in x:
            yield from walk(v)

def renai(x):
    return x.get("office") == "township" and x.get("district") in ("仁愛鄉","仁爱乡") and x.get("county") in ("南投县","南投縣")
assert any(renai(x) and x.get("date") == "2016-08-06" for x in walk(a))
assert not any(renai(x) and (str(x.get("date")).startswith("2007") or x.get("year")==2007 or x.get("term")==15) for x in walk(a)) 
assert not any(renai(x) and (str(x.get("date")).startswith("2007") or x.get("year")==2007) for x in walk(q))
assert e["date"] is None and e["turnout"] is None
assert e["officeStartDate"].startswith(e["confirmedElectionMonth"])
c, = e["candidateEvidence"]
assert c["name"] == "張子孝" and c["newValue"] is True
assert c["number"] is None and c["party"] is None and c["votes"] is None
ids = {s["id"] for s in e["sources"]}
assert set(c["sources"]) <= ids
print("Verified: no 2007 Renai record in baseline assets/queue; 2016 control found; no inferred date, votes or statutory party.")
