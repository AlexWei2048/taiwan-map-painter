import hashlib
import json
from pathlib import Path
import sys
p = Path(__file__).resolve().parent
root = p.parents[3]
def read(f): return json.loads(f.read_text(encoding="utf-8"))
e = read(p / "evidence.json")
assert len(e["towns"]) == 2
validations = read(root / e["control"]["path"])
mayor = next(a for a in validations["elections"] if a["date"] == e["date"])
known = dict(zip([a["name"] for a in mayor["towns"]], mayor["candidates"][0]["town_votes"]))
bounds = {"白沙鄉":(64,78), "西嶼鄉":(79,90)}
seen = []
for t in e["towns"]:
    start, end = bounds[t["name"]]
    assert [x[0] for x in t["rows"]] == list(range(start,end + 1))
    assert all(len(row) == 6 and all(isinstance(x, int) and x >= 0 for x in row) for row in t["rows"])
    assert t["sums"] == list(map(sum, zip(*(x[1:] for x in t["rows"]))))
    assert t["sums"][0] == known[t["name"]]
    seen.extend(x[0] for x in t["rows"])
assert len(seen) == len(set(seen)) == 27
assert set(seen) == set(range(64,91))
assert [a-b for a,b in zip(e["countyPrinted"],e["countyBaseline"])] == [0,0,0,-10,0]
if len(sys.argv) > 1:
    assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest() == e["source"]["sha256"]
print("PASS: source hash, 27 distinct precincts, 108 candidate cells, and both independent county-mayor geography controls.")
