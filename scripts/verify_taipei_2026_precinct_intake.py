#!/usr/bin/env python3
"""Independent official XLS replay and candidate precinct export; never writes production."""
import argparse
import csv
import gzip
import hashlib
import io
import json
import tarfile
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from urllib.request import Request, urlopen

import xlrd

ROOT = Path(__file__).resolve().parents[1]
HEAD = "629aaa2e3f56f9bd40f31857d3c046d14f84da6e"
BASE = "85cd1448b198c6e72cd2ccea4ca6fb607c28b547"
URL = "https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/" + HEAD + "/sources/history-expansion/research/2026-taipei-indigenous-precinct-candidate-votes/"
FIELDS = ("valid_votes", "invalid_votes", "ballots_cast", "registered_voters")
BALLOTS = ("regional", "plains", "mountain")

def digest(b):
    return hashlib.sha256(b).hexdigest()

def fetch(url, cache, sha=None):
    if not cache.exists():
        with urlopen(Request(url, headers={"User-Agent": "taiwan-map-painter-acceptance"}), timeout=180) as res:
            data = res.read()
        if sha:
            assert digest(data) == sha, url
        cache.parent.mkdir(parents=True, exist_ok=True)
        cache.write_bytes(data)
    data = cache.read_bytes()
    if sha:
        assert digest(data) == sha, cache
    return data

def csvrows(b):
    return list(csv.DictReader(io.StringIO(b.decode("utf-8-sig"))))

def ik(x):
    assert x != "" and x is not None
    n = int(str(x).replace(",", ""))
    assert n >= 0
    return n

def rowkey(r):
    return (r["district_id"], r["station"])

