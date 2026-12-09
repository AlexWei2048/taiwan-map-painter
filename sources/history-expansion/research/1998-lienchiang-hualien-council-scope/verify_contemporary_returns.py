#!/usr/bin/env python3
"""Verify the Matsu Daily transcriptions against a pinned main snapshot and source hash."""
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import sys

def read(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))
e = read(Path(__file__).with_name("contemporary-returns.json"))
a = read(sys.argv[1])
assert sha256(Path(sys.argv[2]).read_bytes()).hexdigest() == e["source"]["sha256"]
contests = {c["contest_id"]:c for c in a["contests"]}
rows = defaultdict(list)
for arow in a["candidacies"]:
    rows[arow["contest_id"]].append(arow)
out = defaultdict(lambda:[0,0,0,0])
party = defaultdict(Counter)
candidate_count = 0
assert len({r["contestId"] for r in e["records"]}) == 8
for r in e["records"]:
    key = r["contestId"]
    off = r["office"]
    stats = r["statistics"]
    c = contests[key]
    assert c["election_date"] == e["date"]
    assert [c[k] for k in e["statisticsColumns"]] == stats, key
    assert stats[0] >= stats[1] == stats[2] + stats[3]
    expected = {int(n): [name, p, votes, winner] for n, name, p, votes, winner in r["candidates"]}
    base = {int(x["ballot_number"]):x for x in rows[key]}
    assert len(base) == len(rows[key]) == len(expected) == len(r["candidates"])
    assert set(base) == set(expected)
    assert sum(v[2] for v in expected.values()) == stats[2]
    assert sum(v[3] for v in expected.values()) == c["seats"]
    for n, (name, p, votes, winner) in expected.items():
        x = base[n]
        assert (name, votes, winner) == (x["candidate_name_official"], x["votes"], x["elected_official"]), (key, n)
        if p is not None:
            assert p == x["party_name_official"], (key, n)
        party[off][p] += votes
        candidate_count += 1
    out[off] = [x+y for x,y in zip(out[off], stats)]
assert candidate_count == 24
assert dict(out) == e["countyTotalsAsPrinted"]
for off, entries in e["partyTotalsAsPrinted"].items():
    assert {k:v for k,v in party[off].items() if k is not None} == entries
assert party["council"][None] == 29
assert sha256(Path(sys.argv[3]).read_bytes()).hexdigest() == e["preElectionSource"]["sha256"]
by_id = {x["candidacy_id"]:x for x in a["candidacies"]}
assert len({r["candidateId"] for r in e["incumbentCandidates"]}) == 7
for r in e["incumbentCandidates"]:
    x = by_id[r["candidateId"]]
    assert (x["candidate_name_official"], x["incumbent_at_election"]) == (r["name"], False)
    assert r["proposed"] is True
q = e["quotaEvidence"]
assert contests[q["contestId"]]["reserved_seats"] is q["current"] is None
assert contests[q["contestId"]]["seats"] == q["seats"] == 5
assert q["reportedStatutoryQuota"] == 1
print("PASS: seven new incumbent suggestions and one pre-election quota figure target existing main fields.")
print("PASS: eight contests, 24 candidate results, 23 printed nomination labels and 32 district statistics; both county grand totals reconcile.")
