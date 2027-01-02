import json
from pathlib import Path
b=Path("assets")
x=json.loads((Path(__file__).with_name("evidence.json")).read_text())
r=json.loads((b/"history-local-1998.json").read_text())["rows"]
q={c["id"]:c for c in json.loads((b/"history-by-elections.json").read_text())["contests"]}
assert len(x["records"])==len({e["contestId"] for e in x["records"]})==3
for e in x["records"]:
 a=[c for c in q[e["contestId"]]["partial_candidate_returns"]["rows"] if c["name"]==e["name"]]
 assert len(a)==1 and e["formal_by_election_result_proposed"] is None
 p=[c for c in r if c["type"]=="council" and c["county"]=="屏东县" and c["name"]==e["simplified"]]
 assert (len(p)==0 if e["regular_1998_result"].startswith("not_listed") else len(p)==1 and p[0]["elected"] is False)
print("3 by-election identities joined; no official result inferred")
