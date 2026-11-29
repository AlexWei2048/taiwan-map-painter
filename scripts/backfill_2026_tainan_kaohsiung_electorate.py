"""Reconcile 2026 Tainan and Kaohsiung official electorate counts."""
import copy
import hashlib
import json
from pathlib import Path
from guard_2026_snapshot import require_non_regression
from backfill_2026_hsinchu_miaoli_electorate import coverage, check
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/"sources/election-2026/results-staging/tainan-kaohsiung-electorate-20261130.json"
ASSET=ROOT/"assets/history-2026.json"
MANIFEST=ROOT/"assets/history-2026-availability.json"
REPORT=ROOT/"reports/2026-tainan-kaohsiung-electorate-audit-20261130.json"
KEYS=("registered_voters_male","registered_voters_female")
def reconcile(old,src):
    assert old["year"]==src["year"]==2026
    new=copy.deepcopy(old)
    added=[]; verified=[]; unresolved=[]
    def apply(matches,row,label,url,digest):
        if len(matches)!=1:
            unresolved.append({"record":label,"reason":"nonunique match","matches":len(matches)})
            return
        p=matches[0]
        if p.get("registered_voters")!=row[0] or row[0]!=sum(row[1:]):
            unresolved.append({"record":label,"reason":"registered total differs","snapshot":p.get("registered_voters"),"source":row[0]})
            return
        if any(p.get(k) is not None and p[k]!=v for k,v in zip(KEYS,row[1:])):
            unresolved.append({"record":label,"reason":"existing gender field differs"})
            return
        verified.append(label)
        fields=[]
        for k,v in zip(KEYS,row[1:]):
            if p.get(k) is None:
                p[k]=v
                fields.append(k)
        if fields:
            added.append({"record":label,"fields_added":fields,"source_url":url,"source_sha256":digest})
    for d in src["counties"]:
        county=d["county"]
        rows=d["council"]
        assert [r[0] for r in rows]==list(range(1,14 if county=="台南市" else 16))
        check([r[1:] for r in rows],d["council_total"])
        for num,*r in rows:
            apply([p for p in new["contests"] if p["county_name"]==county and p["election_id"]=="2026-council" and p["contest_id"].split(":")[-1].isdigit() and int(p["contest_id"].split(":")[-1])==num],r,"council:"+county+":"+str(num),d["council_source"],d["council_sha256"])
        if d["township"]:
            assert len(d["township"])==len({r[0] for r in d["township"]})==3
            check([r[1:] for r in d["township"]],d["township_total"])
            for name,*r in d["township"]:
                apply([p for p in new["contests"] if p["county_name"]==county and p["election_id"]=="2026-township" and p["district_name"]==name],r,"township:"+county+":"+name,d["township_source"],d["township_sha256"])
    if added:
        new["provenance"]["tainanKaohsiungElectorate20261130"]={"path":str(SOURCE.relative_to(ROOT)),"method":"official PDF exact district/office/registered total match; null fields only"}
    require_non_regression(old,new)
    return new,{"year":2026,"checked":len(verified)+len(unresolved),"verified":verified,"unresolved":unresolved,"added":added,"added_fields":sum(len(r["fields_added"]) for r in added),"coverage_before":coverage(old),"coverage_after":coverage(new)}
def main():
    raw=ASSET.read_bytes()
    manifest=json.loads(MANIFEST.read_text(encoding="utf-8"))
    assert hashlib.sha256(raw).hexdigest()==manifest["sha256"]
    old=json.loads(raw)
    new,report=reconcile(old,json.loads(SOURCE.read_text(encoding="utf-8")))
    if new!=old:
        payload=(json.dumps(new,ensure_ascii=False,indent=2)+"\n").encode()
        ASSET.write_bytes(payload)
        manifest["sha256"]=hashlib.sha256(payload).hexdigest()
        MANIFEST.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({k:v for k,v in report.items() if not k.startswith("coverage_")},ensure_ascii=False))
if __name__=="__main__":
    main()
