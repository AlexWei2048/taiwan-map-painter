"""Import reconciled 2026 council county electorates without changing any existing result."""
import copy, hashlib, json
from pathlib import Path
from guard_2026_snapshot import require_non_regression
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/"sources/election-2026/results-staging/council-county-electorate-reconciled-20261130.json"
ASSET=ROOT/"assets/history-2026.json"
MANIFEST=ROOT/"assets/history-2026-availability.json"
REPORT=ROOT/"reports/2026-council-county-electorate-audit-20261130.json"
def main():
    raw=ASSET.read_bytes()
    manifest=json.loads(MANIFEST.read_text(encoding="utf-8"))
    assert hashlib.sha256(raw).hexdigest()==manifest["sha256"]
    old=json.loads(raw)
    new=copy.deepcopy(old)
    src=json.loads(SOURCE.read_text(encoding="utf-8"))
    assert old["year"]==src["year"]==2026
    all_c=[c for c in old["contests"] if c["election_id"]=="2026-council"]
    assert len(all_c)==221 and len(src["records"])==22
    added=[]
    for r in src["records"]:
        cs=[c for c in all_c if c["county_name"]==r["county"]]
        assert cs and len({c["county_id"] for c in cs})==1
        assert r["registered_voters"]==r["male"]+r["female"]==sum(c["registered_voters"] for c in cs)
        known=[c for c in cs if c.get("registered_voters_male") is not None and c.get("registered_voters_female") is not None]
        assert sum(c["registered_voters_male"] for c in known)<=r["male"]
        assert sum(c["registered_voters_female"] for c in known)<=r["female"]
        if len(known)==len(cs):
            assert sum(c["registered_voters_male"] for c in known)==r["male"]
            assert sum(c["registered_voters_female"] for c in known)==r["female"]
        p={k:r[k] for k in ("county","office","registered_voters","male","female","source_url")}
        p.update(county_id=cs[0]["county_id"],contest_count=len(cs),source_date="2026-11-30")
        existing=[x for x in new["countyElectorateProfiles"] if x["office"]=="council" and x["county_id"]==p["county_id"]]
        if existing:
            assert len(existing)==1 and all(existing[0][k]==p[k] for k in ("registered_voters","male","female","contest_count"))
        else:
            new["countyElectorateProfiles"].append(p)
            added.append(p["county"])
    council=[p for p in new["countyElectorateProfiles"] if p["office"]=="council"]
    assert len(council)==22 and len({p["county_id"] for p in council})==22
    assert sum(p["registered_voters"] for p in council)==19532986
    new["provenance"]["councilCountyElectorateReconciled20261130"]={"path":str(SOURCE.relative_to(ROOT)),"method":src["method"],"national_note":src["national_note"]}
    require_non_regression(old,new)
    for key in ("contests","candidacies","rows","townProfiles"):
        assert old[key]==new[key]
    if old!=new:
        payload=(json.dumps(new,ensure_ascii=False,indent=2)+"\n").encode()
        ASSET.write_bytes(payload)
        manifest["sha256"]=hashlib.sha256(payload).hexdigest()
        MANIFEST.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    report={"year":2026,"added_counties":added,"coverage":len(council),"district_count":len(all_c),"national_registered_voters":sum(p["registered_voters"] for p in council),"national_male":sum(p["male"] for p in council),"national_female":sum(p["female"] for p in council),"snapshot_sha256":manifest["sha256"],"source":str(SOURCE.relative_to(ROOT)),"candidate_and_contest_data_unchanged":True}
    REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps(report,ensure_ascii=False))
if __name__=="__main__":
    main()
