#!/usr/bin/env python3
"""Stage only: fixed replay artifacts -> candidate-ID-bound station archives.
Never modify the checkout or infer village allocations or recounts.
"""
import argparse
import hashlib
import json
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = "2c396d394eab4ea375094b10cec26cb37dc7d641"
FIELDS = ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes")
INPUTS = {
    2014: (16858278138, "25972150e91ccd54f26df6c8675ba70e5fb4aeab689e8ca6d5c2ce221badb342", 1200, 7364),
    2026: (16858462034, "19ca0e21347ab06921c07f598b4a58907050a2433346314763dddf75f239d9f0", 1720, 1376),
}
def read(p):
    return json.loads(p.read_bytes())
def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def write(p, obj):
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n", encoding="utf-8")
    return digest(p)
def unique(rows, key):
    result = {}
    for row in rows:
        k = key(row)
        assert k not in result, ("duplicate", k)
        result[k] = row
    return result
def add_stats(c, s):
    assert set(s) == set(FIELDS) and all(type(s[k]) is int and s[k] >= 0 for k in FIELDS), s
    assert s["registered_voters"] >= s["ballots_cast"] == s["valid_votes"] + s["invalid_votes"], s
    c.update(s)
def station(s):
    assert str(s).isdigit()
    return str(s).zfill(4)
def compare_village(year, rows):
    p = ROOT / f"assets/village-elections/{year}-mayor-regional/10015.json"
    shard = read(p)
    assert len(shard["units"]) == {2014: 177, 2026: 178}[year]
    unit_by_station = {}
    units = unique(shard["units"], lambda u:u["id"])
    stats, votes = defaultdict(Counter), defaultdict(Counter)
    for u in units.values():
        for st in u["stationIds"]:
            k = station(st)
            assert k not in unit_by_station, k
            unit_by_station[k] = u
    assert set(unit_by_station) == {x["station"] for x in rows}
    for row in rows:
        u = unit_by_station[row["station"]]
        assert u["contestId"] == row["contestId"]
        assert u["townOfficial"] == row["townOriginal"], (year, row["station"], u["townOfficial"], row["townOriginal"])
        if year == 2014:
            assert u["nameOfficial"] == row["villageOriginal"], (row["station"], u["nameOfficial"], row["villageOriginal"])
        add_stats(stats[u["id"]], row["statistics"])
        votes[u["id"]].update({v["candidateId"]:v["votes"] for v in row["votes"]})
        row["existingVillageId"] = u["id"]
        row["scopeStatus"] = "existing_same_ballot_station_reference"
    for uid, u in units.items():
        assert dict(stats[uid]) == u["statistics"], (year, uid, stats[uid], u["statistics"])
        assert dict(votes[uid]) == dict(u["votes"]), (year, uid, votes[uid], u["votes"])
    return {"units":len(units),"stations":len(unit_by_station),"blobSha256":digest(p)}
