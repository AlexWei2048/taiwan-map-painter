"""Read-only replay of five #811 original-printed units; no village inference.
Usage: python this_script.py all.zip [repo-root].
"""
import hashlib
import json
from pathlib import Path
import sys
import zipfile
import xlrd

root = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(".")
base = root / "assets/village-precincts"
with Path(sys.argv[1]).open("rb") as file:
    archive_sha = hashlib.file_digest(file, "sha256").hexdigest()
grains = {"plains": {"0464", "0465", "0466", "0468"}, "mountain": {"0455"}}
orders = {"plains": (2, 1), "mountain": (2, 3, 1)}
with zipfile.ZipFile(sys.argv[1]) as archive:
    for ballot, stations in grains.items():
        source = json.loads((base / f"2026-council-reporting-10004-{ballot}-811-original.json").read_text())
        assert source["sourceArchive"]["sha256"] == archive_sha
        assert len(source["units"]) == len(stations)
        assert {u["stationEvidence"][0]["station"] for u in source["units"]} == stations
        assert len({u["reportingKey"] for u in source["units"]}) == len(stations)
        for u in source["units"]:
            loc, = u["stationEvidence"]
            b = archive.read(u["originalWorkbook"])
            assert hashlib.sha256(b).hexdigest() == u["workbookSha256"]
            sheet = xlrd.open_workbook(file_contents=b).sheet_by_name(loc["sheet"])
            first, *continuations = loc["rows"]
            r = sheet.row_values(first - 1)
            assert int(r[2]) == int(loc["station"])
            assert [r[1]] + [sheet.cell_value(i - 1, 1) for i in continuations] == loc["originalLabelLines"]
            assert all(sheet.cell_value(i - 1, 2) == "" for i in continuations)
            k = 3 + len(orders[ballot])
            stat = u["statisticsAfter"]
            assert [int(r[i]) for i in (k+6,k+2,k,k+1)] == [stat[f] for f in source["statisticsFields"]]
            assert [int(x) for x in r[3:k]] == [u["candidateVotesControlOnly"][f"{u['contestId']}:{i:03d}"] for i in orders[ballot]]
            assert u["unitId"] is None and not (u["mayUseAsWholeVillage"] or u["allocateToMemberVillage"])
            assert stat["valid_votes"] + stat["invalid_votes"] == stat["ballots_cast"] <= stat["registered_voters"]
            if loc["station"] == "0464":
                assert sorted(u["originalMembers"]) == ["中盛村", "峨眉村"] and len(continuations) == 1
print("5 original reporting units; 20 statistics; one combined scope; no legal mapping")
