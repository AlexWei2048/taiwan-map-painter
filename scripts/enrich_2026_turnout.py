"""Enrich provisional 2026 mayor turnout with reconciled secondary CEC relay records."""
from pathlib import Path
import json
from urllib.parse import urlsplit

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/"sources/election-2026/results-staging/mayor-turnout-secondary-20261129.json"
FIELDS=("registered_voters","ballots_cast","valid_votes","invalid_votes")

def apply_mayor_turnout(snapshot, turnout, official_registered, archived_districts, current_districts):
    source=json.loads(SOURCE.read_text(encoding="utf-8"))
    if source["year"]!=2026 or source["office"]!="mayor" or snapshot["year"]!=2026:
        raise ValueError("wrong turnout overlay year")
    contests={d["contest_id"]:d for d in snapshot["contests"]}
    rows={r["district_id"]:r for r in turnout}
    seen=set()
    applied=[]
    for r in source["records"]:
        did=r["district_id"]
        if did in seen or did not in contests or not did.startswith("mayor:"):
            raise ValueError("unknown or duplicate turnout overlay "+did)
        seen.add(did)
        d=contests[did]; old=archived_districts[did]; live=current_districts[did]
        if any(type(r[k]) is not int or r[k]<0 for k in FIELDS):
            raise ValueError("invalid turnout field "+did)
        n,b,v,i=(r[k] for k in FIELDS)
        if n!=official_registered[did]["registered_voters"] or n!=d["registered_voters"] or v!=d["valid_votes"] or v!=old["valid_votes"] or v!=sum(live["rows"].values()) or b!=v+i or b>n:
            raise ValueError("turnout overlay does not reconcile "+did)
        if live["sent"]!=live["total"] or live["total"]<=0:
            raise ValueError("incomplete live count "+did)
        if r["total_stations"] is not None and (r["reported_stations"]!=r["total_stations"] or r["total_stations"]!=old["total"] or r["total_stations"]!=live["total"]):
            raise ValueError("station count mismatch "+did)
        url=urlsplit(r["source_url"])
        if url.scheme!="https" or not ((url.hostname=="www.opendata.vip" and url.path.startswith("/tool/election2026")) or url.hostname in ("taiwanvotes.tw","www.taiwanvotes.tw")):
            raise ValueError("unexpected secondary source "+did)
        if any(d.get(k) is not None and d[k]!=r[k] for k in FIELDS):
            raise ValueError("would replace previously sourced turnout "+did)
        if d.get("ballots_cast") is not None and d.get("invalid_votes") is not None:
            continue
        for k in FIELDS:
            d[k]=r[k]
            rows[did][k]=r[k]
        d["turnout_source"]={"kind":"secondary_cec_republication_cross_checked","url":r["source_url"],"retrievedOn":r["retrieved_on"],"verifiedAgainst":["official_registered_voters","war_room_complete_valid_votes"],"pendingOfficialTable":True,"invalidVotesMethod":r.get("invalid_votes_method","published_count")}
        rows[did]["source_url"]=r["source_url"]
        rows[did]["source_date"]=r["retrieved_on"]
        applied.append(did)
    residual=source.get("aggregate_reconciliation")
    if residual:
        did=residual["target_district_id"]
        mayors={k:v for k,v in contests.items() if k.startswith("mayor:")}
        other=[v for k,v in mayors.items() if k!=did]
        if len(mayors)!=22 or did in seen or len(other)!=21 or any(type(v.get("ballots_cast")) is not int for v in other):
            raise ValueError("residual requires exactly one unfilled mayor turnout")
        if sum(v["registered_voters"] for v in mayors.values())!=residual["aggregate_registered_voters"]:
            raise ValueError("aggregate electorate mismatch")
        if any(current_districts[k]["sent"]!=current_districts[k]["total"] for k in mayors) or sum(current_districts[k]["total"] for k in mayors)!=residual["total_stations"] or residual["reported_stations"]!=residual["total_stations"]:
            raise ValueError("aggregate stations mismatch")
        d=mayors[did]
        b=residual["aggregate_ballots_cast"]-sum(v["ballots_cast"] for v in other)
        v=d["valid_votes"]; n=d["registered_voters"]
        if not 0<=v<=b<=n or round(100*b/n,2)!=residual["reported_target_turnout_pct"]:
            raise ValueError("residual turnout fails independent rate check")
        if v!=sum(current_districts[did]["rows"].values()):
            raise ValueError("residual valid votes mismatch")
        if d.get("ballots_cast") is not None and d["ballots_cast"]!=b or d.get("invalid_votes") is not None and d["invalid_votes"]!=b-v:
            raise ValueError("residual conflicts with previously verified profile")
        if d.get("ballots_cast") is None or d.get("invalid_votes") is None:
            d.update(ballots_cast=b,invalid_votes=b-v)
            rows[did].update(registered_voters=n,ballots_cast=b,valid_votes=v,invalid_votes=b-v,source_url=residual["source_url"],source_date=residual["retrieved_on"])
            d["turnout_source"]={"kind":"derived_aggregate_residual_pending_direct_confirmation","url":residual["source_url"],"rateCrosscheckUrl":residual["rate_crosscheck_url"],"retrievedOn":residual["retrieved_on"],"aggregateBallotsCast":residual["aggregate_ballots_cast"],"other21BallotsCast":sum(x["ballots_cast"] for x in other),"pendingOfficialTable":True}
        snapshot["provenance"]["derivedMayorTurnout"]={"district":did,"ballots_cast":b,"invalid_votes":b-v,**residual}
    snapshot["provenance"]["secondaryMayorTurnout"]={"path":str(SOURCE.relative_to(ROOT)),"status":source["status"],"districts":sorted(applied),"limitations":source["limitations"]}
    return applied
