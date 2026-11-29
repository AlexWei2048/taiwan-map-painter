#!/usr/bin/env python3
"""One-shot read-only import of Island War Room's CEC source. Never infer winners."""
import csv, json, subprocess, sys
from collections import defaultdict
from datetime import date, datetime
from pathlib import Path
from urllib.request import Request, urlopen
from audit_2026_official import load_directory, trusted_source
from build_2026_official_results import prepare, save, verify_publication, publication_day
import hashlib
from enrich_2026_turnout import apply_mayor_turnout
from guard_2026_snapshot import require_non_regression
from enrich_2026_three_county_electorates import apply_three_county_electorates
from enrich_2026_council_turnout import apply_secondary_council_turnout
from enrich_2026_district_electorates import apply_district_electorates
from enrich_2026_mayor_town_electorates import apply_mayor_town_electorates
from enrich_2026_mayor_town_turnout import apply_secondary_mayor_town_turnout, apply_unique_rounded_mayor_town_turnout

ROOT=Path(__file__).resolve().parents[1]
STAGING=ROOT/"sources/election-2026/results-staging"
URL="https://island-war-room-production.up.railway.app"
CEC="https://vote.cec.gov.tw/2026-local/zh-TW/"
BASE=STAGING/"war-room-cec-20261129.json"
OVERLAY=STAGING/"reconciled-war-room-new-taipei-20261129.json"
def read(path):
    return json.loads(path.read_text(encoding="utf-8"))
def fetch(path):
    req=Request(URL+path,headers={"User-Agent":"Island-Palette-Archive/1.0","Accept":"application/json"})
    with urlopen(req,timeout=45) as response:
        if response.status!=200: raise ValueError("HTTP "+str(response.status))
        return json.load(response)
def norm(s): return str(s).replace("臺","台")
def integer(v): return type(v) is int and v>=0
def stamp(s):
    t=datetime.fromisoformat(str(s).replace("Z","+00:00"))
    if not t.utcoffset() and t.tzinfo is None: raise ValueError("missing timezone")
    if not date(2026,11,28)<=t.date()<=publication_day(): raise ValueError("invalid count date")
    return t.date().isoformat()
def write_csv(path,rows,columns):
    with path.open("w",encoding="utf-8-sig",newline="") as f:
        writer=csv.DictWriter(f,fieldnames=columns);writer.writeheader();writer.writerows(rows)
