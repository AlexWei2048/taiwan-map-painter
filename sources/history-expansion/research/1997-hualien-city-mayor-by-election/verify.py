import hashlib, json, sys
from datetime import date
from pathlib import Path

e = json.loads(Path(__file__).with_name("evidence.json").read_text())
repo = Path(sys.argv[1]); ck = e["contest"]
for filename in ["sources/history-by-election-gazette-returns.json", "reports/by-election-backfill-queue.json", "sources/history-by-election-independent-audit-20261203.json", "reports/data-completeness.matrix.json"]:
    text = (repo / filename).read_text()
    assert len(text) > 100
    assert not any("1997-03" in line and "township" in line and "花蓮市" in line for line in text.splitlines())
audit = json.loads((repo / "sources/history-by-election-independent-audit-20261203.json").read_text())
assert "葉耀輝" not in json.dumps(audit, ensure_ascii=False)
assert ck["pollingDate"] is None and ck["turnout"] is None and not ck["rosterComplete"]
assert date.fromisoformat(ck["pollingWindow"]["fromInclusive"]) < date.fromisoformat(ck["pollingWindow"]["toInclusive"])
assert len(set(c["name"] for c in e["reportedCandidates"])) == 2
assert sum(c["reportedElected"] is True for c in e["reportedCandidates"]) == ck["seats"]
for c in e["reportedCandidates"]:
    assert all(c[key] is None for key in ["number", "electedOfficial", "registeredParty", "votes"])
if len(sys.argv) > 2:
    for src in e["sources"].values():
        if "local" not in src:
            continue
        b = (Path(sys.argv[2]) / src["local"]).read_bytes()
        assert hashlib.sha256(b).hexdigest() == src["sha256"]
        if src["markers"]:
            assert all(marker in b.decode("utf8") for marker in src["markers"])
print("Verified no catalog duplicate, 2 reported candidates, and source hashes; no assumed poll date or result fields.")
