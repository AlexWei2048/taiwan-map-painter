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
    snapshot["provenance"]["secondaryMayorTurnout"]={"path":str(SOURCE.relative_to(ROOT)),"status":source["status"],"districts":sorted(applied),"limitations":source["limitations"]}
    return applied
