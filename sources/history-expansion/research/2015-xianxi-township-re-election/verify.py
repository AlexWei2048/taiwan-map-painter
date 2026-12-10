import json
from pathlib import Path
x=json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
t=x["turnout"]; p=x["precincts"]
assert [r["station"] for r in p]==[f"{i:03}" for i in range(1,13)]
assert len({r["village"] for r in p})==8
for r in [t]+p:
    assert sum(r["candidate_votes"])==r["valid_votes"]
    assert r["valid_votes"]+r["invalid_votes"]==r["ballots_cast"]
    assert r["ballots_cast"]+r["issued_not_cast"]==r["issued"]
    assert r["issued"]+r["unused"]==r["registered_voters"]
    assert f'{100*r["ballots_cast"]/r["registered_voters"]:.2f}%'==r["turnout_pct_printed"]
for k in ("valid_votes","invalid_votes","ballots_cast","issued_not_cast","issued","unused","registered_voters"):
    assert sum(r[k] for r in p)==t[k]
assert [sum(r["candidate_votes"][i] for r in p) for i in range(3)]==t["candidate_votes"]==[r["votes"] for r in x["candidates"]]
assert [r["name"] for r in x["candidates"] if r["elected"]]==["黃浚豪"]
assert x["contest"]["exclude_from_by_election_denominator"]
print("OK: 12 precincts, 8 villages, 36 candidate counts and turnout reconciled")
