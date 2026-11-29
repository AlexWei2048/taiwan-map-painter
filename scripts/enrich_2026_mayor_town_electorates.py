"""Reconcile mayor town electorates against full county and per-town returns."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/"sources/election-2026/results-staging/official-mayor-town-electorates-20261129.json"
def apply_mayor_town_electorates(snapshot, town_by, official_registered, registered):
    data=json.loads(SOURCE.read_text(encoding="utf-8"))
    if data["year"]!=snapshot["year"] or data["office"]!="mayor":
        raise ValueError("invalid mayor town electorate source")
    known={(p["county"],p["town"]):p for p in snapshot["townProfiles"]}
    added=[]
    for g in data["groups"]:
        did="mayor:"+g["code"]
        live={key.split(":")[-1]:t for key,t in town_by[did]}
        ids={r["town_code"] for r in g["records"]}
        if len(ids)!=len(g["records"]) or ids!=set(live):
            raise ValueError("town electorate coverage mismatch "+did)
        n=sum(r["registered_voters"] for r in g["records"])
        reported = g.get("source_kind") == "reported_election_commission_electorate_pending_original"
        if reported and g["source_url"] != "https://www.matsu-news.gov.tw/news/article/246433":
            raise ValueError("unapproved reported electorate source")
        if reported and any("male" in r or "female" in r for r in g["records"]):
            raise ValueError("unexpected gender fields")
        gender_ok = reported or [n,sum(r["male"] for r in g["records"]),sum(r["female"] for r in g["records"])] == registered[g["county"]][1:4]
        if n!=g["total"] or n!=official_registered[did]["registered_voters"] or n!=registered[g["county"]][1] or not gender_ok:
            raise ValueError("town electorate county or gender totals mismatch "+did)
        for r in g["records"]:
            t=live[r["town_code"]]; town=str(t["name"]).replace("臺","台")
            v=sum(t["rows"].values()); n=r["registered_voters"]
            if type(n) is not int or (not reported and n!=r["male"]+r["female"]) or n<v or t["sent"]!=t["total"]:
                raise ValueError("town electorate invalid "+r["town_code"])
            key=(g["county"],town)
            if key in known:
                if known[key]["registered_voters"]!=n or known[key]["valid_votes"]!=v:
                    raise ValueError("town profile conflict "+r["town_code"])
                continue
            p={"office":"mayor","county":g["county"],"town":town,"registered_voters":n,"valid_votes":v,"ballots_cast":None,"invalid_votes":None,"profile_status":"registered_and_valid_only","source_url":g["source_url"],"source_date":g["source_date"],"source_date_type":g.get("source_date_type"),"retrieved_on":data["retrieved_on"],"registered_voters_male":r.get("male"),"registered_voters_female":r.get("female"),"source_kind":g.get("source_kind","official_pre_election_electorate_text_transcription")}
            snapshot["townProfiles"].append(p);known[key]=p;added.append(r["town_code"])
    snapshot["provenance"]["mayorTownElectorates"]={"path":str(SOURCE.relative_to(ROOT)),"limitations":data["limitations"],"added":added}
    return added
