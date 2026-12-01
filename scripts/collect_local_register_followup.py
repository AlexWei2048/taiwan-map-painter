"""Collect scoped tally corroboration for unresolved local roster rows.
Do not turn undocumented marks or private-use characters into guessed values.
"""
import json, re
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from fetch_local_original_registers import table
OUT=Path("sources/history-local-register-followup-20261202.json")
def read(p): return json.loads(Path(p).read_text(encoding="utf8"))
report=read("reports/local-original-register-verification-20261202.json")
nccu=read("reports/nccu-candidate-roster-verification-20261201.json")
# Existing prior independent NCCU retrieval: never synthesize its expected values.
nindex={}
for group in nccu["results"]:
    for r in group.get("records",[]):
        if isinstance(r.get("expected"),list) and len(r["expected"])==7 and r.get("source"):
            nindex.setdefault(r["id"],[]).append(r)
jobs={}
for g in report["results"]:
    if g.get("complete") or g.get("error") or g["year"]<1998: continue
    for w in g.get("differentWinners",[]):
        r=w["source"]
        jobs.setdefault(r["source"],[]).append(dict(year=g["year"],office=g["office"],county=g["county"],row=r,id=w["id"],kind="winner"))
    for r in g.get("unmatched",[]):
        if re.search("[\\uE000-\\uF8FF]",r.get("name","")):
            ids=[c["id"] for c in g.get("extra",[]) if int(c["number"])==r["number"]]
            for cid in ids:
                jobs.setdefault(r["source"],[]).append(dict(year=g["year"],office=g["office"],county=g["county"],row=r,id=cid,kind="name"))
def fetch(item):
    folder, targets=item
    result=[]
    try:
        cand,cs=table(folder,"elcand"); base,bs=table(folder,"elbase"); tickets,ts=table(folder,"elctks")
        g={tuple(r[:5]):r[5] for r in base if len(r)>=6}
        # Original district-level results only (not reconstructed district sums).
        for j in targets:
            r=j["row"]
            possibles=[]
            for c in cand:
                if len(c)<15 or not c[5].isdigit() or not c[2].isdigit() or int(c[5])!=r["number"] or c[6]!=r["name"]: continue
                county=g.get(tuple(c[:2])+("00","000","0000"))
                district=int(c[2]) if j["office"]=="council" else (g.get(tuple(c[:4])+("0000",)) or g.get(tuple(c[:2])+("00",c[3],"0000")))
                if district!=r["district"] or not county: continue
                # Join county through the original register's own scope.
                # JS later compares the original county name to the audited county.
                possibles.append((c,county))
            if len(possibles)!=1: continue
            c,county=possibles[0]
            tally=[v for v in tickets if len(v)>=10 and v[:2]==c[:2] and v[3:5]==c[3:5] and (v[2]==c[2] or j["office"]=="township" and v[2]=="00") and v[5].isdigit() and int(v[5])==0 and v[6].isdigit() and int(v[6])==r["number"] and v[7].isdigit()]
            values={(int(v[7]),v[9]) for v in tally}
            if len(values)!=1: continue
            votes,mark=next(iter(values))
            matches=[]
            for n in nindex.get(j["id"],[]):
                e=n["expected"]
                if isinstance(e[5],bool) and e[6]==votes and str(e[1]).isdigit() and int(e[1])==r["number"]: matches.append(n)
            # Retain both the raw tally mark and any NCCU explicit result.
            result.append(dict(j,sourceCounty=county,votes=votes,tallyMark=mark,tallyRows=tally,tallySource=ts,candidateSource=cs,baseSource=bs,nccu=matches))
        return {"folder":folder,"records":result}
    except Exception as e: return {"folder":folder,"error":str(e),"records":result}
with ThreadPoolExecutor(max_workers=4) as pool: results=list(pool.map(fetch,jobs.items()))
# Keep earlier source proofs even after their target cells become complete.
# The roster importer must remain reproducible on every later run.
if OUT.exists():
    previous=json.loads(OUT.read_text(encoding="utf8"))
    by_folder={x["folder"]:x for x in previous.get("files",[])}
    for fresh in results:
        key=fresh["folder"]
        if key not in by_folder:
            by_folder[key]=fresh
            continue
        prior=by_folder[key]
        old={json.dumps(r,ensure_ascii=False,sort_keys=True):r for r in prior.get("records",[])}
        for r in fresh.get("records",[]): old.setdefault(json.dumps(r,ensure_ascii=False,sort_keys=True),r)
        by_folder[key]={**prior,**fresh,"records":list(old.values())}
    results=list(by_folder.values())
doc={"schemaVersion":1,"method":"Scoped original district tally plus separately retrieved NCCU candidate record when available. Unknown markers are never inferred.","files":results}
OUT.write_text(json.dumps(doc,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
print("LOCAL_FOLLOWUP_SOURCE "+json.dumps({"folders":len(results),"rows":sum(len(r["records"]) for r in results),"errors":[[r["folder"],r["error"]] for r in results if r.get("error")]},ensure_ascii=False))
