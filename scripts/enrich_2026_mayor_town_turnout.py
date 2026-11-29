"""Apply fully reconciled secondary mayor-town turnout, retaining source provenance."""
from pathlib import Path
import json
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/"sources/election-2026/results-staging/secondary-mayor-town-turnout-20261129.json"
FIELDS=("registered_voters","ballots_cast","valid_votes","invalid_votes")
def apply_secondary_mayor_town_turnout(snapshot,town_by):
    data=json.loads(SOURCE.read_text(encoding="utf-8"))
    if data["year"]!=snapshot["year"] or data["office"]!="mayor":
        raise ValueError("wrong mayor town source")
    profiles={(p["county"],p["town"]):p for p in snapshot["townProfiles"]}
    contests={d["contest_id"]:d for d in snapshot["contests"]}
    added=[]
    for g in data["groups"]:
        did=g["district_id"]; county=g["county"]
        if not g["source_url"].startswith("https://zh.wikipedia.org/wiki/2026"):
            raise ValueError("unexpected secondary source")
        county_contest=contests[did]
        live={str(t["name"]).replace("臺","台"):t for _,t in town_by[did]}
        if county_contest["county_name"]!=county or len(live)!=len(g["rows"]) or set(live)!={r["town"] for r in g["rows"]}:
            raise ValueError("county or town coverage mismatch "+did)
        if any(sum(r[k] for r in g["rows"])!=county_contest[k] for k in FIELDS):
            raise ValueError("county turnout reconciliation failed "+did)
        for r in g["rows"]:
            t=live[r["town"]]; n,b,v,i=(r[k] for k in FIELDS)
            ids=[cid for group in g["candidate_groups"] for cid in group]
            if set(ids)!=set(t["rows"]) or len(ids)!=len(set(ids)) or t["sent"]!=t["total"] or t["total"]<=0:
                raise ValueError("candidate or count coverage mismatch")
            if any(type(x) is not int or x<0 for x in (n,b,v,i)) or b!=v+i or b>n or sum(t["rows"].values())!=v:
                raise ValueError("town turnout reconciliation failed "+r["town"])
            if [sum(t["rows"][cid] for cid in group) for group in g["candidate_groups"]]!=r["group_votes"]:
                raise ValueError("candidate grouping mismatch "+r["town"])
            key=(county,r["town"]); prev=profiles.get(key)
            if prev and any(prev.get(k) is not None and prev[k]!=r[k] for k in FIELDS):
                raise ValueError("would overwrite verified town profile "+r["town"])
            if prev and all(prev.get(k) is not None for k in FIELDS):
                continue
            profile={"office":"mayor","county":county,"town":r["town"],**{k:r[k] for k in FIELDS},"source_url":g["source_url"],"source_date":data["retrieved_on"],"profile_status":data["status"],"pending_official_table":True}
            if prev:
                prev.update(profile)
            else:
                snapshot["townProfiles"].append(profile);profiles[key]=profile
            added.append(county+"|"+r["town"])
    snapshot["provenance"]["secondaryMayorTownTurnout"]={"path":str(SOURCE.relative_to(ROOT)),"status":data["status"],"limitations":data["limitations"],"added":added}
    return added
