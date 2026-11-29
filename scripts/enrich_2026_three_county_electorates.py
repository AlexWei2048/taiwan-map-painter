"""Replay official pre-election electorates of Keelung, Taichung and Hualien."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/"sources/election-2026/results-staging/official-electorates-keelung-taichung-hualien-20261129.json"

def apply_three_county_electorates(snapshot, turnout, town_by, registered):
    evidence=json.loads(SOURCE.read_text(encoding="utf-8"))
    if evidence["year"]!=snapshot["year"]:
        raise ValueError("wrong electorate year")
    contests={c["contest_id"]:c for c in snapshot["contests"]}
    rows={r["district_id"]:r for r in turnout}
    profiles={(p["county"],p["town"]):p for p in snapshot["townProfiles"]}
    def sums(records):
        return [sum(r[k] for r in records) for k in ("registered_voters","male","female")]
    added=[]; confirmed=[]; townAdded=[]; townConfirmed=[]
    for g in evidence["groups"]:
        county=g["county"]; code=g["code"]
        if not g["source_url"].startswith("https://web.cec.gov.tw/api/file/"):
            raise ValueError("nonofficial source")
        for office,idx in (("council",4),("township",7)):
            ds=[r for r in g["district_records"] if r["district_id"].startswith(office+":")]
            if not ds:
                continue
            expected={c["contest_id"] for c in contests.values() if c["county_name"]==county and c["election_id"]=="2026-"+office}
            if len(ds)!=len(expected) or {r["district_id"] for r in ds}!=expected or sums(ds)!=registered[county][idx:idx+3]:
                raise ValueError("district coverage or total mismatch "+county+" "+office)
            for r in ds:
                did=r["district_id"]; c=contests[did]; n=r["registered_voters"]
                if n!=r["male"]+r["female"] or n<c["valid_votes"] or c.get("registered_voters") not in (None,n) or (c.get("ballots_cast") is not None and c["ballots_cast"]>n) or rows[did].get("registered_voters") not in (None,n):
                    raise ValueError("district electorate mismatch "+did)
                (added if c.get("registered_voters") is None else confirmed).append(did)
                c["registered_voters"]=n;rows[did]["registered_voters"]=n
                c["registered_voters_source"]={"kind":"official_pre_election_electorate_announcement","url":g["source_url"],"sourceDate":g["source_date"],"retrievedOn":evidence["retrieved_on"],"page":g["district_page"] if office=="council" else g["town_page"],"male":r["male"],"female":r["female"]}
        did="mayor:"+code
        live={str(t["name"]).replace("臺","台"):t for _,t in town_by[did]}
        if len(live)!=len(g["town_records"]) or set(live)!={r["town"] for r in g["town_records"]} or sums(g["town_records"])!=registered[county][1:4] or sum(sum(t["rows"].values()) for t in live.values())!=contests[did]["valid_votes"]:
            raise ValueError("mayor town coverage or county total mismatch "+county)
        for r in g["town_records"]:
            town=r["town"]; n=r["registered_voters"]; t=live[town]; v=sum(t["rows"].values())
            if n!=r["male"]+r["female"] or v>n or t["total"]<=0 or t["sent"]!=t["total"]:
                raise ValueError("bad town electorate "+town)
            p=profiles.get((county,town))
            source={"kind":"official_pre_election_electorate_announcement","url":g["source_url"],"sourceDate":g["source_date"],"retrievedOn":evidence["retrieved_on"],"page":g["town_page"]}
            if p:
                if p["registered_voters"]!=n or p["valid_votes"]!=v or (p.get("ballots_cast") is not None and p["ballots_cast"]>n):
                    raise ValueError("existing town mismatch "+town)
                townConfirmed.append(county+"|"+town)
            else:
                p={"office":"mayor","county":county,"town":town,"registered_voters":n,"valid_votes":v,"ballots_cast":None,"invalid_votes":None,"profile_status":"registered_and_valid_only","source_url":g["source_url"],"source_date":g["source_date"],"retrieved_on":evidence["retrieved_on"]}
                snapshot["townProfiles"].append(p);profiles[(county,town)]=p
                townAdded.append(county+"|"+town)
            p.update(registered_voters_male=r["male"],registered_voters_female=r["female"],registered_voters_source=source)
    result={"path":str(SOURCE.relative_to(ROOT)),"limitations":evidence["limitations"],"added":added,"confirmed":confirmed,"townAdded":townAdded,"townConfirmed":townConfirmed}
    snapshot["provenance"]["threeCountyOfficialElectorates"]=result
    return result
