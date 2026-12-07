"""Usage: python extract.py <directory with tp.pdf, scope.pdf, f3.pdf> <output dir>."""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys

BASE=Path(__file__).resolve().parents[4]
TP="by:legislative:2019-01-27:台北市:2"
TC="by:legislative:2019-01-27:台中市:5"
URLS={
    "tp":"3bc24a52-0d29-49d3-bf87-959f5437c222",
    "scope":"d0011499-5be1-4c4c-8c89-52b4f8ae8ffe",
    "f3":"ae008627-14c0-4db4-901b-51c9c281cedd",
}
CORE=["valid","invalid","ballots","electorate"]
STATS=["valid","invalid","ballots","issued_not_cast","issued","unused","electorate"]
# Source: visually checked page 1 of CEC announcement 1073150518.
SHILIN="仁勇里 義信里 福林里 福德里 福志里 舊佳里 福佳里 後港里 福中里 前港里 百齡里 承德里 福華里 明勝里 福順里 富光里 葫蘆里 葫東里 社子里 社新里 社園里 永倫里 福安里 富洲里 岩山里 名山里 聖山里 芝山里 東山里 永福里 公館里 新安里 陽明里 菁山里 平等里 溪山里 翠山里 臨溪里".split()

def ck(g,w,where):
    if g!=w:
        raise ValueError(f"{where}: {g!r} != {w!r}")

def pdt(f,start,stop):
    return subprocess.check_output(["pdftotext","-layout","-f",str(start),"-l",str(stop),str(f),"-"],text=True).split("\f")

def num(x):
    return int(x.replace(",",""))

def parse_pages(pages,start,n,known,stations_expected):
    fields=[*(f"candidate_{i+1}" for i in range(n)),*STATS]
    k=len(fields)
    towns={r["name"]:r for r in known["town_results"]}
    rows,printed=[],{}
    town=None
    for pg, page in enumerate(pages,start):
        for l in page.splitlines():
            s=l.split()
            if len(s)<k+2 or not re.fullmatch(r"\d+\.\d{2}%",s[-1]):
                continue
            labels=s[:-k-1]
            a=list(map(num,s[-k-1:-1]))
            b=dict(zip(fields,a))
            ck([sum(a[:n]),b["valid"]+b["invalid"],b["ballots"]+b["issued_not_cast"],b["issued"]+b["unused"]],
               [b["valid"],b["ballots"],b["issued"],b["electorate"]],l)
            ck(str((Decimal(b["ballots"])*100/b["electorate"]).quantize(Decimal(".01"),rounding=ROUND_HALF_UP))+"%",s[-1],l)
            if len(labels)==1 and labels[0] in {"總計",*towns}:
                town=labels[0]
                ck(town in printed,False,town)
                printed[town]=a
            else:
                ck(len(labels) in (2,3),True,l)
                v,st=labels[-2:]
                if len(labels)==3:
                    ck(labels[0],town,l)
                ck(town in towns,True,l)
                ck(v.endswith("里"),True,l)
                ck(st,f"{len(rows)+1:03}",l)
                rows.append([st,town,v,*a,s[-1],pg])
    ck(len(rows),stations_expected,"precinct count")
    ck(set(printed),{"總計",*towns},"printed totals")
    for key,p in [("總計",known),*towns.items()]:
        a=printed[key]
        ck(a[:n],[c["votes"] for c in sorted(p["candidates"],key=lambda c:c["number"])],key)
        ck({f:a[fields.index(f)] for f in CORE},p["turnout"],key)
        if rows:
            pool=rows if key=="總計" else [r for r in rows if r[1]==key]
            ck([sum(r[3+i] for r in pool) for i in range(k)],a,f"station sum {key}")
    return fields,rows,printed

def roster(page,prod):
    c=[]
    for l in page.splitlines():
        a=l.split()
        if len(a)<6 or not a[0].isdigit() or a[-1] not in ("是","否"):
            continue
        number,name,gender,_date,*tail=a
        party=tail[0] if len(tail)==3 else None
        cand={"number":int(number),"name":name,"gender":gender,"recommendation_as_printed":party,
              "votes":num(tail[-2]),"elected":tail[-1]=="是"}
        expected=next(x for x in prod["candidates"] if x["number"]==cand["number"])
        ck([name,gender,cand["votes"],cand["elected"]],[expected[k] for k in ("name","gender","votes","elected")],name)
        if party:
            ck(party,expected["party"],name)
        c.append(cand)
    ck(len(c),5,"published roster rows")
    return c

def arrays(f,rows):
    f.write_text("[\n"+",\n".join(json.dumps(x,ensure_ascii=False,separators=(",",":")) for x in rows)+"\n]\n",encoding="utf-8")

def main(source,out):
    out.mkdir(exist_ok=True,parents=True)
    prod={c["id"]:c for c in json.loads((BASE/"assets/history-by-elections.json").read_text())["contests"]}
    f,station,printtp=parse_pages(pdt(source/"tp.pdf",243,250),243,5,prod[TP],197)
    ft,_,printtp2=parse_pages(pdt(source/"tp.pdf",242,242),242,5,prod[TP],0)
    ck((f,printtp),(ft,printtp2),"Taipei Form 2 vs Form 8")
    fc,_,printtc=parse_pages(pdt(source/"f3.pdf",1,1),1,4,prod[TC],0)
    ck(set(SHILIN),{r[2] for r in station if r[1]=="士林區"},"legal Shilin villages vs Form 8")
    ck(len(SHILIN),38,"legal Shilin village count")
    group=defaultdict(list)
    for r in station:
        group[(r[1],r[2])].append(r)
    arrays(out/"taipei-stations.json",station)
    arrays(out/"taipei-villages.json",[[t,v,[r[0] for r in rs],*[sum(r[3+i] for r in rs) for i in range(len(f))]] for (t,v),rs in group.items()])
    ret={"schema_version":1,"status":"research_only","poll_date":"2019-01-27",
         "sources":{s:{"url":f"https://web.cec.gov.tw/api/file/{v}.pdf","sha256":sha256((source/f"{s}.pdf").read_bytes()).hexdigest()} for s,v in URLS.items()},
         "scope_notice":{"source_id":"scope","number":"1073150518","date":"2018-12-04",
             TP:{"pdf_page":1,"seats":1,"whole":["大同區"],"partial":{"士林區":SHILIN}},
             TC:{"pdf_page":2,"seats":1,"whole":["北屯區","北區"],"partial":{}}},
         "taipei":{"contest_id":TP,"form2_pdf_page":242,"form8_pdf_pages":[243,250],"station_count":len(station),"village_rows":len(group),
             "station_columns":["station","district","village_as_printed",*f,"turnout_pct","pdf_page"],
             "village_columns":["district","village_as_printed","station_ids",*f],
             "form6_candidate_roster_pdf_page":239,"candidates":roster(pdt(source/"tp.pdf",239,239)[0],prod[TP]),
             "totals":{n:dict(zip(f,v)) for n,v in printtp.items()}},
         "taichung":{"contest_id":TC,"form2_pdf_page":1,"station_data_available_in_batch":False,
             "totals":{n:dict(zip(fc,v)) for n,v in printtc.items()}}}
    (out/"research.json").write_text(json.dumps(ret,ensure_ascii=False,indent=2)+"\n",encoding="utf8")

if __name__=="__main__":
    main(*map(Path,sys.argv[1:]))
