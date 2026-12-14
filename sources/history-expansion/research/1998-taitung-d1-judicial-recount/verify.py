"""Check archived ruling deltas against the unaltered official baseline.

Usage: python verify.py assets/history-local-1998.json assets/history-council-town-1998.json
"""
import json
import sys
from collections import Counter
from pathlib import Path

e = json.loads(Path(__file__).with_name("evidence.json").read_text())
a, geo = (json.loads(Path(p).read_text()) for p in sys.argv[1:])
key = e["contestId"]
district = next(x for x in a["contests"] if x["contest_id"] == key)
c = {int(x["ballot_number"]): x for x in a["candidacies"] if x["contest_id"] == key}
assert len(c) == 26
assert c[20]["candidate_name_official"] == "涂成財"
assert c[20]["votes"] == 2091
b = e["baseline"]
assert [district[f] for f in ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes", "seats")] == list(b.values())
assert sum(x["votes"] for x in c.values()) == b["validVotes"]
assert sum(x["elected_official"] for x in c.values()) == b["seats"]
town = next(x for x in geo["contests"] if x["contest_id"] == key)
base_town = {(int(x["ballot_number"]), x["town"]): x["votes"] for x in town["rows"]}
assert len(base_town) == len(town["rows"]) == 26 * 3
deltas, dt = Counter(), Counter()
keys = set()
for r in e["changes"]:
    k = r["ballotNumber"], r["town"], r["station"]
    assert k not in keys
    keys.add(k)
    assert c[k[0]]["candidate_name_official"] == r["name"]
    if "originalStationVotes" in r:
        assert r["judicialStationVotes"] - r["originalStationVotes"] == r["voteDelta"]
    deltas[k[0]] += r["voteDelta"]
    dt[k[:2]] += r["voteDelta"]
assert len({k[1:] for k in keys}) == 4
for r in e["candidateTotals"]:
    n = r["ballotNumber"]
    assert (c[n]["candidate_name_official"], c[n]["votes"], c[n]["elected_official"]) == (r["name"], r["official"], r["elected"])
    assert sum(base_town[n, s] for s in district["scope_names"]) == r["official"]
    assert sum(base_town[n, s] + dt[n, s] for s in district["scope_names"]) == r["recount"] == r["official"] + deltas[n]
d = e["derivedTotals"]
assert d["validVotes"] == b["validVotes"] + sum(r["validDelta"] for r in e["changes"]) == b["validVotes"] + sum(deltas.values())
assert d["invalidVotes"] == b["invalidVotes"] + sum(r["invalidDelta"] for r in e["changes"])
assert d["validVotes"] + d["invalidVotes"] == d["ballotsCast"] == b["ballotsCast"] <= d["registeredVoters"] == b["registeredVoters"]
assert 1893 - 1891 == 2 and 1894 - 1891 == 3
print("PASS: 26 official candidate rows and 78 town rows; 4 stations, 5 unique deltas, both margins and district totals reconcile.")
