"""Read-only replay: python reports/research-handoffs/20261219-777-single-printed-reporting-replay.py all.zip [candidate.json]. Requires xlrd."""
import hashlib
import json
import sys
import zipfile
from pathlib import Path
import xlrd

data = json.loads(Path(sys.argv[2] if len(sys.argv)>2 else "assets/village-precincts/2026-council-reporting-10004-mountain-777-original.json").read_text(encoding="utf-8"))
archive = Path(sys.argv[1])
with archive.open("rb") as source:
    digest = hashlib.file_digest(source, "sha256").hexdigest()
assert digest == data["sourceArchive"]["sha256"]
with zipfile.ZipFile(archive) as z:
    original = z.read(data["units"][0]["originalWorkbook"])
book = xlrd.open_workbook(file_contents=original)
assert len(data["units"]) == len({u["reportingKey"] for u in data["units"]}) == 9
assert sum(len(u["originalMembers"])>1 for u in data["units"]) == 2
for scope in data["units"]:
    assert hashlib.sha256(original).hexdigest() == scope["workbookSha256"]
    assert scope["unitId"] is None and not (scope["mayUseAsWholeVillage"] or scope["allocateToMemberVillage"])
    loc, = scope["stationEvidence"]
    sheet = book.sheet_by_name(loc["sheet"])
    first, *continuation = loc["rows"]
    r = sheet.row_values(first-1)
    assert int(r[2]) == int(loc["station"])
    assert [r[1]]+[sheet.cell_value(i-1, 1) for i in continuation] == loc["originalLabelLines"]
    n = 5 if scope["contestId"].endswith(":13") else 3
    k = 3+n
    stats = scope["statisticsAfter"]
    assert [int(r[j]) for j in (k+6,k+2,k,k+1)] == [stats[c] for c in data["statisticsFields"]]
    votes = scope["candidateVotesControlOnly"]
    suffix_order = (1,4,3,2,5) if n == 5 else (2,3,1)
    assert [int(v) for v in r[3:k]] == [votes[f'{scope["contestId"]}:{i:03d}'] for i in suffix_order]
    assert sum(votes.values()) == stats["valid_votes"]
    assert stats["ballots_cast"] == stats["valid_votes"]+stats["invalid_votes"] <= stats["registered_voters"]
print("9 original single-station reporting units, 36 statistics; 2 multi-village labels kept unsplit")
