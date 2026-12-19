"""Read-only replay of five already published original-document scopes."""
import hashlib
import json
from pathlib import Path

def read(name):
    return json.loads(Path(name).read_bytes())

def git_blob(path):
    content = Path(path).read_bytes()
    return hashlib.sha1(f"blob {len(content)}\0".encode() + content).hexdigest()

def relation_key(row):
    return (
        row.get("oldVillage", row.get("fromVillage")),
        int(row.get("oldNeighborhood", row.get("fromNeighbor"))),
        row.get("newVillage", row.get("toVillage")),
        int(row.get("newNeighborhood", row.get("toNeighbor"))),
    )

proof = read("reports/pr-backlog/20261219-pr847-pr850-pr853-pr842-pr836-scope.json")
events = read("assets/village-geography.json")["administrativeEvents"]
assert {r["number"] for r in proof["scopes"]} == {847, 850, 853, 842, 836}
assert proof["newBallotValues"] == proof["newGeography"] == 0
total = 0
for scope in proof["scopes"]:
    matches = [e[scope["formalField"]] for e in events if scope["formalField"] in e]
    assert len(matches) == 1
    event = matches[0]
    assert event["originalLocator"] == scope["locator"]
    assert all(event[k] is False for k in ("exactGeometry", "legalPrecinctMapping", "transferVotes"))
    assert all(git_blob(d["path"]) == d["blob"] for d in scope["boundDependencies"])
    original = read(scope["locator"])
    records = original if isinstance(original, list) else original["relations"]
    keys = {relation_key(r) for r in records}
    assert len(records) == len(keys) == event["observedRelationCount"] == scope["scopeRows"]
    assert keys == {tuple(r) for r in scope["relationKeys"]}
    assert all(r.get("canTransferHistoricalVotes") is not True for r in records)
    total += len(keys)
assert total == proof["totalPublishedRelations"] == 236
print("five published scopes, 236 existing relations, zero data changes")
