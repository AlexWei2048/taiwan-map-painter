"""Reject lossy re-imports of the published 2026 snapshot.

Never silently replace independently verified backfills. Explicit corrections
must be reviewed separately, with their source evidence.
"""
FIELDS=("registered_voters","ballots_cast","valid_votes","invalid_votes")

def require_non_regression(previous, proposed):
    def indexed(rows, key):
        out={}
        for row in rows:
            k=key(row)
            if k in out:
                raise ValueError("duplicate record: "+str(k))
            out[k]=row
        return out
    def check(section,key,fields=None):
        old=indexed(previous.get(section,[]),key)
        new=indexed(proposed.get(section,[]),key)
        for k,row in old.items():
            if k not in new:
                raise ValueError("published "+section+" record would disappear: "+str(k))
            other=new[k]
            for f in (fields if fields is not None else row.keys()):
                if row.get(f) is not None and other.get(f)!=row[f]:
                    raise ValueError("published "+section+" field would change: "+str(k)+" "+f)
    check("contests",lambda r:r["contest_id"])
    check("candidacies",lambda r:r["candidate_id"])
    check("rows",lambda r:(r["candidateId"],r["level"],r.get("town","")))
    check("townProfiles",lambda r:(r["county"],r["town"],r["office"]))
    check("countyElectorateProfiles",lambda r:(r["county_id"],r["office"]))
    missing=set(previous.get("provenance",{}))-set(proposed.get("provenance",{}))
    if missing:
        raise ValueError("published provenance would disappear: "+", ".join(sorted(missing)))
