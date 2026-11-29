"""Restore verified archived Taipei/He-ping figures; reconcile official county totals.
County totals are not district-level figures unless one exact residual is determined.
"""
import copy
import hashlib
import json
from pathlib import Path
from guard_2026_snapshot import require_non_regression
from backfill_2026_hsinchu_miaoli_electorate import coverage,check
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/"sources/election-2026/results-staging"
CENTRAL=BASE/"central-county-electorate-reconciliation-20261130.json"
TAIPEI=BASE/"taipei-electorate-gender-20261129.json"
HEPING=BASE/"taichung-heping-electorate-gender-20261129.json"
ASSET=ROOT/"assets/history-2026.json"
MANIFEST=ROOT/"assets/history-2026-availability.json"
REPORT=ROOT/"reports/2026-electorate-gender-coverage-20261130.json"
KEYS=("registered_voters_male","registered_voters_female")

def reconcile(old,central,taipei,heping):
    assert old["year"]==central["year"]==taipei["year"]==2026
    assert len(central["rows"])==len({r[0] for r in central["rows"]})==22
    for off in (1,4):
        check([r[off:off+3] for r in central["rows"]],central["totals"][off-1:off+2])
    new=copy.deepcopy(old)
    byid={c["contest_id"]:c for c in new["contests"]}
    assert len(byid)==len(new["contests"])==447
    added=[]; rejected=[]; checked=[]
    def apply(p,r,label,url,method):
        if p is None or p.get("registered_voters")!=r[0] or r[0]!=sum(r[1:]) or min(r)<0:
            rejected.append({"record":label,"reason":"electorate mismatch or missing contest"})
            return
        if any(p.get(k) is not None and p[k]!=v for k,v in zip(KEYS,r[1:])):
            rejected.append({"record":label,"reason":"existing value differs"})
            return
        fields=[]
        for k,v in zip(KEYS,r[1:]):
            if p.get(k) is None:
                p[k]=v
                fields.append(k)
        if fields:
            added.append({"record":label,"fields_added":fields,"source_url":url,"method":method})
        checked.append(label)
    fields=("registered_voters","male","female")
    tr=taipei["council_contests"]
    assert len(tr)==len({r["contest_id"] for r in tr})==8
    check([[r[k] for k in fields] for r in tr],next(r[1:4] for r in central["rows"] if r[0]=="台北市"))
    for r in tr:
        cid=r["contest_id"]
        assert cid.startswith("council:63000:")
        apply(byid.get(cid),[r[k] for k in fields],cid,taipei["source_url"],"archived official district table")
    assert heping["contest_id"]=="township:66000:66000290"
    h=[heping[k] for k in fields]
    assert h==next(r[4:7] for r in central["rows"] if r[0]=="台中市")
    apply(byid.get(heping["contest_id"]),h,heping["contest_id"],heping["source"]["url"],"archived official sole district")
    county_checks=[]
    for county,*numbers in central["rows"]:
        for office,totals in (("council",numbers[:3]),("township",numbers[3:])):
            group=[p for p in new["contests"] if p["county_name"]==county and p["election_id"]=="2026-"+office]
            expected=totals[0]
            actual=sum(p.get("registered_voters") or 0 for p in group)
            result={"county":county,"office":office,"official_total":expected,"snapshot_total":actual,"contests":len(group)}
            if any(p.get("registered_voters") is None for p in group) or actual!=expected:
                result["status"]="total_mismatch"
            else:
                known=[p for p in group if all(type(p.get(k))==int for k in KEYS)]
                unknown=[p for p in group if p not in known]
                if any(min(p[k] for k in KEYS)<0 or sum(p[k] for k in KEYS)!=p["registered_voters"] for p in known):
                    result["status"]="existing_gender_invalid"
                else:
                    residual=[totals[i+1]-sum(p[k] for p in known) for i,k in enumerate(KEYS)]
                    if min(residual)<0 or sum(residual)!=sum(p["registered_voters"] for p in unknown):
                        result["status"]="gender_mismatch"
                    elif len(unknown)==1:
                        p=unknown[0]
                        apply(p,[p["registered_voters"],*residual],p["contest_id"],central["source_url"],"unique exact residual from official county total")
                        result["status"]="reconciled_single_residual"
                    elif not unknown:
                        result["status"]="matched"
                    else:
                        result["status"]="district_breakdown_needed"
            county_checks.append(result)
    key="centralElectorateCoverage20261130"
    if added:
        record={"path":str(CENTRAL.relative_to(ROOT)),"archived_sources":[str(TAIPEI.relative_to(ROOT)),str(HEPING.relative_to(ROOT))],"method":"exact district matching and unique county residual only; preserve differences"}
        if key in new["provenance"] and new["provenance"][key]!=record:
            raise ValueError("provenance conflict")
        new["provenance"][key]=record
    require_non_regression(old,new)
    return new,{"year":2026,"added":added,"added_fields":sum(len(r["fields_added"]) for r in added),"checked":checked,"rejected":rejected,"county_checks":county_checks,"coverage_before":coverage(old),"coverage_after":coverage(new),"coverage_scope":"Existing contests and mayor town profiles only."}

def main():
    raw=ASSET.read_bytes()
    manifest=json.loads(MANIFEST.read_text(encoding="utf-8"))
    assert hashlib.sha256(raw).hexdigest()==manifest["sha256"]
    old=json.loads(raw)
    new,report=reconcile(old,*[json.loads(p.read_text(encoding="utf-8")) for p in (CENTRAL,TAIPEI,HEPING)])
    if new!=old:
        payload=(json.dumps(new,ensure_ascii=False,indent=2)+"\n").encode()
        ASSET.write_bytes(payload)
        manifest["sha256"]=hashlib.sha256(payload).hexdigest()
        MANIFEST.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({k:v for k,v in report.items() if not k.startswith("coverage_")},ensure_ascii=False))

if __name__=="__main__":
    main()
