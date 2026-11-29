"""Apply source-backed district electorates without replacing any known value."""
from pathlib import Path
import json
from urllib.parse import urlsplit
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/"sources/election-2026/results-staging/official-district-electorates-20261129.json"
def apply_district_electorates(snapshot,turnout,registered,ds,cec):
    data=json.loads(SOURCE.read_text(encoding="utf-8"))
    if data["year"]!=snapshot["year"] or data["year"]!=2026:
        raise ValueError("wrong electorate overlay year")
    contests={d["contest_id"]:d for d in snapshot["contests"]}
    rows={r["district_id"]:r for r in turnout}
    touched=[]; seen=set(); groups=[]
    for g in data["groups"]:
        office=g["office"]; county=g["county"]
        url=urlsplit(g["source_url"])
        reported = g.get("source_kind") == "reported_election_commission_electorate_pending_original"
        reported_urls = ("https://www.matsu-news.gov.tw/news/article/246433", "https://www.fclnews.com/240228/")
        if url.scheme!="https" or (g["source_url"] not in reported_urls if reported else (url.hostname not in ("web.cec.gov.tw","www.kcg.gov.tw","w3fs.tainan.gov.tw") and not (g["county"]=="彰化县" and g["office"]=="council" and g["source_url"]=="https://www.chcg.gov.tw/TSO/getFile.aspx?did=441880&dir=xianxi&file=2&file_id=588505&type=1"))):
            raise ValueError("electorate source is not official")
        ids={r["district_id"] for r in g["records"]}
        expected={k for k,d in ds.items() if d["type"]==office and d["county"]==county}
        partial = g.get("source_kind") == "official_station_electorate_partial_transcription"
        if partial and (g["code"]!="10002" or county!="宜兰县" or office!="township" or g["source_url"]!="https://web.cec.gov.tw/api/file/afd839fc-6d2f-492a-b69d-c88c20afbdf7.pdf" or g.get("station_range")!=[252,436] or ids!={f"township:10002:10002{i:03d}" for i in range(60,121,10)}): raise ValueError("unexpected partial district group")
        if len(ids)!=len(g["records"]) or (not ids<=expected if partial else ids!=expected) or ids&seen:
            raise ValueError("incomplete or duplicate electorate group "+county+" "+office)
        idx={"council":4,"township":7}[office]
        if partial and [s[0] for r in g["records"] for s in r["stations"]]!=list(range(252,437)): raise ValueError("partial station range mismatch")
        if sum(r["registered_voters"] for r in g["records"])!=g["total"] or (not 0<g["total"]<registered[county][idx] if partial else registered[county][idx]!=g["total"]):
            raise ValueError("electorate group total mismatch "+county+" "+office)
        for r in g["records"]:
            did=r["district_id"]; n=r["registered_voters"]; d=contests[did]
            if partial and (len(r["stations"])!=cec[did]["total"] or cec[did]["sent"]!=cec[did]["total"] or any(type(s[1]) is not int or s[1]<0 for s in r["stations"]) or sum(s[1] for s in r["stations"])!=n): raise ValueError("partial district station proof mismatch "+did)
            if type(n) is not int or n<sum(cec[did]["rows"].values()) or d["valid_votes"]!=sum(cec[did]["rows"].values()):
                raise ValueError("electorate incompatible with votes "+did)
            if d.get("registered_voters") not in (None,n) or rows[did].get("registered_voters") not in (None,n):
                raise ValueError("conflicting electorate "+did)
            if d.get("ballots_cast") is not None and d["ballots_cast"]>n:
                raise ValueError("ballots exceed electorate "+did)
            if d.get("registered_voters") is None:
                d["registered_voters"]=n; rows[did]["registered_voters"]=n
                touched.append(did)
            d["registered_voters_source"]={"kind":g.get("source_kind",data["status"]),"url":g["source_url"],"sourceDate":g["source_date"],"sourceDateType":g.get("source_date_type"),"retrievedOn":data["retrieved_on"]}
            if partial: d["registered_voters_source"].update({"stationCount":len(r["stations"]),"stationFirst":r["stations"][0][0],"stationLast":r["stations"][-1][0],"coverage":"partial_county"})
            seen.add(did)
        groups.append({"county":county,"office":office,"districts":len(ids),"total":g["total"],"source":g["source_url"]})
    derived=[]
    for g in data.get("derived_groups",[]):
        ids={k for k,d in ds.items() if d["type"]==g["office"] and d["county"]==g["county"]}
        target=g["target"]
        if target not in ids or ids&seen or g["office"]!="township":
            raise ValueError("invalid derived electorate group")
        others=ids-{target}
        if g["method"]=="sole_contest_county_total" and others or g["method"]=="unique_residual" and not others:
            raise ValueError("wrong residual method")
        if any(type(contests[k].get("registered_voters")) is not int or contests[k]["registered_voters"]!=cec[k].get("electorate") for k in others):
            raise ValueError("missing independently verified electorate for residual")
        total=registered[g["county"]][7]
        n=total-sum(contests[k]["registered_voters"] for k in others)
        d=contests[target]
        if n<sum(cec[target]["rows"].values()) or d.get("registered_voters") not in (None,n) or d.get("ballots_cast") is not None and d["ballots_cast"]>n:
            raise ValueError("residual fails electorate bounds")
        if d.get("registered_voters") is None:
            d["registered_voters"]=n; rows[target]["registered_voters"]=n
            touched.append(target)
        source=data["derived_group_source"]
        proof={"kind":g["method"],"url":source["url"],"sourceDate":source["source_date"],"countyTotal":total,"otherDistrictElectorates":{k:contests[k]["registered_voters"] for k in sorted(others)},"pendingDirectTable":bool(others)}
        d["registered_voters_source"]=proof
        derived.append({"district_id":target,"registered_voters":n,**proof})
    snapshot["provenance"]["derivedDistrictElectorates"]=derived
    snapshot["provenance"]["districtElectorateSources"]={"path":str(SOURCE.relative_to(ROOT)),"groups":groups,"limitations":data["limitations"]}
    return touched
