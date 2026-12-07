"""Usage: python extract.py <result.zip> <reg.pdf> <output dir>.
Requires xlrd (legacy XLS only) and pdftotext. Reads archives without extracting paths.
"""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys
import zipfile
import xlrd

ROOT=Path(__file__).resolve().parents[4]
SRC="https://web.cec.gov.tw/api/file/efccc6d5-b5c6-4a54-a86c-601a73ed9fcd.zip"
REG="https://web.cec.gov.tw/api/file/e4bd9065-6a40-4c76-8358-235eef394a34.pdf"
RACES={
    "新北市第3選舉區":("ntp","by:legislative:2019-03-16:新北市:3",195),
    "金門縣選舉區":("km","by:legislative:2019-03-16:金门县:all",82),
    "彰化縣第1選舉區":("ch","by:legislative:2019-03-16:彰化县:1",238),
    "臺南市第2選舉區":("tn","by:legislative:2019-03-16:台南市:2",301),
}
CORE=["valid","invalid","ballots","electorate"]
TICKET=["valid","invalid","ballots","issued_not_cast","issued","unused","electorate"]

def ck(got,want,label):
    if got!=want:
        raise ValueError(f"{label}: {got!r} != {want!r}")

def asint(a):
    if not isinstance(a,(int,float)) or int(a)!=a or a<0:
        raise ValueError(f"non-integer count {a!r}")
    return int(a)

def asrate(n,d):
    return str((Decimal(n)*100/d).quantize(Decimal(".01"),rounding=ROUND_HALF_UP))+"%"

def counts(cells,fields,n,label):
    a=list(map(asint,cells[:-1]))
    ck(len(a),len(fields),label)
    b=dict(zip(fields,a))
    ck([sum(a[:n]),b["valid"]+b["invalid"],b["ballots"]+b["issued_not_cast"],b["issued"]+b["unused"]],
       [b["valid"],b["ballots"],b["issued"],b["electorate"]],label)
    ck(cells[-1],asrate(b["ballots"],b["electorate"]),label)
    return a

def spreadsheet_pair(archive):
    sets=defaultdict(dict)
    for zi in archive.infolist():
        if zi.is_dir():
            continue
        raw=archive.read(zi)
        w=xlrd.open_workbook(file_contents=raw,formatting_info=True)
        ck(w.nsheets,1,"one worksheet per official tabulation")
        sheet=w.sheet_by_index(0)
        tag=str(sheet.cell_value(0,0)).strip()
        if tag not in ("表2","表8"):
            raise ValueError(tag)
        title=sheet.cell_value(1,0)
        key=next(k for k in RACES if k in title)
        ck(any("108年3月16日" in str(c) for c in sheet.row_values(0)),True,title)
        ck(tag in sets[key],False,title)
        sets[key][tag]=(sheet,sha256(raw).hexdigest())
    ck(set(sets),set(RACES),"archive scope")
    for v in sets.values():
        ck(set(v),{"表2","表8"},"archive tables")
    return sets

def reg_parse(path):
    rows={}
    s=subprocess.check_output(["pdftotext","-layout",str(path),"-"],text=True)
    printed=None
    for page,p in enumerate(s.split("\f"),1):
        parts=re.split(r"金門縣(\S{3})第",p)
        for town,t in zip(parts[1::2],parts[2::2]):
            t=t.split("總計")[0]
            number=re.search(r"(\d{4})投開票所",t).group(1)
            a=re.search(r"([\d,]+)\s+([\d,]+)\s+([\d,]+)\s*$",t,re.M)
            total,male,female=(int(x.replace(",","")) for x in a.groups())
            ck(male+female,total,number)
            village=re.search(r"(\S{2}[村里])(?=\s*(?:\d|全))",t).group(1)
            ck(number in rows,False,number)
            rows[number]=[town,village,total,male,female,page]
        if mat:=re.search(r"總計\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)",p):
            printed=[int(x.replace(",","")) for x in mat.groups()]
    ck(sorted(rows),[f"{i:04}" for i in range(1,83)],"all Kinmen register stations")
    ck([sum(x[i] for x in rows.values()) for i in (2,3,4)],printed,"official Kinmen register total")
    return rows,printed

