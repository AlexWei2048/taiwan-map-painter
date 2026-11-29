"""Reconcile archived New Taipei official tables against the published snapshot.
Only fill missing electorate-gender fields; never change votes or winners.
"""
import copy
import hashlib
import json
from collections import Counter
from pathlib import Path
from guard_2026_snapshot import require_non_regression

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "sources/election-2026/results-staging/new-taipei-official-overview-20261130.json"
ASSET = ROOT / "assets/history-2026.json"
MANIFEST = ROOT / "assets/history-2026-availability.json"

def reconcile(old, source):
    if old["year"] != 2026 or source["year"] != 2026:
        raise ValueError("Unexpected year")
    new = copy.deepcopy(old)
    rows = source["contests"]
    if len(rows) != 15:
        raise ValueError("Expected 15 source contests")
    members = {}
    for c in old["candidacies"]:
        members.setdefault(c["contest_id"], []).append(c)
    targets = [c for c in new["contests"] if c["county_name"] in ("新北市",)]
    if len(targets) != 15:
        raise ValueError("Expected 15 New Taipei contests")
    checked, added = [], []
    matched = set()
    for r in rows:
        kind = r["kind"]
        possible = [c for c in targets if c["election_id"] == "2026-" + kind
                    and (kind != "council" or c["contest_id"].split(":")[-1].isdigit()
                         and int(c["contest_id"].split(":")[-1]) == r["district"])
                    and (kind != "township" or c["district_name"] in ("乌来区", "烏來區"))]
        if len(possible) != 1:
            raise ValueError("Nonunique contest match: " + str(r["district"]))
        c = possible[0]
        cid = c["contest_id"]
        if cid in matched:
            raise ValueError("Duplicate contest match " + cid)
        matched.add(cid)
        if r["male"] + r["female"] != r["registered_voters"] or r["valid_votes"] + r["invalid_votes"] != r["ballots_cast"]:
            raise ValueError("Source arithmetic error " + cid)
        for field in ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes"):
            if c.get(field) != r[field]:
                raise ValueError("Existing core statistic mismatch " + cid + " " + field)
        people = members[cid]
        winners = [p for p in people if p["elected_official"] is True]
        counts = Counter(p["gender"] for p in people)
        won = Counter(p["gender"] for p in winners)
        if (len(people), counts["男"], counts["女"], len(winners), won["男"], won["女"], sum(p["votes"] for p in people)) != (
            r["candidate_count"],r["candidate_male"],r["candidate_female"],r["elected_count"],r["elected_male"],r["elected_female"],r["valid_votes"]):
            raise ValueError("Candidate or winner reconciliation failed " + cid)
        fields = []
        for k, value in (("registered_voters_male", r["male"]), ("registered_voters_female", r["female"])):
            if c.get(k) is None:
                c[k] = value
                fields.append(k)
            elif c[k] != value:
                raise ValueError("Existing gender field mismatch " + cid + " " + k)
        checked.append(cid)
        if fields:
            added.append({"contest_id": cid, "fields_added": fields})
    require_non_regression(old,new)
    return new, {"year":2026,"source":str(SOURCE.relative_to(ROOT)),"checked":checked,"added":added,"added_fields":sum(len(r["fields_added"]) for r in added)}

TOWN_SOURCE = ROOT / "sources/election-2026/results-staging/new-taipei-town-electorate-gender-20261130.json"

