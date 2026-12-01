"""Retrieve original local candidate registers from a pinned public CEC mirror.
No candidate or election result is inferred from the website's existing data.
"""
import csv, hashlib, io, json, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
OUT=Path("sources/history-local-original-registers-20261202.json")
REF="e1ddf82858b64ab41572e7dece0119d528d0c858"
BASE="https://raw.githubusercontent.com/kiang/db.cec.gov.tw/"+REF+"/voteData/"
jobs=[]
def add(year,office,folder,types):
    for sub,el in types:
        jobs.append((year,office,el,folder+("/"+sub if sub else "")))
old=[("區域","regional"),("平原","plains"),("山原","mountain")]
for y in (1994,1998):
    add(y,"council",f"{y}直轄市議員",[("區域","regional"),("原住民","indigenous")])
for y in (1998,2002,2005):
    add(y,"council",f"{y}縣市議員",old)
    add(y,"township",f"{y}"+("鄉鎮市長選舉" if y==2002 else "鄉鎮市長"),[("","regional")])
for y in (2002,2006):
    for suffix,el in [("區域","regional"),("原住民","indigenous")]:
        add(y,"council",f"{y}直轄市議員({suffix})",[("",el)])
add(2009,"council","20091205-縣市長縣市議員及鄉鎮長",[("區域議員","regional"),("平地議員","plains"),("山地議員","mountain")])
add(2009,"township","20091205-縣市長縣市議員及鄉鎮長",[("鄉鎮市長","regional")])
add(2010,"council","20101127-五都市長議員及里長",[("區域議員","regional"),("平地議員","plains"),("山地議員","mountain")])
for y,roc in [(2014,103),(2018,107)]:
    folder=f"{y}-{roc}年地方公職人員選舉"
    for area in ("直轄市","縣市"):
        add(y,"council",folder,[(area+"區域議員","regional"),(area+"平原議員","plains"),(area+"山原議員","mountain")])
    add(y,"township",folder,[("直轄市區長","mountain"),("縣市鄉鎮市長","regional")])
for code,el in [("T1","regional"),("T2","plains"),("T3","mountain")]:
    add(2022,"council","2022-111年地方公職人員選舉",[(code+"/city",el),(code+"/prv",el)])
add(2022,"township","2022-111年地方公職人員選舉",[("D1","regional"),("D2","mountain")])
def table(folder,name):
    url=BASE+urllib.parse.quote(folder+"/"+name+".csv")
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"Island-Palette historical register verification"}),timeout=25) as r: raw=r.read()
    for enc in ("utf-8-sig","cp950"):
        try: rows=[[x.strip().lstrip("'") for x in row] for row in csv.reader(io.StringIO(raw.decode(enc)))]
        except UnicodeError: continue
        return rows,{"url":url,"sha256":hashlib.sha256(raw).hexdigest()}
    raise ValueError("unrecognized encoding")
def fetch(job):
    y,office,el,folder=job
    result={"year":y,"office":office,"electorate":el,"folder":folder}
    try:
        cand,cs=table(folder,"elcand"); base,bs=table(folder,"elbase")
        g={tuple(r[:5]):r[5] for r in base if len(r)>=6}
        records=[]
        for r in cand:
            if not any(r): continue
            if len(r)<15 or not all(v.isdigit() for v in r[:4]) or not r[5].isdigit():
                raise ValueError("invalid candidate row "+repr(r[:7]))
            county=g.get(tuple(r[:2])+("00","000","0000"))
            district=int(r[2]) if office=="council" else (g.get(tuple(r[:4])+("0000",)) or g.get(tuple(r[:2])+("00",r[3],"0000")))
            if not county or district is None or district=="" or r[14] not in ("","*","!","＊","！","?","？","-"):
                raise ValueError("unmapped candidate row "+repr(r[:7]))
            records.append([county,district,int(r[5]),r[6],True if r[14] in ("*","!","＊","！") else None if r[14] in ("?","？","-") else False,r[14]])
        if not records or len({tuple(r[:3]) for r in records})!=len(records):
            raise ValueError("empty or duplicate candidate keys")
        return dict(result,records=records,candidateSource=cs,baseSource=bs)
    except Exception as e: return dict(result,error=str(e))
def main():
    old=json.loads(OUT.read_text(encoding="utf8")) if OUT.exists() else {}
    if old and old.get("mirrorCommit")!=REF: raise ValueError("Unexpected source revision")
    cache={x["folder"]:x for x in old.get("files",[]) if "error" not in x}
    todo=[j for j in jobs if j[3] not in cache]
    with ThreadPoolExecutor(max_workers=8) as pool: fresh=list(pool.map(fetch,todo))
    cache.update({x["folder"]:x for x in fresh})
    results=[cache[j[3]] for j in jobs]
    doc={"schemaVersion":1,"mirrorCommit":REF,"scope":"Original CEC register mirrors; direct record matching only, not independent vote-source verification.","files":results}
    OUT.write_text(json.dumps(doc,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf8")
    print("LOCAL_REGISTER_FETCH",json.dumps({"files":len(results),"errors":[[x["folder"],x["error"]] for x in results if "error" in x],"records":sum(len(x.get("records",[])) for x in results)},ensure_ascii=False))
if __name__=="__main__":main()
