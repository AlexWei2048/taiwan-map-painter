"""Usage: python verify.py 100570.rar 100571.rar main-history-by-elections.json
Dependencies: xlrd, libarchive-c, system libarchive."""
from decimal import Decimal
from hashlib import sha256
import json
from pathlib import Path
import sys

import libarchive
import xlrd

evidence = json.loads(Path(__file__).with_name("evidence.json").read_text())
loc = evidence["sourceLocator"]
for archive, source in zip(sys.argv[1:3], evidence["sourceRecords"], strict=True):
    assert sha256(Path(archive).read_bytes()).hexdigest() == source["archiveSha256"]
    with libarchive.file_reader(archive) as entries:
        for entry in entries:
            if entry.pathname == source["workbookPath"]:
                workbook = b"".join(entry.get_blocks())
                break
        else:
            raise AssertionError(source["workbookPath"])
    assert sha256(workbook).hexdigest() == source["workbookSha256"]
    sheet = xlrd.open_workbook(file_contents=workbook).sheet_by_name(loc["worksheet"])
    assert any(sheet.cell_value(i, 0) == "集集鎮" for i in range(29, 34))
    for col, val in loc["rawCells"].items():
        assert sheet.cell_value(loc["row"] - 1, ord(col) - ord("A")) == val, col
    assert [sheet.cell_value(5, c).splitlines()[0].strip() for c in (6, 7, 8, 9, 10, 11)] == ["計", "男", "女", "計", "有效", "無效"]
    print(f"{archive}: archive + workbook SHA-256, district, columns and raw cells verified")

p = evidence["proposedTurnout"]
contest = [r for r in json.loads(Path(sys.argv[3]).read_text())["contests"] if r["id"] == evidence["contestId"]]
assert len(contest) == 1
contest = contest[0]
assert contest["turnout"] is None
assert contest["partial_turnout"]["electorate"] == p["electorate"]
assert all(contest["partial_turnout"][k] is None for k in evidence["newTurnoutFields"])
assert 0 <= p["valid"] + p["invalid"] == p["ballots"] <= p["electorate"]
reported_rate = Decimal(str(loc["rawCells"]["Q"]))
assert reported_rate == (Decimal(100) * p["ballots"] / p["electorate"]).quantize(Decimal(".01"))
assert Decimal(str(contest["partial_turnout"]["reportedTurnoutPercent"])) == reported_rate
roster = [[row["number"], row["name"]] for row in contest["candidates"]]
assert len({tuple(i) for i in roster}) == 3
assert contest["candidate_roster_evidence"]["documentNumber"] == evidence["rosterDocumentNumber"]
assert roster == contest["candidate_roster_evidence"]["rows"]
assert len(roster) == loc["rawCells"]["G"] == loc["rawCells"]["H"]
new = evidence["proposedCandidateField"]
assert roster[2] == [new["number"], new["name"]] and contest["candidates"][2]["gender"] is None
assert sum(row["votes"] for row in contest["candidates"]) == p["valid"]
assert [(r["name"], r["votes"]) for r in contest["candidates"] if r["elected"]] == [("嚴鴻邦", 2079)]
print("Production baseline: one contest; 3 real turnout gaps, 1 real gender gap; roster, winner, turnout and vote reconciliation verified")