def reconcile_towns(old, new, source, town_source, report):
    if town_source["year"] != 2026 or town_source["county"] != "新北市":
        raise ValueError("Unexpected town source identity")
    towns = town_source["towns"]
    groups = [
        ["淡水区","三芝区","石门区","八里区"],
        ["林口区","五股区","泰山区"], ["新庄区"], ["芦洲区","三重区"],
        ["板桥区"], ["中和区"], ["永和区"], ["树林区","莺歌区","土城区","三峡区"],
        ["新店区","深坑区","石碇区","坪林区","乌来区"],
        ["瑞芳区","平溪区","双溪区","贡寮区"], ["金山区","万里区","汐止区"]
    ]
    names = [n for group in groups for n in group]
    if len(towns) != 29 or set(names) != {t["town"] for t in towns}:
        raise ValueError("Town coverage mismatch")
    profiles = {}
    offices = {"mayor","council_regional","council_plains","council_mountain"}
    fields = ("registered_voters","male","female")
    for t in towns:
        if len(t["profiles"]) != 4 or {p["office"] for p in t["profiles"]} != offices:
            raise ValueError("Town office coverage mismatch")
        for p in t["profiles"]:
            if not all(isinstance(p[k],int) and p[k]>=0 for k in fields) or p["male"]+p["female"]!=p["registered_voters"]:
                raise ValueError("Town electorate arithmetic error")
            profiles[(t["town"],p["office"])]=p
    def compare(office, selected, target):
        for k in fields:
            if sum(profiles[(n,office)][k] for n in selected) != target[k]:
                raise ValueError("Town to contest reconciliation failed: "+office+" "+k)
    compare("mayor",names,next(r for r in source["contests"] if r["kind"]=="mayor"))
    for i,g in enumerate(groups,1):
        compare("council_regional",g,next(r for r in source["contests"] if r["kind"]=="council" and r["district"]==i))
    for office,i in (("council_plains",12),("council_mountain",13)):
        compare(office,names,next(r for r in source["contests"] if r["kind"]=="council" and r["district"]==i))
    by_town={p["town"]:p for p in new.get("townProfiles",[]) if p["county"]=="新北市" and p["office"]=="mayor"}
    added, absent = [], []
    for name in names:
        p=by_town.get(name)
        row=profiles[(name,"mayor")]
        if p is None:
            absent.append(name)
            continue
        if p["registered_voters"]!=row["registered_voters"]:
            raise ValueError("Published town electorate mismatch: "+name)
        ks=[]
        for k,value in (("registered_voters_male",row["male"]),("registered_voters_female",row["female"])):
            if p.get(k) is None:
                p[k]=value
                ks.append(k)
            elif p[k]!=value:
                raise ValueError("Existing town gender mismatch: "+name+" "+k)
        if ks:
            added.append({"town":name,"fields_added":ks})
    # Keep council electorate (not vote totals) in a separately identified provenance
    # record rather than mixing it into mayor-only townProfiles or candidate votes.
    archive={"path":str(TOWN_SOURCE.relative_to(ROOT)),"source_url":town_source["source_url"],
             "checked_towns":29,"checked_profiles":116,"council_profiles":87}
    key="newTaipeiTownElectorate20261130"
    if key in new["provenance"] and new["provenance"][key]!=archive:
        raise ValueError("Existing town provenance mismatch")
    new["provenance"][key]=archive
    report.update(town_profiles_verified=116, mayor_town_profiles_present=len(by_town),
                  mayor_town_profiles_absent=absent, mayor_town_added=added,
                  mayor_town_added_fields=sum(len(r["fields_added"]) for r in added),
                  council_town_profiles_archived=87)
    require_non_regression(old,new)

def main():
    raw = ASSET.read_bytes()
    old = json.loads(raw)
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    if hashlib.sha256(raw).hexdigest() != manifest["sha256"]:
        raise ValueError("Snapshot digest mismatch")
    source = json.loads(SOURCE.read_text(encoding="utf-8"))
    new, report = reconcile(old,source)
    if report["added"]:
        new["provenance"]["newTaipeiOfficialElectorate20261130"] = {
            "path":str(SOURCE.relative_to(ROOT)), "source_url":source["source_electorate"], "checked_contests":report["checked"]
        }
    if TOWN_SOURCE.exists():
        reconcile_towns(old,new,source,json.loads(TOWN_SOURCE.read_text(encoding="utf-8")),report)
    if new != old:
        require_non_regression(old,new)
        payload=(json.dumps(new,ensure_ascii=False,indent=2)+"\n").encode("utf-8")
        ASSET.write_bytes(payload)
        manifest["sha256"]=hashlib.sha256(payload).hexdigest()
        MANIFEST.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    report_path=ROOT/"reports/2026-new-taipei-overview-audit.json"
    report_path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(report,ensure_ascii=False))

if __name__ == "__main__":
    main()
