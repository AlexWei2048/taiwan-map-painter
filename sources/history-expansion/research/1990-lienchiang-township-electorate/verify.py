"""Validate the source fingerprint, editorial transcription, and three baseline gaps."""
import hashlib, json, sys
from pathlib import Path
e = json.loads(Path(__file__).with_name("evidence.json").read_text())
b = json.loads(Path(sys.argv[1]).read_text())
assert hashlib.sha256(Path(sys.argv[2]).read_bytes()).hexdigest() == e["source"]["sha256"]
assert b["contest"]["date"] == e["pollingDate"] and b["contest"]["office"] == e["office"]
assert e["source"]["pdfPage"] == 43 and len(e["rows"]) == 3
digit = dict(zip("零一二三四五六七八九", "0123456789"))
baseline = {row["district"]:row for row in b["districts"]}
assert len(baseline) == 4 and b["county"]["registeredVoters"] is None
for row in e["rows"]:
    old = baseline[row["district"]]
    n = int("".join(digit[x] for x in row["registeredVotersRaw"]))
    assert old["registeredVoters"] is None and n == row["registeredVoters"]
    assert n >= sum(x["votes"] for x in old["candidates"]) == row["validVotesCrosscheck"]
    if old["ballotsCast"] is not None:
        assert n >= old["ballotsCast"] == row["ballotsCastAlreadyRecorded"]
        assert old["ballotsCast"] == old["validVotes"] + row["invalidVotesAlreadyRecorded"]
assert e["missing"] == {"district":"莒光鄉","registeredVoters":None,"countyRegisteredVoters":None}
assert sum(row["validVotes"] for row in baseline.values()) == 2471
print("PASS: 3 genuinely missing electorate fields; same-office candidate votes and original PDF hash verified")
