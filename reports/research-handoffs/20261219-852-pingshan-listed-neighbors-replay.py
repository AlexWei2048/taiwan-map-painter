"""Read-only check of Pingshan candidate and its fixed research crosswalk."""
import json
from pathlib import Path

def read(path):
    return json.loads(Path(path).read_bytes())

report = read("reports/research-handoffs/20261219-852-pingshan-listed-neighbors-replay.json")
assets = read("assets/village-geography.json")
event = next(e for e in assets["administrativeEvents"] if e["id"] == report["eventId"])
formal = event[report["formalField"]]
assert formal["originalLocator"] == "reports/research-handoffs/20261219-852-pingshan-listed-neighbors-replay.json"
assert all(formal[key] is False for key in ("exactGeometry", "legalPrecinctMapping", "transferVotes"))
assert report["addedBallotValues"] == 0
assert report["original"]["physicalPages"] == formal["originalPageCount"] == 15
assert formal["observedRelationCount"] == 3
archived = read(report["researchLocator"]["path"])
pingshan = [row for row in archived if row["newVillage"] == "屏山里"]
assert pingshan == report["relations"]
pairs = []
for row in pingshan:
    assert row["canTransferHistoricalVotes"] is False
    assert (row["oldVillage"], row["newVillage"]) == ("祥和里", "屏山里")
    for doc in row["documents"]:
        pairs.extend([page, row["oldNeighborhood"], row["newNeighborhood"]] for page in doc["physicalPages"])
assert sorted(pairs) == report["verification"]["independentOcrHeaderPairs"]
assert sorted(page for page, _, _ in pairs) == list(range(1, 16))
print("3 original listed-scope relations, 15 matched pages, no vote allocation")
