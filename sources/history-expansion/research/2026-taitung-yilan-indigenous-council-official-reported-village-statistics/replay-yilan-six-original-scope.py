"""Read-only replay of six held reporting groups; no village admission."""
import gzip
import hashlib
import json
import sys
from pathlib import Path
import xlrd

HERE = Path(__file__).resolve().parent
ROOT = Path(sys.argv[1])
SHA = "e0c5eb10ffea94abf4a61e4c913e2a02ffa509736f3609cdba823b9f90c67579"
wanted = {"冬山鄉": {"0328", "0329"}, "三星鄉": {"0416", "0417"}, "礁溪鄉": {"0225", "0226", "0227"}}
work = gzip.decompress((HERE/"cec-10002-table-3-2.xls.gz").read_bytes())
assert hashlib.sha256(work).hexdigest() == SHA
wb = xlrd.open_workbook(file_contents=work)
doc = (ROOT/"assets/election-2026.js").read_text().strip()
directory = json.loads(doc.removeprefix("window.ELECTION_2026_DATA=").removesuffix(";"))["candidates"]
existing = set()
for region in ("10002", "10014"):
    for ballot in ("plains", "mountain"):
        production = json.loads((ROOT/f"assets/village-precincts/2026-council-reporting-{region}-{ballot}.json").read_text())["units"]
        archived = json.loads(gzip.decompress((HERE/f"candidate-{region}-{ballot}-reporting.json.gz").read_bytes()))["units"]
        formal = {r["reportingKey"]: r for r in production}
        for r in archived:
            assert all(r[k] == formal[r["reportingKey"]][k] for k in ("statisticsAfter", "candidateVotesControlOnly", "originalMembers", "stationEvidence"))
        for r in production:
            existing |= {(r["contestId"], st["station"]) for st in r["stationEvidence"]}
held = json.loads(gzip.decompress((HERE/"10002-retain-coverage-differences.json.gz").read_bytes()))
out = []
stats_keys = ["registered_voters", "ballots_cast", "valid_votes", "invalid_votes"]
for pair in held["discrepancies"]:
    town, cid = pair["town"], pair["contestId"]
    one = next(r for r in held["cecWorkbookOnly"] if r["town"] == town and r["contestId"] == cid and r["statistics"]["valid_votes"] and r["originalReportedMemberLabels"][0] in pair["originalReportedMemberLabels"])
    assert {st["station"] for r in (one,pair) for st in r["originalStationRows"]} == wanted[town]
    n = int(cid.split(":")[-1])
    sheet = wb.sheet_by_name(f"第{n}選舉區")
    count = sheet.ncols - 11
    keys = []
    for col in range(count):
        number, name = sheet.cell_value(2,3+col).splitlines()[:2]
        exact = [x["id"] for x in directory if x["id"].startswith(cid+":") and number == str(x["number"]) and name.replace(" ","") == x["name"].replace(" ","")]
        assert len(exact) == 1
        keys += exact
    for entry in (one, pair):
        stations = entry["originalStationRows"]
        assert all((cid,r["station"]) not in existing for r in stations)
        for st in stations:
            row, *continued = st["originalExcelRows"]
            assert str(int(sheet.cell_value(row-1,2))).zfill(4) == st["station"]
            for r in continued:
                assert sheet.cell_value(r-1,2) == ""
        def nums(col):
            return sum(int(v) for st in stations for row in st["originalExcelRows"] if (v := sheet.cell_value(row-1,col)) != "")
        votes = {k:nums(3+c) for c,k in enumerate(keys)}
        stats = {k:nums(3+count+c) for k,c in zip(stats_keys,[6,2,0,1])}
        assert votes == entry["candidateVotes"] and stats == entry["statistics"]
        assert sum(votes.values()) == stats["valid_votes"] and stats["valid_votes"]+stats["invalid_votes"]==stats["ballots_cast"]<=stats["registered_voters"]
        out.append({"town":town,"contestId":cid,"originalLabels":entry["originalReportedMemberLabels"],"stationRows":stations,"fourStatistics":stats,"candidateVotesControlOnly":votes})
    assert all(one["candidateVotes"][k]+pair["candidateVotes"][k]==v for k,v in pair["villageCandidatePrior"].items())
assert len(out)==6
print(json.dumps({"inputResearchHead":"cc5df7dbf21f576e8a5e77b1f1e7f0cfbf636a58","checkedMain":"fc8bc8f1173758f804020fca46d9c339a4db1f59","workbookSha256":SHA,"status":"review-only-pending-ballot-scope","originalLabelGroups":out,"holdOtherZeroRows":29,"existingGroupsReused":533,"notForVillageAllocation":True},ensure_ascii=False,indent=2))