def stage(year, inp, out):
    artifact, expected, count, cells = INPUTS[year]
    path = inp / "candidate.json"
    receipt = read(inp / "receipt.json")
    assert digest(path) == receipt["candidateSha256"] == expected
    original = read(path)
    assert len(original) == count and sum(len(x["votes"] or {}) for x in original) == cells
    histfile = ROOT / ("assets/history-local-2014.json" if year == 2014 else "assets/history-2026.json")
    hist = read(histfile)
    contests = unique(hist["contests"], lambda x:x["contest_id"])
    cand = defaultdict(dict)
    for c in hist["candidacies"]:
        cid = c["contest_id"]
        k = str(c["ballot_number"]) if year == 2014 else c["candidacy_id"]
        assert k not in cand[cid], (cid,k)
        cand[cid][k] = c
    groups, cs, cv = defaultdict(list), defaultdict(Counter), defaultdict(Counter)
    townvotes = Counter()
    seen = set()
    for raw in original:
        x = dict(raw)
        assert x["countyCode"] == "10015" and x["date"] == {2014:"2014-11-29",2026:"2026-11-28"}[year]
        x["station"] = station(x["station"])
        group = (x["office"], x["ballot"])
        assert (group,x["station"]) not in seen, (group,x["station"])
        seen.add((group,x["station"]))
        cid = x["contestId"]
        if year == 2014 and group == ("mayor","regional"):
            assert cid == "mayor:10015"
            cid = "2014-mayor:花莲县:regional:花莲县"
        x["contestId"] = cid
        contest = contests[cid]
        assert contest["county_name"] == "花莲县" and contest["electorate"] == x["ballot"]
        add_stats(cs[cid], x["statistics"])
        x["existingVillageId"] = None
        x["scopeStatus"] = "original_statistical_unit_only"
        if x["votes"] is None:
            assert year == 2026 and x["office"] != "mayor"
            x["scopeStatus"] = "initial_count_statistics_only"
        else:
            assert set(x["votes"]) == set(cand[cid]), (year,cid,x["station"],set(x["votes"]),set(cand[cid]))
            assert all(type(v) is int and v >= 0 for v in x["votes"].values())
            assert sum(x["votes"].values()) == x["statistics"]["valid_votes"]
            vlist = []
            for k, v in x["votes"].items():
                c = cand[cid][k]
                ci = c["candidacy_id"]
                cv[cid][ci] += v
                townvotes[(cid,x["townOriginal"],ci)] += v
                vlist.append({"candidateId":ci,"number":int(c["ballot_number"]),"votes":v})
            x["votes"] = sorted(vlist,key=lambda v:v["number"])
        groups[group].append(x)
    assert len(groups) == {2014:4,2026:5}[year]
    assert set(map(len,groups.values())) == {{2014:300,2026:344}[year]}
    # Initial-count-only statistics may legitimately differ from the latest final table.
    # Quarantine entire affected contest, do not reconcile by allocation.
    differences = []
    for cid, total in cs.items():
        expected_stats = {f:contests[cid][f] for f in FIELDS}
        if dict(total) != expected_stats:
            differences.append({"contestId":cid,"candidateStatistics":dict(total),"formalStatistics":expected_stats})
    if year == 2014:
        assert not differences, differences
    else:
        assert not any(x["contestId"]=="mayor:10015" for x in differences), differences
    for cid, totals in cv.items():
        assert dict(totals) == {c["candidacy_id"]:c["votes"] for c in cand[cid].values()}, (year,cid,totals)
    mayor_control = compare_village(year,groups[("mayor","regional")])
    town_control = None
    if year == 2014:
        council = read(ROOT/"assets/history-council-town-2014.json")
        control = {}
        for c in council["contests"]:
            if c["county"] != "花莲县":
                continue
            for row in c["rows"]:
                k = (c["contest_id"],row["town_official"],row["candidacy_id"])
                assert k not in control, k
                control[k] = row["votes"]
        computed = {k:v for k,v in townvotes.items() if k[0].startswith("2014-council:")}
        missing = sorted(set(control)-set(computed))
        extra = sorted(set(computed)-set(control))
        unequal = [(k,control[k],computed[k]) for k in sorted(set(control)&set(computed)) if control[k]!=computed[k]]
        assert not missing and not unequal and all(computed[k]==0 for k in extra), (missing[:10],extra[:10],unequal[:10])
        town_control = {"matched":len(control),"extraExplicitZeroCells":len(extra),"mismatch":0}
    held = {x["contestId"] for x in differences}
    report = {"year":year,"artifact":artifact,"candidateSha256":expected,"historySha256":digest(histfile),
              "sourceReceipt":receipt,"mayorExistingVillageControls":mayor_control,"councilTownControl":town_control,
              "contestControls":len(cs),"heldContests":differences,"files":[],"newVillageVoteCells":0,"newVillageMappings":0,"newExactBoundaries":0}
    for (office,ballot), rows in sorted(groups.items()):
        accepted = [x for x in rows if x["contestId"] not in held]
        kept = [x for x in rows if x["contestId"] in held]
        # Keep both sets in candidate package, but never mark held rows as eligible.
        payload = {"schemaVersion":1,"status":"candidate_not_production","year":year,"date":rows[0]["date"],
                   "countyCode":"10015","office":office,"ballot":ballot,"noNewVillageMapping":True,
                   "initialCountOnly":year==2026,"sourceArtifact":artifact,"sourceCandidateSha256":expected,
                   "stations":accepted}
        name = f"{year}-{office}-{ballot}-hualien.json"
        sh = write(out/name,payload)
        if kept:
            write(out/("held-"+name),{"status":"held_initial_count_conflict","rows":kept})
        report["files"].append({"file":name,"sha256":sh,"stationRows":len(accepted),
              "voteCells":sum(len(x["votes"] or []) for x in accepted),"statisticsFields":4*len(accepted),
              "heldRows":len(kept),"heldStatisticsFields":4*len(kept)})
    report["eligibleStationRows"] = sum(x["stationRows"] for x in report["files"])
    report["eligibleVoteCells"] = sum(x["voteCells"] for x in report["files"])
    report["eligibleStatisticsFields"] = sum(x["statisticsFields"] for x in report["files"])
    if year==2014:
        report["councilOriginalLabelGroups"] = len({(x["contestId"],x["townOriginal"],x["villageOriginal"]) for g,rows in groups.items() if g[0]=="council" for x in rows})
        assert report["councilOriginalLabelGroups"]==531
    return report
def main():
    p = argparse.ArgumentParser()
    p.add_argument("artifact2014",type=Path)
    p.add_argument("artifact2026",type=Path)
    p.add_argument("out",type=Path)
    a = p.parse_args()
    assert not a.out.exists()
    assert ROOT not in a.out.resolve().parents, "stage outside checkout"
    a.out.mkdir(parents=True)
    reports = [stage(2014,a.artifact2014,a.out),stage(2026,a.artifact2026,a.out)]
    result = {"schemaVersion":1,"baselineMain":BASE,"status":"isolated_candidate_not_published","reports":reports,
              "eligibleStationRows":sum(r["eligibleStationRows"] for r in reports),"eligibleVoteCells":sum(r["eligibleVoteCells"] for r in reports),
              "eligibleStatisticsFields":sum(r["eligibleStatisticsFields"] for r in reports),
              "productionWrites":0,"onlineDataDelta":0}
    write(a.out/"stage-receipt.json",result)
    print(json.dumps(result,ensure_ascii=False))
if __name__ == "__main__":
    main()
