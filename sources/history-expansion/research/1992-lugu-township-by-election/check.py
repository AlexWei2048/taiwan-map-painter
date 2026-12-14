"""Verify the original companion workbooks and project deduplication; usage:
python check.py workbook.xls consolidated.xls /path/to/main
Requires xlrd. Workbook files are named in evidence.json.
"""
import hashlib
import json
import sys
from pathlib import Path

import xlrd
p, q, repo = map(Path, sys.argv[1:])
x = json.loads(Path(__file__).with_name("evidence.json").read_text())
for path, key in ((p, "memberSha256"), (q, "siblingMemberSha256")):
    assert hashlib.sha256(path.read_bytes()).hexdigest() == x["source"][key]
    s = xlrd.open_workbook(str(path)).sheet_by_name("3-11-1")
    assert s.cell_value(7, 0).strip() == "鹿谷鄉"
    label, _, year, month, day, electorate, count, _, _, ballots, valid, invalid, _, winner, party, turnout, _ = s.row_values(9)
    o = x["original"]
    assert label.strip() == o["label"]
    assert [year, month, day] == o["minguoDate"]
    assert [electorate, count, ballots, valid, invalid, winner, party, turnout] == [o[k] for k in ("electorate", "candidates", "ballots", "valid", "invalid", "winnerAsPrinted", "partyAsPrinted", "reportedTurnoutPercent")]
    assert str(int(year) + 1911) + f"-{int(month):02d}-{int(day):02d}" == x["contest"]["date"]
    assert electorate >= ballots == valid + invalid
    assert round(100 * ballots / electorate, 2) == turnout
for file, k in (("assets/history-by-elections.json", "contests"), ("reports/by-election-backfill-queue.json", "records")):
    for c in json.loads((repo / file).read_text())[k]:
        assert not (c.get("date", "")[:4] == "1992" and "鹿谷" in c.get("district", "")), c
assert x["proposedContestId"] not in (repo / "sources/by-election-backfill-research-ledger.json").read_text()
print("PASS: both official worksheets, turnout equations, and three deduplication checks")
