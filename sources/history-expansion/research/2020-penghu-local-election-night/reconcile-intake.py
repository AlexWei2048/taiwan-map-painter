#!/usr/bin/env python3
"""Run after verify.py; arguments: evidence.json CEC CSV dir, checksum-matched main and live snapshot dirs, output."""
import csv, hashlib, json, sys
from collections import defaultdict
from pathlib import Path

evidence, cec, main, live, out = map(Path, sys.argv[1:])
def read(p): return json.loads(p.read_bytes())
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def unique(items):
    result = {}
    for k, v in items:
        assert k not in result, k
        result[k] = v
    return result
def csv_rows(name):
    with (cec / (name + ".csv")).open(encoding="utf-8-sig", newline="") as f:
        return [(i, r) for i,r in enumerate(csv.reader(f),1) if r[:3] == ["10","016","01"] and r[3] != "000"]

paths = ("10016.json","2020-president-regional.json","history-legislative-2020.json",
         "history-legislative-turnout-2020.json","history-president-2020.json","manifest.json")
assert all(sha(main / f) == sha(live / f) for f in paths)
data = read(evidence); assert data["electionDate"] == "2020-01-11" and data["county"]=="澎湖县"
pres, reg = (data["ballots"][b] for b in ("president","regional"))
assert set(p["number"] for p in pres["precincts"]) == set(range(1,120))
assert set(p["number"] for p in reg["precincts"]) == set(range(1,120))
pm = read(main / "2020-president-regional.json")
pmf = read(main / "manifest.json")["datasets"]
assert [m["precinctFile"] for m in pmf if m["id"]==pm["dataset"]] == ["assets/village-precincts/2020-president-regional.json"]
assert not any(m["year"]==2020 and m["office"]=="legislative" for m in pmf)
county = read(main / "10016.json")
units = unique((u["id"],u) for u in county["units"])
official_p = unique((int(r[0]), (k, r)) for k, grp in pm["byUnit"].items() if k.startswith("10:016:") for r in grp)
assert len(official_p)==119 and set(units) == {k for k,r in official_p.values()}
pv = defaultdict(list)
for x in pres["precincts"]:
    k,r = official_p[x["number"]]; v=x["values"]
    assert r[3:7]==[v[i] for i in (3,4,5,9)] and r[7]==v[:3] and units[k]["town"]==x["town"]
    pv[k].append(v)
for k,pieces in pv.items():
    v=list(map(sum,zip(*pieces)))
    assert [n for _,n in units[k]["votes"]]==v[:3]
    assert [units[k]["statistics"][f] for f in ("valid_votes","invalid_votes","ballots_cast","registered_voters")]==[v[i] for i in (3,4,5,9)]

leg = read(main / "history-legislative-2020.json")
contest, = [c for c in leg["contests"] if c["county_name"]=="澎湖县" and c["electorate"]=="regional"]
ids = unique((int(c["ballot_number"]),c["candidacy_id"]) for c in leg["candidacies"] if c["contest_id"]==contest["contest_id"])
assert set(ids)=={1,2,3}
names = unique((tuple(r[:5]),(i,r[5])) for i,r in csv_rows("elbase") if r[4]!="0000")
profiles = unique((int(r[5]),(i,r)) for i,r in csv_rows("elprof") if r[5]!="0000")
votes = unique(((int(r[5]),int(r[6])),(i,r)) for i,r in csv_rows("elctks") if r[5]!="0000")
assert set(profiles)==set(range(1,120)) and set(votes)=={(s,n) for s in profiles for n in ids}
stats_fields=("registered_voters","ballots_cast","valid_votes","invalid_votes")
candidate=[]
labels=[]
town_checks=defaultdict(list)
for x in reg["precincts"]:
    s,v=x["number"],x["values"]
    pi,pr=profiles[s]; base=tuple(pr[:5])
    ni,name=names[base]
    if name != x["village"]: labels.append({"station":s,"reference":x["village"],"central":name,"key":':'.join(base)})
    q=[votes[s,n] for n in (1,2,3)]; assert all(r[:6]==pr[:6] for i,r in q)
    assert [int(r[7]) for i,r in q]==v[:3]
    stat=[v[i] for i in (9,5,3,4)]
    assert [int(pr[i]) for i in (9,8,6,7)]==stat
    assert sum(v[:3])==stat[2] and stat[0]>=stat[1]==stat[2]+stat[3]
    town_checks[x["town"]].append(v)
    candidate.append({"station":pr[5],"town":x["town"],"sourceLocalityCode":':'.join(base),
                      "sourceLocalityName":name,"referenceVillageLabel":x["village"],"productionVillageId":None,
                      "statistics":dict(zip(stats_fields, stat)),
                      "votes":[[ids[n],v[n-1]] for n in (1,2,3)],
                      "referencePage":x["page"],"cecCsvRows":{"elbase":ni,"elprof":pi,"elctks":[i for i,r in q]},
                      "referenceIssuedNotCast":v[6]})
for t, pieces in town_checks.items(): assert list(map(sum,zip(*pieces)))==reg["townValues"][t]
assert list(map(sum,zip(*reg["townValues"].values())))==reg["countyValues"]
turnout=read(main / "history-legislative-turnout-2020.json")["ballots"]["regional"]
expected={t: [values[i] for i in (9,5,3,4)] for t,values in reg["townValues"].items()}
assert turnout["town"]["澎湖县"]==expected
assert turnout["district"]["澎湖县"]=={"1":[reg["countyValues"][i] for i in (9,5,3,4)]}
assert all(sum(c["referenceIssuedNotCast"] for c in candidate)==1 and c["station"]=="0029" for c in candidate if c["referenceIssuedNotCast"])
assert len(labels)==0, labels

def write(name,obj): (out/name).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
write("regional-station-candidate.json",{"disposition":"specialized_ingest_candidate_not_published","date":data["electionDate"],
    "county":data["county"],"countyCode":"10016","contestId":contest["contest_id"],"ballot":"regional",
    "tasks":data["linkedTasks"]["regional"],"rows":candidate})
write("intake-reconciliation.json",{"acceptedPresidential":{"stations":119,"units":len(pv),"alreadyPublishedVoteCells":357,
    "alreadyPublishedStatisticsCells":476}, "legislativeCandidate":{"stations":119,"voteCells":357,"statisticsCells":476,
    "matchedTownControls":6,"matchedDistrictControls":1,"pdfCsvDifferences":0,"localityCodeIsNotAssertedAsLegalCoverage":True},
    "mainAndActualPagesSameSha256":{f:sha(main/f) for f in paths}, "cecSourceSha256":{p.name:sha(p) for p in sorted(cec.glob("*.csv")) if p.stem in ("elbase","elprof","elctks")},
    "pdfSha256":{"president":pres["sha256"],"regional":reg["sha256"]},"newProductionData":0})
