"""Verify the two public commission PDFs against the evidence packet."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

e = json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
assert len(sys.argv) == 3, "provide minutes 204 and 201 PDFs"
for record, pdf, fragments in zip(
    e["sources"][:2], map(Path, sys.argv[1:]),
    (("96年12月6日", "柳營鄉第15屆鄉長補選選舉結果", "照案通過"),
     ("柳營鄉長補選", "2,131,000")),
):
    assert hashlib.sha256(pdf.read_bytes()).hexdigest() == record["sha256"]
    raw = subprocess.check_output(
        ["pdftotext", "-f", "1", "-l", "1", "-layout", str(pdf), "-"],
        text=True, encoding="utf-8",
    )
    normalized = "".join(raw.split())
    assert all(fragment in normalized for fragment in fragments), record["id"]
assert e["dateRoles"]["resultsApproved"] == "2007-12-06"
assert e["dateRoles"]["actualWinnerNotice"] is None
assert e["dateRoles"]["actualPollingDirectEvidence"] is None
assert not e["candidateUpdates"] and not e["statisticsUpdates"]
print("2 source fingerprints and page-1 extracts verified; no candidate or vote imputation")
