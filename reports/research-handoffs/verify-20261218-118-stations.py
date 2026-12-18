"""Validate the #118 station candidate against its pinned archive and formal aggregates.

Run from a checkout of this candidate branch. Optionally pass a separately retrieved
original newspaper PDF as argv[1] to test its archive SHA-256; this does not
claim that the scan has been visually reviewed.
"""
import hashlib
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
read = lambda name: (root / name).read_bytes()
p = json.loads(read("reports/research-handoffs/20261218-118-lienchiang-1998-station-candidate.json"))

def read_pinned(meta, path_key, blob_key):
    b = read(meta[path_key])
    assert hashlib.sha1(f"blob {len(b)}\0".encode() + b).hexdigest() == meta[blob_key]
    return json.loads(b)

archive = read_pinned(p["parentResearch"], "sourceFile", "blob")["lienchiang1998"]
formal = read_pinned(p["crosscheck"]["main"], "path", "blob")["ballots"]["regional"]
names = p["crosscheck"]["main"]["columns"]
assert len(archive["rows"]) == len(p["rows"]) == 8
totals, ids = {}, set()
for raw, row in zip(archive["rows"], p["rows"]):
    ident = row["originalStationNumber"]
    assert ident not in ids and ident == raw["station"]
    ids.add(ident)
    assert row["town"] == raw["town"] and row["villageId"] is None
    assert row["candidate"] == dict(ballotNumber=1, name="曹爾忠", votes=raw["regionalCandidateVotes"][0])
    electorate, cast, valid, invalid = [row["statistics"][k] for k in names]
    assert (electorate, cast, valid, invalid) == (raw["electorate"], raw["ballots"], raw["regionalCandidateVotes"][0], raw["invalidPrinted"])
    assert cast == valid + invalid and 0 <= cast <= electorate and electorate-cast == raw["unused"]
    assert row["ancillaryOriginal"] == dict(unused=raw["unused"], issuedNotCast=raw["issuedNotCast"])
    previous = totals.get(row["town"], [0]*4)
    totals[row["town"]] = [a+b for a,b in zip(previous, [electorate, cast, valid, invalid])]
assert ids == set(range(1, 9))
assert totals == p["crosscheck"]["townTotals"] == formal["town"]["连江县"]
county = [sum(x) for x in zip(*totals.values())]
assert county == p["crosscheck"]["countySum"] == formal["county"]["连江县"]
assert p["formalWrites"] == 0 and not p["closureApproved"]
if len(sys.argv) > 1:
    assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest() == p["source"]["expectedSha256FromArchivedResearch"]
    print("Optional supplied PDF SHA-256: match; visual review not asserted")
print(f"{len(ids)} stations, 20 existing town/county statistics reconciled: {county}")
