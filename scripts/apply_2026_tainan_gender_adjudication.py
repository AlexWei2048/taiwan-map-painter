#!/usr/bin/env python3
"""Apply the reviewed 2026 Tainan candidate gender adjudication without altering other records."""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
path = ROOT / "assets/history-2026.json"
source = "sources/election-2026/results-staging/official-candidate-gender-correction-20261213.json"
e = json.loads((ROOT / source).read_text())
original = path.read_text()
data = json.loads(original)
candidate = [x for x in data["candidacies"] if x["candidacy_id"] == e["candidateId"]]
rows = [x for x in data["rows"] if x.get("candidateId") == e["candidateId"]]
assert len(candidate) == 1 and len(rows) == 2
assert candidate[0]["contest_id"] == e["contestId"]
assert candidate[0]["candidate_name"] == e["name"]
assert str(candidate[0]["ballot_number"]) == e["ballotNumber"]
assert {x["level"] for x in rows} == {"district", "town"}
assert all(x["votes"] == e["votes"] for x in candidate + rows)
key = "officialCandidateGenderCorrection20261213"
meta = {"path": source, "count": 1, "researchPR": 799}
if all(x["gender"] == e["adoptedValue"] for x in candidate + rows):
    assert data["provenance"][key] == meta
    print("Already applied: all three records match the reviewed evidence")
else:
    assert all(x["gender"] == e["oldValue"] for x in candidate + rows)
    updated = original
    for obj in candidate + rows:
        raw = json.dumps(obj, ensure_ascii=False, indent=2)
        block = "\n".join(("    " + line if i else line) for i, line in enumerate(raw.splitlines()))
        assert updated.count(block) == 1
        corrected = block.replace('"gender": "男"', '"gender": "女"')
        assert corrected != block
        updated = updated.replace(block, corrected, 1)
        obj["gender"] = e["adoptedValue"]
    marker = '    "officialCandidateNameCorrections20261129": {'
    assert updated.count(marker) == 1
    added = json.dumps(meta, ensure_ascii=False, indent=2).replace("\n", "\n    ")
    updated = updated.replace(marker, '    "' + key + '": ' + added + ',\n' + marker, 1)
    data["provenance"][key] = meta
    assert json.loads(updated) == data
    path.write_text(updated)
    print("Corrected exactly one candidacy and two result rows, preserving all other values")
