"""Read-only candidate builder. See README.md. Does not write a Git worktree."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
import csv
import gzip
import hashlib
import json
from pathlib import Path
import re

BASE = "c31307457f1fb732cda04fd538d7b0fcf0592877"
DATE = "2026-11-28"
COUNTY = "10005"
FIELDS = ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes")
SOURCES = {
    "turnout": (731, "ce3efd25bdd4dc8048b3e0e1882500f00dffc3fc", "precinct-turnout",
                "station-voting-statistics.csv.gz", "6c4ab1e4976e668d4d4007865e08c8956299f4b877d3ca3f293e9edab31a12e4",
                "7a22f9b3c5b8072f2a89107257f3a3cf674ad78fee51038a32ec8d304241cef8"),
    "mayor": (732, "8565ede8ec985b4f1244609885e28c595c34205a", "mayor-precinct-votes",
              "station-candidate-votes.csv.gz", "42369449e82baea17bc33579755ed45125cf96d502ff80d5daaf3fe2f8904633",
              "8b8d63973ce41a71bb74d5feb2bc39c16a015e8196f76dc2eddc6ec617fa81c1"),
    "township": (734, "b420dba1c4a4964cde42725985ed8618848a7fa3", "township-precinct-votes",
                 "station-candidate-votes.csv.gz", "3c5a675213507264131c46de80db8e1936b6bdf06c2908a23b1240a8c2b8e7fe",
                 "e8fa2903f1ec3c0454163abd89dcf6ab7ded34fd6c203a3f6d371d9ca3666214"),
}
REPO = "https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/"
FORMAL = {
    "history": ("assets/history-2026.json", "e674ec410d4998676ae6c9d205e22f7574f49e3a5b8f0dfca38377bff5e5be92"),
    "township": ("assets/village-elections/2026-township-regional/10005.json", "4f7f341c1b1df7acb8c650f309c1e3d69f9aed081e0b83795390185eba278d2e"),
    "mayor": ("assets/village-elections/2026-mayor-regional/10005.json", "8a7ac825137fdd797c5efdd066cb8143474c3c24651d9c66ab76588592c5a2c4"),
}

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def load(p):
    return json.loads(p.read_text(encoding="utf-8"))

def archive_path(which):
    return "sources/history-expansion/research/2026-miaoli-" + SOURCES[which][2]

def source_rows(archive, key):
    pr, head, _, csv_name, csv_sha, source_sha = SOURCES[key]
    directory = archive / str(pr) / archive_path(key)
    manifest = directory / "source-manifest.json"
    csv_path = directory / csv_name
    assert digest(manifest) == source_sha and digest(csv_path) == csv_sha, directory
    with gzip.open(csv_path, "rt", encoding="utf-8") as f:
        r = list(csv.DictReader(f))
    refs = {p["url"]: p["sha256"] for p in load(manifest).values()}
    description = {
        "pr": pr, "head": head, "path": archive_path(key),
        "csv": csv_name, "csvSha256": csv_sha, "sourceManifestSha256": source_sha,
        "rawBaseUrl": f"{REPO}{head}/{archive_path(key)}/",
    }
    return r, refs, description

def totals(r):
    return {f: int(r[f]) for f in FIELDS}

def save(directory, name, content):
    (directory / name).write_text(json.dumps(content, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

def run(formal, archive, out):
    assert not (formal.resolve() == out.resolve() or formal.resolve() in out.resolve().parents), "output must be outside baseline inputs"
    out.mkdir(parents=True, exist_ok=True)
    formal_meta = {}
    for k, (relative, expected) in FORMAL.items():
        found = digest(formal / relative)
        assert expected is None or found == expected, relative
        formal_meta[k] = {"path": relative, "sha256": found}
    full = load(formal / FORMAL["history"][0])
    voters, turnout_refs, turnout_source = source_rows(archive, "turnout")
    assert len(voters) == 2540
    turnout = {}
    for row in voters:
        assert row["election_date"] == DATE and row["county_code"] == COUNTY
        if row["office"] not in ("mayor", "township"):
            continue
        key = (row["office"], row["district_id"], row["station"])
        assert key not in turnout
        turnout[key] = row
    assert len(turnout) == 1016
    results = []
    for office, pr, expect_rows, expect_votes, expected_cast, expected_valid in (
        ("mayor", 732, 1, 1016, 290239, 284378),
        ("township", 734, 18, 1177, 289924, 275261),
    ):
        raw, vote_refs, vote_source = source_rows(archive, office)
        assert len(raw) == expect_votes
        baseline = load(formal / FORMAL[office][0])
        assert baseline["countyCode"] == COUNTY and baseline["office"] == office
        contest_ids = {r["district_id"] for r in raw}
        assert len(contest_ids) == expect_rows
        official_contests = {c["contest_id"]: c for c in full["contests"] if c["contest_id"] in contest_ids}
        official_candidates = {c["candidacy_id"]: c for c in full["candidacies"] if c["contest_id"] in contest_ids}
        assert set(official_contests) == contest_ids
        units = baseline["units"]
        assert len(units) == 277
        villages = {}
        for v in units:
            assert v["contestId"] in contest_ids
            for station in v["stationIds"]:
                k = (v["contestId"], station)
                assert k not in villages, k
                villages[k] = v
        assert len(villages) == 508
        group = defaultdict(list)
        unique_votes = set()
        for r in raw:
            k = (r["district_id"], r["station"])
            uid = (k, r["candidate_id"])
            assert uid not in unique_votes and k in villages
            assert (r["office"], r["county_code"], r["election_date"], r["ballot"]) == (office, COUNTY, DATE, "regional")
            c = official_candidates[r["candidate_id"]]
            assert c["contest_id"] == r["district_id"] and int(c["ballot_number"]) == int(r["candidate_number"])
            unique_votes.add(uid)
            group[k].append(r)
        assert set(group) == villages.keys()
        assert set(group) == {(k[1], k[2]) for k in turnout if k[0] == office}
        station_rows, county = [], Counter()
        counts = defaultdict(Counter)
        candidate_totals = Counter()
        village_stats, village_votes = defaultdict(Counter), defaultdict(Counter)
        for (contest, station), rows in sorted(group.items(), key=lambda i: (i[0][0], int(i[0][1]))):
            assert re.fullmatch(r"[0-9]{4}", station)
            v = villages[contest, station]
            t = turnout[office, contest, station]
            assert all(r["town_code"] == v["townCode"] == t["town_code"] and r["town_name"] == t["town_name"] for r in rows)
            stats = totals(t)
            assert sum(int(r["votes"]) for r in rows) == stats["valid_votes"]
            assert stats["valid_votes"] + stats["invalid_votes"] == stats["ballots_cast"] <= stats["registered_voters"]
            source_stats = {"pr":731, "url": t["source_url"], "sha256": turnout_refs[t["source_url"]], "station":station}
            votes = []
            for r in sorted(rows, key=lambda r: int(r["candidate_number"])):
                assert int(r["votes"]) >= 0
                cid = r["candidate_id"]
                votes.append({"candidateId":cid, "number":int(r["candidate_number"]), "votes":int(r["votes"]),
                              "nameOriginal":r["candidate_name_raw"], "votePercentOriginal":r["vote_percent_raw"],
                              "source":{"pr":pr, "url":r["source_url"], "sha256":vote_refs[r["source_url"]],
                                        "station":station, "candidateNumber":int(r["candidate_number"])}})
                candidate_totals[cid] += int(r["votes"])
                village_votes[v["id"]][cid] += int(r["votes"])
            station_rows.append({"countyCode":COUNTY, "contestId":contest, "station":station, "townCode":v["townCode"],
                                 "townOfficial":t["town_name"], "existingVillageId":v["id"], "scopeStatus":"already_published_same_ballot_station_reference",
                                 "statistics":stats, "statisticsSource":source_stats, "votes":votes})
            county.update(stats)
            counts[contest].update(stats)
            village_stats[v["id"]].update(stats)
        assert set(candidate_totals) == official_candidates.keys()
        assert all(v == official_candidates[k]["votes"] for k,v in candidate_totals.items())
        assert all(dict(counts[k]) == totals(official_contests[k]) for k in contest_ids)
        assert all(dict(village_stats[v["id"]]) == totals(v["statistics"])
                   and dict(village_votes[v["id"]]) == dict(v["votes"]) for v in units)
        assert county["ballots_cast"] == expected_cast and county["valid_votes"] == expected_valid
        assert sum(candidate_totals.values()) == expected_valid
        out_name = f"2026-miaoli-{office}-station-candidate.json"
        save(out, out_name, {"schemaVersion":1, "status":"verified_candidate_not_published", "baselineMain":BASE,
             "date":DATE, "office":office, "ballot":"regional", "county":"苗栗县", "units":"polling_station", "noNewVillageMapping":True,
             "sources":[turnout_source,vote_source], "primary":{"cec":"record","nccu":"unchecked","taiwanvotes":"unchecked"},
             "stations":station_rows})
        town_codes = sorted({v["townCode"] for v in units})
        results.append({"office":office,"file":out_name,"sha256":digest(out/out_name),
                        "archiveScopeKey":f"village-scope:{office}:2026:苗栗县",
                        "relatedVillageQueueIds":[f"village:2026-{office}-regional:10005:{tc}" for tc in town_codes],
                        "officialDatasetPath":None, "candidateDestination":"To be chosen by Main Chat; current county village shards are controls, not write targets",
                        "stations":len(station_rows),"villageControls":len(units),"candidateVoteCells":expect_votes,
                        "statisticFields":4*len(station_rows), "registeredVoterControlsAlreadyArchivedInPr692":len(station_rows),
                        "stats":dict(county),"contests":dict(sorted(counts.items())), "officialCandidatesChecked":len(official_candidates)})
    save(out,"receipt.json",{"baselineMain":BASE,"state":"values_verified_loader_or_target_not_yet_approved",
         "baselineInputs":formal_meta,"results":results,"alreadyPublishedExcluded":["council:regional","council:plains","council:mountain"],
         "productionUpdates":[],"newPublishedFields":0,"newVillageMappings":0,"newExactBoundaries":0})
    print([(r["office"],r["stations"],r["candidateVoteCells"],r["statisticFields"]) for r in results])

if __name__=="__main__":
    p=ArgumentParser(description=__doc__)
    p.add_argument("formal",type=Path)
    p.add_argument("archive",type=Path)
    p.add_argument("output",type=Path)
    a=p.parse_args()
    run(a.formal,a.archive,a.output)
