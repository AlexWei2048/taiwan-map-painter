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


ROUNDED_SOURCE=ROOT/"sources/election-2026/results-staging/secondary-mayor-town-rounded-rates-20261129.json"
def apply_unique_rounded_mayor_town_turnout(snapshot,town_by):
    """Only uniquely determined integer counts; never choose among multiple values."""
    data=json.loads(ROUNDED_SOURCE.read_text(encoding="utf-8"))
    if data["year"]!=snapshot["year"] or data["office"]!="mayor":
        raise ValueError("wrong rounded rate source")
    profiles={(p["county"],p["town"]):p for p in snapshot["townProfiles"]}
    contests={d["contest_id"]:d for d in snapshot["contests"]}
    added=[]; audit=[]
    for g in data["groups"]:
        did=g["district_id"]; county=g["county"]; rates=g["rate_hundredths_percent"]
        if not g["source_url"].startswith("https://www.opendata.vip/tool/election2026/"):
            raise ValueError("unapproved rounded rate source")
        c=contests[did]
        if c["county_name"]!=county or [c.get(k) for k in FIELDS]!=g["county_totals"]:
            raise ValueError("rounded rate county totals mismatch "+did)
        live={str(t["name"]).replace("臺","台"):t for _,t in town_by[did]}
        if set(live)!=set(rates) or len(live)!=len(town_by[did]):
            raise ValueError("rounded rate town coverage mismatch "+did)
        if sum(t["total"] for t in live.values())!=g["stations"] or any(t["total"]<=0 or t["sent"]!=t["total"] for t in live.values()):
            raise ValueError("rounded rate incomplete count "+did)
        bounds={}
        for town,t in live.items():
            p=profiles[(county,town)]; n=p["registered_voters"]; v=p["valid_votes"]; r=rates[town]
            if type(n) is not int or n<=0 or type(v) is not int or v<0 or v!=sum(t["rows"].values()) or type(r) is not int or not 0<=r<=10000:
                raise ValueError("rounded rate bad profile "+town)
            # Inclusive endpoints allow either convention for exact half ties.
            lo=max(v,((2*r-1)*n+19999)//20000)
            hi=min(n,((2*r+1)*n)//20000)
            if p.get("ballots_cast") is not None:
                b=p["ballots_cast"]
                if not lo<=b<=hi or p["invalid_votes"]!=b-v:
                    raise ValueError("rounded rate conflicts with known profile "+town)
                lo=hi=b
            if lo>hi:
                raise ValueError("no possible rounded rate count "+town)
            bounds[town]=(lo,hi)
        if sum(profiles[(county,t)]["registered_voters"] for t in live)!=c["registered_voters"] or sum(profiles[(county,t)]["valid_votes"] for t in live)!=c["valid_votes"]:
            raise ValueError("rounded rate profile sum mismatch "+did)
        total=c["ballots_cast"]
        lower=sum(lo for lo,hi in bounds.values()); upper=sum(hi for lo,hi in bounds.values())
        if not lower<=total<=upper:
            raise ValueError("rounded rate group infeasible "+did)
        unique=0
        for town,(lo,hi) in bounds.items():
            lo2=max(lo,total-(upper-hi)); hi2=min(hi,total-(lower-lo))
            if lo2!=hi2: continue
            unique+=1
            p=profiles[(county,town)]
            if p.get("ballots_cast") is not None: continue
            if p.get("invalid_votes") is not None and p["invalid_votes"]!=lo2-p["valid_votes"]:
                raise ValueError("rounded rate invalid votes conflict "+town)
            p.update(ballots_cast=lo2,invalid_votes=lo2-p["valid_votes"],
                     profile_status=data["status"],pending_official_table=True,
                     turnout_source_url=g["source_url"],turnout_source_date=data["retrieved_on"],
                     reported_turnout_hundredths_percent=rates[town],
                     turnout_method="unique_integer_with_conservative_rounding_bounds_and_county_total")
            added.append(county+"|"+town)
        audit.append({"district_id":did,"towns":len(live),"unique":unique,"ambiguous":len(live)-unique,"county_possible_ballots":[lower,upper]})
    snapshot["provenance"]["uniqueRoundedMayorTownTurnout"]={"path":str(ROUNDED_SOURCE.relative_to(ROOT)),"status":data["status"],"limitations":data["limitations"],"added":added,"groups":audit}
    return added
