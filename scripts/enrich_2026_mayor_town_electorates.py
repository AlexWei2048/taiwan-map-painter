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
        partial = g.get("source_kind") == "official_station_electorate_partial_transcription"
        if partial and (g["code"]!="10002" or g["county"]!="宜兰县" or g["source_url"]!="https://web.cec.gov.tw/api/file/afd839fc-6d2f-492a-b69d-c88c20afbdf7.pdf" or g.get("coverage")!="partial" or g.get("station_range")!=[252,436] or ids!={f"10002{i:03d}" for i in range(60,121,10)}):
            raise ValueError("unexpected partial station group")
        if len(ids)!=len(g["records"]) or (not ids<=set(live) if partial else ids!=set(live)):
            raise ValueError("town electorate coverage mismatch "+did)
        n=sum(r["registered_voters"] for r in g["records"])
        reported = g.get("source_kind") == "reported_election_commission_electorate_pending_original"
        if reported and g["source_url"] != "https://www.matsu-news.gov.tw/news/article/246433":
            raise ValueError("unapproved reported electorate source")
        if reported and any("male" in r or "female" in r for r in g["records"]):
            raise ValueError("unexpected gender fields")
        gender_ok = reported or partial or [n,sum(r["male"] for r in g["records"]),sum(r["female"] for r in g["records"])] == registered[g["county"]][1:4]
        county_n=official_registered[did]["registered_voters"]
        if partial:
            stations=[s[0] for r in g["records"] for s in r["stations"]]
            if stations!=list(range(252,437)) or any("male" in r or "female" in r for r in g["records"]): raise ValueError("partial station coverage or gender")
        if n!=g["total"] or county_n!=registered[g["county"]][1] or (not 0<n<county_n if partial else n!=county_n) or not gender_ok:
            raise ValueError("town electorate county or gender totals mismatch "+did)
        for r in g["records"]:
            t=live[r["town_code"]]; town=str(t["name"]).replace("臺","台")
            v=sum(t["rows"].values()); n=r["registered_voters"]
            if partial and (str(t["name"]).replace("臺","台")!=r["town"] or len(r["stations"])!=t["total"] or any(type(s[1]) is not int or s[1]<0 for s in r["stations"]) or sum(s[1] for s in r["stations"])!=n):
                raise ValueError("partial town station proof mismatch "+r["town_code"])
            if type(n) is not int or (not (reported or partial) and n!=r["male"]+r["female"]) or n<v or t["sent"]!=t["total"]:
                raise ValueError("town electorate invalid "+r["town_code"])
            key=(g["county"],town)
            if key in known:
                if known[key]["registered_voters"]!=n or known[key]["valid_votes"]!=v:
                    raise ValueError("town profile conflict "+r["town_code"])
                continue
            p={"office":"mayor","county":g["county"],"town":town,"registered_voters":n,"valid_votes":v,"ballots_cast":None,"invalid_votes":None,"profile_status":"registered_and_valid_only","source_url":g["source_url"],"source_date":g["source_date"],"source_date_type":g.get("source_date_type"),"retrieved_on":data["retrieved_on"],"registered_voters_male":r.get("male"),"registered_voters_female":r.get("female"),"source_kind":g.get("source_kind","official_pre_election_electorate_text_transcription")}
            if partial: p["station_count"]=len(r["stations"]);p["station_first"]=r["stations"][0][0];p["station_last"]=r["stations"][-1][0]
            snapshot["townProfiles"].append(p);known[key]=p;added.append(r["town_code"])
    snapshot["provenance"]["mayorTownElectorates"]={"path":str(SOURCE.relative_to(ROOT)),"limitations":data["limitations"],"added":added}
    return added
