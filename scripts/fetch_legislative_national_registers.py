"""Preserve original national ballot registers at a pinned CEC mirror revision.
For pre-2008 party-derived results also retrieve the original recommendation
codes (not an independent party ballot). Never derive expected people from the site.
"""
import csv, hashlib, io, json, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
REF="e1ddf82858b64ab41572e7dece0119d528d0c858"
BASE="https://raw.githubusercontent.com/kiang/db.cec.gov.tw/"+REF+"/voteData/"
OUT=Path("sources/history-legislative-national-registers-20261202.json")
jobs=[]
for y,folder in [(1995,"3屆立委"),(1998,"4屆立委"),(2001,"5屆立委"),(2004,"2004第6屆立法委員"),(2008,"2008立委"),(2012,"20120114-總統及立委"),(2016,"2016總統立委"),(2020,"2020總統立委"),(2024,"2024總統立委")]:
    for el,sub,suffix in [("plains","平原" if y<=2008 else "平地立委","T2"),("mountain","山原" if y<=2008 else "山地立委","T3")]+([("regional","區域","T1")] if y<2008 else [("party","不分區政黨","T4")]):
        jobs.append((y,el,folder+"/"+sub,"elcand_"+suffix if y==2016 else "elcand"))
def table(folder,name):
    url=BASE+urllib.parse.quote(folder+"/"+name+".csv")
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"Island Palette historical archive audit"}),timeout=30) as response: raw=response.read()
    for enc in ("utf-8-sig","cp950"):
        try: rows=[[v.strip().lstrip("'").strip() for v in r] for r in csv.reader(io.StringIO(raw.decode(enc)))]
        except UnicodeError: continue
        return rows,{"url":url,"sha256":hashlib.sha256(raw).hexdigest()}
    raise ValueError("source encoding unknown")
def fetch(job):
    y,el,folder,filename=job
    out=dict(year=y,electorate=el,folder=folder)
    try:
        cand,src=table(folder,filename)
        parties,ps=table(folder,"elpaty")
        names={r[0]:r[1] for r in parties if len(r)>=2}
        if el=="regional":
            base,bs=table(folder,"elbase")
            counties={tuple(r[:2]):r[5] for r in base if len(r)>=6 and r[2:5]==["00","000","0000"]}
        else: counties={}
        rows=[]
        for r in cand:
            if not any(r): continue
            if len(r)<15 or not r[5].isdigit() or not r[2].isdigit() or not r[7].isdigit(): raise ValueError("invalid candidate row "+repr(r[:8]))
            if r[7] not in names: raise ValueError("unmapped party code "+r[7])
            if el!="regional" and tuple(r[:2])!=("00","000"): raise ValueError("non-national scope")
            if el!="party" and r[14] not in ("","*","!","-","0","?","＊","！"): raise ValueError("unknown elected mark "+r[14])
            rows.append({"county":counties[tuple(r[:2])] if el=="regional" else None,"district":int(r[2]),"number":int(r[5]),"name":r[6],"party":names[r[7]],"partyCode":r[7],"mark":r[14]})
        if not rows or len({(r["county"],r["district"],r["number"]) for r in rows})!=len(rows): raise ValueError("duplicate or empty register")
        return dict(out,records=rows,source=src,partySource=ps,**({"baseSource":bs} if el=="regional" else {}))
    except Exception as exc: return dict(out,error=str(exc))
def main():
    if OUT.exists():
        old=json.loads(OUT.read_text(encoding="utf8"))
        if old.get("mirrorCommit")!=REF: raise ValueError("wrong cached mirror revision")
        cache={(f["year"],f["electorate"]):f for f in old["files"] if not f.get("error")}
    else: cache={}
    todo=[j for j in jobs if j[:2] not in cache]
    with ThreadPoolExecutor(max_workers=6) as pool:
        for f in pool.map(fetch,todo): cache[f["year"],f["electorate"]]=f
    files=[cache[j[:2]] for j in jobs]
    OUT.write_text(json.dumps(dict(schemaVersion=1,mirrorCommit=REF,files=files),ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf8")
    print("NATIONAL_REGISTER_FETCH "+json.dumps({"files":len(files),"records":sum(len(f.get("records",[])) for f in files),"errors":[[f["year"],f["electorate"],f["error"]] for f in files if f.get("error")]},ensure_ascii=False))
if __name__=="__main__": main()