def tally(key,books,p,reg):
    label,cid,expected=RACES[key]
    basic,bs=books["表2"]
    local,ls=books["表8"]
    known=p[cid]
    towns={t["name"]:t for t in known["town_results"]}
    all_cand=sorted(known["candidates"],key=lambda c:c["number"])
    n=len(all_cand)
    names=[c["name"] for c in all_cand]
    ck(basic.row_values(4)[1:1+n],names,cid)
    ck(local.row_values(4)[3:3+n],names,cid)
    ck(basic.row_values(5)[1:1+n],local.row_values(5)[3:3+n],cid)
    fields=[*(f"candidate_{i}" for i in range(1,n+1)),*TICKET]
    totals2={}
    for i in range(6,basic.nrows):
        v=basic.row_values(i)
        ck(v[0] not in totals2,True,f"duplicate Form 2 row {i+1}")
        totals2[v[0]]=counts(v[1:],fields,n,f"{cid} Form 2 row {i+1}")
    totals8={}
    seen_town=None
    result=[]
    grouped=defaultdict(list)
    town_rows=defaultdict(list)
    ck([m for m in local.merged_cells if m[0]>=7 and m[1]-m[0]>1 and m[2] in (1,2)],[],f"{cid} no hidden merged station/village")
    for i in range(6,local.nrows):
        a,v,st,*raw=local.row_values(i)
        if not any([a,v,st,*raw]):
            continue
        value=counts(raw,fields,n,f"{cid} Form 8 row {i+1}")
        if a and not v and not st:
            ck(a not in totals8,True,f"duplicate Form 8 row {i+1}")
            totals8[a]=value
            seen_town=a
            continue
        ck(a,"",f"{cid} station grouping")
        ck(seen_town in towns,True,f"{cid} town")
        ck(st,f"{len(result)+1:04}",f"{cid} station continuity")
        if not v or not v.endswith(("里","村")):
            raise ValueError(f"{cid} no explicit source village: {i+1} {v!r}")
        row=[st,seen_town,v,*value,raw[-1],i+1]
        if label=="km":
            rt,rv,tt,m,f,pg=reg[st]
            ck((rt,rv,tt),(seen_town,v,value[-1]),f"{cid} final registry for {st}")
            row.extend([m,f,pg])
        result.append(row)
        grouped[(seen_town,v)].append(row)
        town_rows[seen_town].append(row)
    ck(len(result),expected,cid)
    ck(totals8,totals2,f"{cid} Form 2 vs 8")
    ck(set(totals8),{"總計",*towns},f"{cid} township coverage")
    def agg(rows):
        return [sum(r[3+i] for r in rows) for i in range(len(fields))]
    for a,rows,target in [("總計",result,known),*((t,town_rows[t],v) for t,v in towns.items())]:
        values=agg(rows)
        ck(values,totals8[a],f"{cid}/{a} from precincts")
        ck(values[:n],[c["votes"] for c in sorted(target["candidates"],key=lambda c:c["number"])],f"{cid}/{a} main candidate votes")
        ck({k:values[fields.index(k)] for k in CORE},target["turnout"],f"{cid}/{a} main core")
    columns=["station","town","village_as_published",*fields,"turnout_pct_as_published","xls_row"]
    if label=="km":
        columns+=["registered_male","registered_female","register_pdf_page"]
    meta={"contest_id":cid,"table_2_sha256":bs,"table_8_sha256":ls,"candidate_order":names,"candidate_recommendation_as_published":local.row_values(5)[3:3+n],
          "station_count":expected,"village_rows":len(grouped),"station_columns":columns,
          "village_columns":["town","village_as_published","station_ids",*fields],
          "totals":{k:dict(zip(fields,a)) for k,a in totals8.items()}}
    return meta,result,[[t,v,[r[0] for r in rr],*agg(rr)] for (t,v),rr in grouped.items()]

def array(path,rows):
    path.write_text("[\n"+",\n".join(json.dumps(r,ensure_ascii=False,separators=(",",":")) for r in rows)+"\n]\n",encoding="utf8")

def go(archive,registry,out):
    out.mkdir(exist_ok=True,parents=True)
    prod={d["id"]:d for d in json.loads((ROOT/"assets/history-by-elections.json").read_text())["contests"]}
    r,total=reg_parse(registry)
    report={"schema_version":1,"status":"research_only","poll_date":"2019-03-16",
            "official_archive":{"url":SRC,"sha256":sha256(archive.read_bytes()).hexdigest()},
            "kinmen_registration":{"url":REG,"sha256":sha256(registry.read_bytes()).hexdigest(),
                                   "pdf_pages":[1,4],"registered_total_male_female":total,"not_actual_turnout":True},"contests":{}}
    with zipfile.ZipFile(archive) as z:
        books=spreadsheet_pair(z)
        for key in RACES:
            name=RACES[key][0]
            meta,rows,groups=tally(key,books[key],prod,r)
            meta["station_files"]=[]
            for k in range(0,len(rows),160):
                chunk=rows[k:k+160]
                filename=f"{name}-stations-{chunk[0][0]}-{chunk[-1][0]}.json"
                array(out/filename,chunk)
                meta["station_files"].append(filename)
            meta["village_file"]=f"{name}-villages.json"
            array(out/meta["village_file"],groups)
            report["contests"][name]=meta
    (out/"research.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf8")

if __name__=="__main__":
    go(*map(Path,sys.argv[1:]))
