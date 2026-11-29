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
        if url.scheme!="https" or url.hostname not in ("web.cec.gov.tw","www.kcg.gov.tw"):
            raise ValueError("electorate source is not official")
        ids={r["district_id"] for r in g["records"]}
        expected={k for k,d in ds.items() if d["type"]==office and d["county"]==county}
        if len(ids)!=len(g["records"]) or ids!=expected or ids&seen:
            raise ValueError("incomplete or duplicate electorate group "+county+" "+office)
        idx={"council":4,"township":7}[office]
        if sum(r["registered_voters"] for r in g["records"])!=g["total"] or registered[county][idx]!=g["total"]:
            raise ValueError("electorate group total mismatch "+county+" "+office)
        for r in g["records"]:
            did=r["district_id"]; n=r["registered_voters"]; d=contests[did]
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
            seen.add(did)
        groups.append({"county":county,"office":office,"districts":len(ids),"total":g["total"],"source":g["source_url"]})
    snapshot["provenance"]["districtElectorateSources"]={"path":str(SOURCE.relative_to(ROOT)),"groups":groups,"limitations":data["limitations"]}
    return touched
