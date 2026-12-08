import json
import sys
from collections import defaultdict
from pathlib import Path

e = json.loads(Path(__file__).with_name("evidence.json").read_text())
base93, base94 = [json.loads(Path(f).read_text()) for f in sys.argv[1:3]]
sums = defaultdict(lambda: [0] * 5)
assert [r["number"] for r in e["polls"]] == list(range(1, 8))
for row in e["polls"]:
    registered, cast, valid, invalid, unused, turnout = row["printed"]
    assert valid + invalid == cast and cast + unused == registered
    assert abs(cast / registered * 100 - turnout) <= .011
    for i, n in enumerate(row["printed"][:5]):
        sums[row["town"]][i] += n
for town, r in sums.items():
    printed = e["townTotalsAsPrinted"][town]
    assert printed[:5] == ([1977] + r[1:] if town == "南竿乡" else r)
    assert abs(r[1] / r[0] * 100 - printed[5]) <= .011
    profile, = [p for p in base93["townProfiles"] if p["office"] == "mayor" and p["county"] == "连江县" and p["town"] == town]
    assert [profile[k] for k in e["columnOrder"][:4]] == r[:4]
assert [sum(v) for v in zip(*sums.values())] == e["countyTotalAsPrinted"][:5]
county, = [r for r in base93["contests"] if r["contest_id"] == e["election"]["contestId"]]
assert [county[k] for k in e["columnOrder"][:4]] == e["countyTotalAsPrinted"][:4]
districts = [d for d in base94["districts"] if d["county"] == "連江縣"]
assert [(d["number"],d["scope_names"][0],d["seats"],d["reserved_seats"]) for d in districts] == [
    (1,"南竿鄉",5,1),(2,"北竿鄉",2,0),(3,"莒光鄉",1,0),(4,"東引鄉",1,0)]
assert all(d["ballots_cast"] is None and d["invalid_votes"] is None for d in districts)
print("7 stations, 4 towns, county totals and 4 council districts checked; preserve Southern Nangan subtotal misprint and existing 1994 missing counts.")
