import json
from pathlib import Path

root = Path.cwd()
data = json.loads(Path(__file__).with_name("evidence.json").read_text())
target = data["target"]
sources = {x["id"]: x for x in data["evidence"]}
a, b, c = [sources[k] for k in ("interim", "consultative_minutes", "first")]
assert (a["listed_name"], a["birth_year_ce"]) == (b["listed_name"], b["birth_year_ce"])
assert a["listed_name"] != c["listed_name"] and a["birth_year_ce"] != c["birth_year_ce"]
assert all(s["birth_year_roc"] + 1911 == s["birth_year_ce"] for s in (a,b,c))
assert c["listed_name"] == target["original_name"]
assets = json.loads((root/"assets/history-local-1994-council.json").read_text())
district, = [x for x in assets["districts"] if x["county"] == "連江縣" and x["number"] == 1]
row, = [x for x in district["candidates"] if x[0] == target["ballot"]]
assert row[1:3] == [target["original_name"], target["votes"]]
assert sum(x[2] for x in district["candidates"]) == district["valid_votes"] == 1595
assert sum(x[5] is True for x in district["candidates"]) == district["seats"] == 5
assert str(target["ballot"]) not in district["incumbent_sources"], "already filled; check latest main"
task, = [t for t in json.loads((root/"reports/backfill-task-library.json").read_text())["records"] if t["taskId"] == target["taskId"]]
assert task["recordId"] == target["recordId"] and task["field"] == target["field"] and task["auditStatus"] == "missing"
assert target["current"] is None and target["recommended"] is False
print("Identity, task still open, candidate key, 1,595 votes and 5 seats verified")
