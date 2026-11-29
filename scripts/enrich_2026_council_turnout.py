#!/usr/bin/env python3
"""Reapply independently reconciled provisional council turnout without changing votes."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/"sources/election-2026/results-staging/secondary-council-turnout-20261129.json"

def apply_secondary_council_turnout(snapshot, turnout):
    evidence=json.loads(SOURCE.read_text(encoding="utf-8"))
    if evidence["year"]!=snapshot["year"]:
        raise ValueError("wrong council turnout election")
    contests={c["contest_id"]:c for c in snapshot["contests"]}
    profiles={t["district_id"]:t for t in turnout}
    added=[]
    for r in evidence["records"]:
        did=r["district_id"]
        c=contests[did]
        t=profiles[did]
        candidates=[x for x in snapshot["candidacies"] if x["contest_id"]==did]
        votes={str(x["ballot_number"]):x["votes"] for x in candidates}
        n,b,v,i=(r[k] for k in ("registered_voters","ballots_cast","valid_votes","invalid_votes"))
        if c["election_id"]!="2026-council" or c.get("registered_voters")!=n or c.get("valid_votes")!=v or sum(votes.values())!=v or any(votes.get(k)!=value for k,value in r["checked_ballot_votes"].items()) or not 0<=v<=b<=n or b!=v+i:
            raise ValueError("secondary council turnout baseline mismatch "+did)
        if c.get("ballots_cast") is not None:
            if c["ballots_cast"]!=b or c.get("invalid_votes")!=i:
                raise ValueError("secondary council turnout conflicts with existing profile "+did)
            continue
        if c.get("invalid_votes") is not None or t.get("ballots_cast") not in (None,b) or t.get("invalid_votes") not in (None,i):
            raise ValueError("secondary council turnout conflicting partial profile "+did)
        c.update(ballots_cast=b,invalid_votes=i,turnout_source={"kind":evidence["status"],"url":evidence["source_url"],"retrievedOn":evidence["retrieved_on"],"pendingOfficialTable":True,"checkedCandidateCount":len(r["checked_ballot_votes"])})
        t.update(registered_voters=n,ballots_cast=b,valid_votes=v,invalid_votes=i,source_url=evidence["source_url"],source_date=evidence["retrieved_on"])
        added.append(did)
    snapshot["provenance"]["secondaryCouncilTurnout"]={k:evidence[k] for k in ("status","source_url","retrieved_on","limitations")}
    snapshot["provenance"]["secondaryCouncilTurnout"].update(path=str(SOURCE.relative_to(ROOT)),added=added)
    return added