def run(cache, out):
    manifest = json.loads(fetch(URL + "intake-manifest.json", cache / "manifest.json"))
    archive = fetch(URL + manifest["package"]["file"], cache / "candidate.tar.gz", manifest["package"]["sha256"])
    members = {}
    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:gz") as tf:
        assert {x.name for x in tf.getmembers()} == set(manifest["package"]["members"])
        for name, sha in manifest["package"]["members"].items():
            item = tf.getmember(name)
            assert item.isfile()
            raw = tf.extractfile(item).read()
            assert digest(raw) == sha, name
            members[name] = csvrows(raw)
    p = members["station-voting-statistics.csv"]
    v = members["station-candidate-votes.csv"]
    profiles = {rowkey(x): x for x in p}
    cells = {(rowkey(x), int(x["ballot_number"])): x for x in v}
    assert len(profiles) == len(p) == 5370
    assert len(cells) == len(v) == 37127
    for r in p + v:
        assert (r["election_date"], r["county_code"], r["office"]) == ("2026-11-28", "63000", "council")
    history = json.loads((ROOT / "assets/history-2026.json").read_bytes())
    region = json.loads((ROOT / "assets/village-elections/2026-council-regional/63000.json").read_bytes())
    contests = {c["contest_id"]: c for c in history["contests"] if c["contest_id"] in {f"council:63000:{n:02d}" for n in range(1,9)}}
    roster = defaultdict(dict)
    for c in history["candidacies"]:
        if c["contest_id"] in contests:
            n = int(c["ballot_number"])
            assert n not in roster[c["contest_id"]]
            roster[c["contest_id"]][n] = c
    assert len(contests) == 8 and sum(map(len, roster.values())) == 97
    units = {u["id"]: u for u in region["units"]}
    station_unit = {}
    for u in units.values():
        for s in u["stationIds"]:
            assert s not in station_unit
            station_unit[s] = u
    assert len(units) == 456 and len(station_unit) == 1790
    original = manifest["officialWorkbook"]
    raw = fetch(original["url"], cache / "all.zip", original["zipSha256"])
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        member, = [n for n in z.namelist() if "縣表3-2-63000" in n and n.endswith(".xls")]
        xls = z.read(member)
    assert digest(xls) == original["xlsSha256"]
    book = xlrd.open_workbook(file_contents=xls)
    seen = set()
    seen_cells = set()
    unit_stats = defaultdict(Counter)
    unit_votes = defaultdict(Counter)
    groups = {b: [] for b in BALLOTS}
    counts = Counter()
    town_checks = 0
    for d in range(1, 9):
        cid = f"council:63000:{d:02d}"
        c = contests[cid]
        ballot = c["electorate"]
        sh = book.sheet_by_name(f"第{d}選舉區")
        by_no = roster[cid]
        k = len(by_no)
        assert set(by_no) == set(range(1,k+1))
        assert [int(sh.cell_value(2,j).split("\n")[0]) for j in range(3,k+3)] == list(range(1,k+1))
        town = None
        town_printed = {}
        town_actual = defaultdict(Counter)
        district_sum = Counter()
        for i in range(5, sh.nrows):
            row = sh.row_values(i)
            if row[0]:
                town = row[0]
                assert not row[2] and town not in town_printed
                town_printed[town] = [ik(x) for x in row[3:k+10]]
            if not str(row[2]).isdigit():
                continue
            station = str(row[2]).zfill(4)
            key = (cid, station)
            assert key not in seen and key in profiles
            seen.add(key)
            profile = profiles[key]
            assert profile["ballot"] == ballot and profile["town_name"] == town
            all_values = [ik(x) for x in row[3:k+10]]
            assert len(all_values) == k + 7
            valid, invalid, cast, uncast, issued, unused, registered = all_values[k:]
            assert sum(all_values[:k]) == valid and valid+invalid == cast <= registered
            assert cast+uncast == issued and issued+unused == registered
            stats = dict(zip(FIELDS, (valid, invalid, cast, registered)))
            assert stats == {f: ik(profile[f]) for f in FIELDS}
            town_actual[town].update(dict(enumerate(all_values)))
            district_sum.update(dict(enumerate(all_values)))
            scope = json.loads(profile["scope_members_json"])
            uid = profile["unit_id"]
            if ballot == "regional":
                u = station_unit[station]
                assert (u["id"],u["contestId"],u["townOfficial"]) == (uid,cid,town)
                assert scope == [u["nameOfficial"]]
                assert row[1] == u["nameOfficial"] or (town,row[1],u["nameOfficial"]) == ("萬華區","糖\ue02d里","糖廍里")
                unit_stats[uid].update(stats)
            else:
                assert uid == ""
            votes = []
            for n in range(1,k+1):
                key2 = (key,n)
                assert key2 not in seen_cells and key2 in cells
                seen_cells.add(key2)
                x = cells[key2]
                value = all_values[n-1]
                candidate = by_no[n]
                assert x["candidate_id"] == candidate["candidate_id"]
                assert (x["ballot"],x["town_name"],x["original_village_label"]) == (ballot,town,row[1])
                assert (x["source_sheet"],int(x["source_excel_row"]),x["source_excel_column"]) == (sh.name,i+1,xlrd.colname(n+2))
                assert ik(x["votes"]) == value
                votes.append({"number":n,"candidateId":candidate["candidate_id"],"votes":value,"sourceColumn":x["source_excel_column"]})
                if uid:
                    unit_votes[uid][candidate["candidate_id"]] += value
                counts[ballot] += 1
            groups[ballot].append({"contestId":cid,"station":station,"townOfficial":town,"unitId":uid or None,
                "scopeStatus":profile["scope_status"],"scopeMembers":scope,"originalVillageLabel":row[1],
                "statistics":stats,"sourceSheet":sh.name,"sourceRow":i+1,"votes":votes})
        assert set(town_actual) == set(town_printed)
        for t, values in town_printed.items():
            assert [town_actual[t][j] for j in range(k+7)] == values
            town_checks += len(values)
        assert [district_sum[j] for j in range(k)] == [by_no[n]["votes"] for n in range(1,k+1)]
        assert [district_sum[j] for j in (k,k+1,k+2,k+6)] == [c[f] for f in FIELDS]
    assert seen == set(profiles) and seen_cells == set(cells)
    assert counts == {"regional":28177,"plains":3580,"mountain":5370}
    assert set(unit_stats) == set(unit_votes) == set(units)
    for uid,u in units.items():
        assert unit_stats[uid] == u["statistics"] and unit_votes[uid] == dict(u["votes"]), uid
    out.mkdir(parents=True,exist_ok=True)
    for ballot, records in groups.items():
        # Preserve ballot-specific scope and explicit candidate IDs. No special-ballot village allocation.
        obj = {"schemaVersion":1,"status":"candidate_not_production","date":"2026-11-28","countyCode":"63000",
               "office":"council","ballot":ballot,"sourceResearchPR":895,"sourceHead":HEAD,
               "sourceWorkbook":{"url":original["url"],"zipSha256":original["zipSha256"],"xlsSha256":original["xlsSha256"],"member":member},
               "stations":records}
        (out / (ballot+".json")).write_text(json.dumps(obj,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")
    report = {"status":"original_replayed_candidate_not_production","sourceHead":HEAD,"referenceMain":BASE,
              "workbookSha256":digest(xls),"candidateCells":dict(counts),"stationBallotRows":len(seen),
              "townSubtotalChecks":town_checks,"contests":len(contests),"candidates":sum(map(len,roster.values())),
              "regionalVillageUnits":len(units),"errors":0,"productionWrites":0}
    (out/"verification.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(report,ensure_ascii=False))

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache",type=Path,default=ROOT/"artifacts/taipei-council-intake-cache")
    ap.add_argument("--out",type=Path,default=ROOT/"artifacts/taipei-council-precinct-candidate")
    a=ap.parse_args()
    run(a.cache,a.out)