def main():
    directory=load_directory()
    cs={c["id"]:c for c in directory["candidates"]}
    ds={d["id"]:d for d in directory["districts"]}
    base=read(BASE)
    old={d["district_id"]:d for d in base["districts"]}
    overlay={d["district_id"]:d for d in read(OVERLAY)["patches"]}
    prior_csv=ROOT/"assets/results-2026-provisional.csv"
    prior={}
    if prior_csv.exists():
        with prior_csv.open(encoding="utf-8-sig",newline="") as f:
            prior={r["candidate_id"]:r for r in csv.DictReader(f)}
    registered_source=read(ROOT/"sources/election-2026/official-registered-voters-20261124.json")
    def county_key(name):
        return name.translate(str.maketrans("臺縣園雲義東蓮門連蘭","台县园云义东莲门连兰"))
    registered={county_key(r[0]):r for r in registered_source["county_rows"]}
    if len(registered)!=22 or sum(r[1] for r in registered.values())!=19576028: raise ValueError("registered voter source does not reconcile")
    latest=fetch("/api/latest")
    towns=fetch("/api/mayor-towns?county=all")
    cec=latest["sources"]["cec"]["data"]
    if len(ds)!=447 or len(cs)!=2049 or set(old)!=set(ds) or set(cec)!=set(ds): raise ValueError("district or roster coverage mismatch")
    if towns["source"]!="cec" or towns["category"]!="mayor-town" or towns["configured"]!=368 or towns["validated"]!=368 or len(towns["data"])!=368: raise ValueError("town coverage mismatch")
    result=[]; turnout=[]; detail=[]; profiles=[]; conflicts=[]; unresolved=[]; town_issues=[]; registered_rows=[]; quota_audit=[]
    town_by=defaultdict(list)
    for key,t in towns["data"].items():
        did=t["parent_district"]
        if did not in ds or ds[did]["type"]!="mayor" or t["map_id"]!=key or not key.startswith("township:"+did.split(":")[1]+":"): raise ValueError("unexpected town "+key)
        town_by[did].append((key,t))
    for did,d in ds.items():
        p=cec[did]; previous=old[did]
        ids=set(d["candidateIds"])
        if set(p["rows"])!=ids or p.get("partial") or not integer(p.get("total")) or p["total"]<=0 or p["sent"]!=p["total"] or not all(integer(v) for v in p["rows"].values()): raise ValueError("incomplete count "+did)
        observed=stamp(p["as_of"])
        original={c["candidate_id"]:c for c in previous["candidates"]}
        if set(original)!=ids: raise ValueError("archive membership "+did)
        changes=[cid for cid in ids if p["rows"][cid]!=original[cid]["votes"]]
        if changes: conflicts.append({"district":did,"changed_candidates":sorted(changes)})
        marks=p.get("marks",{})
        if not set(marks)<=ids or any(m not in ("◎","●","-","－") for m in marks.values()): raise ValueError("unknown mark "+did)
        wins={cid for cid,m in marks.items() if m in ("◎","●")}
        mark_source="live_cec"
        if not p.get("marks_available") or len(wins)!=int(d.get("seats") or 1):
            if not changes and previous.get("official_marks_complete"):
                wins={cid for cid,c in original.items() if c["elected"] is True}
                mark_source="archived_cec"
            elif not changes and did in overlay and overlay[did]["official_mark_supplement"]:
                wins={c["candidate_id"] for c in overlay[did]["official_mark_supplement"] if c["elected"] is True}
                mark_source="new_taipei_official_table"
            elif not changes and all(cid in prior and prior[cid]["elected"] in ("0","1") and int(prior[cid]["votes"])==p["rows"][cid] and int(prior[cid]["number"])==int(cs[cid]["number"]) and trusted_source(prior[cid]["source_url"]) for cid in ids):
                wins={cid for cid in ids if prior[cid]["elected"]=="1"}
                mark_source="prior_verified_export"
            else: wins=None
        if wins is not None and len(wins)!=int(d.get("seats") or 1): raise ValueError("winner count "+did)
        if wins is None: unresolved.append(did)
        source=CEC+(previous.get("source_page") or "")
        if not trusted_source(source): raise ValueError("invalid source")
        valid=sum(p["rows"].values())
        for cid in sorted(ids):
            if int(cs[cid]["number"])!=original[cid]["number"]: raise ValueError("ballot mismatch "+cid)
            row_source=source if mark_source!="new_taipei_official_table" else read(OVERLAY)["supplement"]["sources"]["candidate_results"]
            row_date=observed
            if mark_source=="prior_verified_export":
                row_source=prior[cid]["source_url"]; row_date=prior[cid]["source_date"]
            result.append({"candidate_id":cid,"number":int(cs[cid]["number"]),"votes":p["rows"][cid],"elected":"" if wins is None else str(int(cid in wins)),"source_url":row_source,"source_date":row_date})
        info=overlay.get(did,{}).get("turnout",{}) if not changes else {}
        n=p.get("electorate")
        if n is not None and (not integer(n) or n<valid): raise ValueError("bad electorate "+did)
        turnout.append({"district_id":did,"registered_voters":info.get("registered_voters",n),"ballots_cast":info.get("ballots_cast"),"valid_votes":valid,"invalid_votes":info.get("invalid_votes"),"source_url":read(OVERLAY)["supplement"]["sources"]["turnout"] if info else source,"source_date":observed})
        if d["type"]=="mayor":
            official_n=registered[county_key(d["county"])][1]
            if official_n<valid or (n is not None and n!=official_n) or (info.get("registered_voters") is not None and info["registered_voters"]!=official_n): raise ValueError("mayor registered voters mismatch "+did)
            registered_rows.append({"district_id":did,"county":d["county"],"registered_voters":official_n,"valid_votes":valid,"source_url":registered_source["source_url"],"source_date":registered_source["announcement_date"]})
            group=town_by[did]; totals=defaultdict(int); local=[]; names=set()
            for key,t in group:
                if set(t["rows"])!=ids or t.get("partial") or not integer(t.get("total")) or t["total"]<=0 or t["sent"]!=t["total"] or not all(integer(v) for v in t["rows"].values()): raise ValueError("incomplete town "+key)
                town=norm(t["name"])
                if not town or town in names: raise ValueError("duplicate town "+key)
                names.add(town)
                code=did.split(":")[1]; gid=key.split(":")[-1]
                if len(gid)!=8 or not gid.isdigit() or not gid.startswith(code): raise ValueError("town code "+key)
                town_src=CEC+"TC/"+code+"00"+gid[-3:]+"0000000.html"
                day=stamp(t["as_of"])
                for cid,v in t["rows"].items():
                    totals[cid]+=v
                    local.append({"candidate_id":cid,"county":d["county"],"town":town,"votes":v,"source_url":town_src,"source_date":day})
            if dict(totals)==p["rows"]: detail.extend(local)
            else: town_issues.append({"district":did,"reason":"town totals do not match current county tally","differences":{cid:totals[cid]-p["rows"][cid] for cid in ids if totals[cid]!=p["rows"][cid]}})
        if did in overlay and not changes:
            for t in overlay[did]["town_returns"]:
                if d["type"]=="council":
                    for c in t["candidate_votes"]:
                        detail.append({"candidate_id":c["candidate_id"],"county":d["county"],"town":norm(t["town"]),"votes":c["votes"],"source_url":read(OVERLAY)["supplement"]["sources"]["town_returns"],"source_date":observed})
                elif d["type"]=="mayor" and not any(x["district"]==did for x in town_issues) and t.get("turnout"):
                    expected={c["candidate_id"]:c["votes"] for c in t["candidate_votes"]}
                    matches=[live for _,live in town_by[did] if live["rows"]==expected]
                    if len(matches)!=1: raise ValueError("New Taipei town profile match "+t["town"])
                    profiles.append({"county":d["county"],"town":norm(matches[0]["name"]),**t["turnout"],"source_url":read(OVERLAY)["supplement"]["sources"]["town_returns"],"source_date":observed})
    # Replay independently verified geographic identities on every import.
    # They are exact district totals, never a distribution across towns.
    council_overlay_audit={}
    by_candidate={r["candidate_id"]:r for r in result}
    detail_by_candidate=defaultdict(list)
    for row in detail:
        detail_by_candidate[row["candidate_id"]].append(row)
    seen_derived=set(); pre_election_extras=[]
    for audit_key,filename in (
        ("derived_single_town_council","single-town-council-derived-20261129.json"),
        ("derived_contained_town_council","council-subtown-and-changhua-20261129.json"),
    ):
        evidence=read(STAGING/filename)
        records=evidence["records"]
        if evidence["year"]!=2026 or len(records)!=evidence["district_count"] or sum(x["candidate_count"] for x in records)!=evidence["candidate_town_rows"]:
            raise ValueError("invalid council town evidence "+filename)
        for entry in records:
            did=entry["district_id"]; d=ds[did]; ids=set(entry["candidate_ids"])
            if did in seen_derived or d["type"]!="council" or d["county"]!=entry["county"] or ids!=set(d["candidateIds"]) or len(ids)!=entry["candidate_count"]:
                raise ValueError("council town roster mismatch "+did)
            seen_derived.add(did)
            if sum(by_candidate[cid]["votes"] for cid in ids)!=entry["valid_votes"]:
                raise ValueError("council town total changed; review evidence "+did)
            town=entry["town"]
            mayor_id="mayor:"+did.split(":")[1]
            if town not in {norm(t["name"]) for _,t in town_by[mayor_id]}:
                raise ValueError("unknown council town "+did)
            for cid in sorted(ids):
                row=by_candidate[cid]
                existing=detail_by_candidate[cid]
                if existing:
                    if len(existing)!=1 or existing[0]["town"]!=town or existing[0]["votes"]!=row["votes"]:
                        raise ValueError("conflicting council town evidence "+cid)
                    continue
                item={"candidate_id":cid,"county":d["county"],"town":town,"votes":row["votes"],"source_url":row["source_url"],"source_date":row["source_date"]}
                detail.append(item); detail_by_candidate[cid].append(item)
        council_overlay_audit[audit_key]={"source":str((STAGING/filename).relative_to(ROOT)),"districts":len(records),"rows":evidence["candidate_town_rows"]}
        if evidence.get("additional_electorate"):
            extra=evidence["additional_electorate"]; did=extra["district_id"]
            row=next(t for t in turnout if t["district_id"]==did)
            n=extra["registered_voters"]
            if did!="council:66000:15" or extra["source_url"]!="https://web.cec.gov.tw/tcec/article/66061" or not integer(n) or row["valid_votes"]!=extra["valid_votes"] or n<row["valid_votes"] or row["registered_voters"] not in (None,n) or (row["ballots_cast"] is not None and row["ballots_cast"]>n):
                raise ValueError("Taichung electorate evidence mismatch")
            pre_election_extras.append((did,n,extra["source_url"]))
    snapshot,report=prepare(directory,result,detail,turnout,"provisional",profiles)
    report.update(council_overlay_audit)
    snapshot["provenance"]["councilTownDerivations"]=council_overlay_audit
    for w in report["warnings"]:
        did=w.split(": review ")[0]
        if did in ds:
            d=ds[did]
            quota_audit.append({"district_id":did,"county":d["county"],"electorate":d.get("electorate"),"seats":d.get("seats"),"womenReserved":d.get("womenReserved"),"district_metadata":{k:v for k,v in d.items() if "women" in k.lower() or "quota" in k.lower()},"elected_women":sum(r["elected"]=="1" and cs[r["candidate_id"]].get("gender")=="女" for r in result if r["candidate_id"] in d["candidateIds"])})
    report["quota_review"]=quota_audit
    report["registered_voter_archive_count"]=len(registered_rows)
    report["registered_voter_source_date"]=registered_source["announcement_date"]
    # The official pre-election electorate notice is valid for this election,
    # but is not a post-election candidate result. Retain its own provenance.
    registered_by_id={r["district_id"]:r for r in registered_rows}
    for contest in snapshot["contests"]:
        v=registered_by_id.get(contest["contest_id"])
        if not v: continue
        old_n=contest.get("registered_voters")
        if old_n is not None and old_n!=v["registered_voters"]:
            raise ValueError("registered voter profile conflicts with verified pre-election notice")
        if contest.get("ballots_cast") is not None and contest["ballots_cast"]>v["registered_voters"]:
            raise ValueError("ballots exceed official electorate "+contest["contest_id"])
        contest["registered_voters"]=v["registered_voters"]
        contest["registered_voters_source"]={"url":v["source_url"],"sourceDate":v["source_date"],"kind":"official_pre_election_registered_voters"}
    snapshot["provenance"]["registeredVoterSource"]={"url":registered_source["source_url"],"sourceDate":registered_source["announcement_date"],"kind":"official_pre_election_registered_voters","districtCount":len(registered_rows)}
    if report["issues"]: raise ValueError(json.dumps(report["issues"],ensure_ascii=False))
    secondary=apply_mayor_turnout(snapshot,turnout,registered_by_id,old,cec)
    # Reconcile exact Taiwan Votes ballots_cast against the existing CEC baseline.
    report["secondary_mayor_turnout_districts"]=secondary
    report["derived_mayor_turnout"]=snapshot["provenance"].get("derivedMayorTurnout")
    report["additional_official_district_electorates"]=apply_district_electorates(snapshot,turnout,registered,ds,cec)
    for did,n,url in pre_election_extras:
        contest=next(d for d in snapshot["contests"] if d["contest_id"]==did)
        row=next(t for t in turnout if t["district_id"]==did)
        if contest.get("registered_voters") not in (None,n) or row.get("registered_voters") not in (None,n):
            raise ValueError("conflicting pre-election electorate "+did)
        if contest.get("registered_voters") is None:
            report["additional_official_district_electorates"].append(did)
        contest["registered_voters"]=n
        contest["registered_voters_source"]={"kind":"sole_contest_for_official_electorate_total","url":url,"sourceDate":"2026-11-27"}
        row.update(registered_voters=n,source_url=url,source_date="2026-11-27")
    # Include the final Kaohsiung release and Miaoli prepared tables.
    report["derived_district_electorates"]=snapshot["provenance"].get("derivedDistrictElectorates",[])
    # Taoyuan and Tainan official notices include both council and mayor-town electorates.
    report["additional_mayor_town_electorates"]=apply_mayor_town_electorates(snapshot,town_by,registered_by_id,registered)
    report["additional_secondary_mayor_town_turnout"]=apply_secondary_mayor_town_turnout(snapshot,town_by)
    report["additional_unique_rounded_mayor_town_turnout"]=apply_unique_rounded_mayor_town_turnout(snapshot,town_by)
    report["three_county_official_electorates"]=apply_three_county_electorates(snapshot,turnout,town_by,registered)
    report["mayor_town_complete_turnout_count"]=sum(all(p.get(k) is not None for k in ("registered_voters","ballots_cast","valid_votes","invalid_votes")) for p in snapshot["townProfiles"])
    report["mayor_town_registered_coverage"]=sum(p.get("registered_voters") is not None for p in snapshot["townProfiles"])
    report["additional_secondary_council_turnout"]=apply_secondary_council_turnout(snapshot,turnout)
    report["turnout_coverage"]={k:sum(d.get(k) is not None for d in snapshot["contests"]) for k in ("registered_voters","ballots_cast","valid_votes","invalid_votes")}
    report["mayor_complete_turnout_count"]=sum(all(d.get(k) is not None for k in ("registered_voters","ballots_cast","valid_votes","invalid_votes")) for d in snapshot["contests"] if d["election_id"]=="2026-mayor")

    report.update(war_room_server_time=latest["server_time"],town_pages=368,county_town_reconciliation_failures=town_issues,unresolved_mark_districts=unresolved,changed_counts_since_archive=conflicts,source_api=URL)
    # All candidate-level votes are published as a separate transparent CSV, not an official history asset.
    out=ROOT/"assets/results-2026-provisional.csv"
    display=[]
    for r in result:
        c=cs[r["candidate_id"]]; d=ds[c["districtId"]]
        display.append({**r,"office":d["type"],"county":d["county"],"district":d["name"],"candidate_name":c.get("nameOriginal") or c["name"],"party":c["party"]})
    write_csv(out,display,["office","county","district","candidate_name","party","candidate_id","number","votes","elected","source_url","source_date"])
    write_csv(STAGING/"war-room-live-town-votes.csv",detail,["candidate_id","county","town","votes","source_url","source_date"])
    write_csv(STAGING/"war-room-live-district-turnout.csv",turnout,["district_id","registered_voters","ballots_cast","valid_votes","invalid_votes","source_url","source_date"])
    write_csv(STAGING/"war-room-live-mayor-registered-voters.csv",registered_rows,["district_id","county","registered_voters","valid_votes","source_url","source_date"])
    save(report,STAGING/"war-room-live-import-audit.json")
    if report["readyToPublish"] and not conflicts and not town_issues and not report["warnings"]:
        manifest=ROOT/"assets/history-2026-availability.json"
        verify_publication(snapshot,report,"provisional",publication_day(),read(manifest))
        dest=ROOT/"assets/history-2026.json"
        if dest.exists():
            require_non_regression(read(dest),snapshot)
        save(snapshot,dest)
        save({"schemaVersion":1,"year":2026,"status":"published","resultStatus":"provisional","file":"assets/history-2026.json","sha256":hashlib.sha256(dest.read_bytes()).hexdigest(),"candidateCount":len(snapshot["candidacies"]),"districtCount":len(snapshot["contests"])},manifest)
        report["published"]=True
        save(report,STAGING/"war-room-live-import-audit.json")
    print(json.dumps({"candidates":len(result),"districts":len(ds),"town_rows":len(detail),"unresolved_marks":len(unresolved),"published":report["published"],"town_issues":town_issues,"changed_counts":len(conflicts)},ensure_ascii=False))
if __name__=="__main__": main()
