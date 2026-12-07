"""Rebuild the research JSON from four official PDFs with Python 3 and pdftotext.
Usage: python extract.py <PDF directory> <output directory>.
"""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys
import unicodedata

ROOT=Path(__file__).resolve().parents[4]
SOURCE={
    "tp":"962244a3-a5e8-4c6d-88a8-a5ff29bd8857",
    "mltp":"e42c9078-4a9d-4203-9c39-0630f41f5523",
    "tn":"9abfc179-270c-4c95-9b9c-7445ddf8c81e",
    "khtn":"6e28e067-4936-44cb-8004-c991178ba2fb",
}
KINDS={
    "tp":"by:legislative:2009-03-28:台北市:6",
    "ml":"by:legislative:2009-03-14:苗栗县:1",
    "tn":"by:legislative:2011-03-05:台南市:4",
    "kh":"by:legislative:2011-03-05:高雄市:4",
}
NAMES=["周柏雅","劉義鈞","蔣乃辛","陳源奇","姚立明","溫炳原","趙衍慶"]
NUMERIC=["valid","invalid","ballots","issued_not_cast","issued","unused","electorate"]
FIELDS=[*(f"candidate_{i}" for i in range(1,8)),*NUMERIC]

def check(got, want, label):
    if got != want:
        raise ValueError(f"{label}: {got!r} != {want!r}")

def num(s):
    return int(s.replace(",",""))

def pct(n,d,precision):
    return str((Decimal(n)*100/d).quantize(Decimal("1").scaleb(-precision),rounding=ROUND_HALF_UP))

def fmt(path, obj):
    path.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")

def write_rows(path, rows):
    path.write_text("[\n"+",\n".join(json.dumps(r,ensure_ascii=False,separators=(",",":")) for r in rows)+"\n]\n",encoding="utf-8")

def form8(pages,prod):
    stations=[]
    group=defaultdict(list)
    official=None
    check(len([p for p in pages if p.strip()]),8,"Form 8 pages")
    for page,text in enumerate(pages,1):
        for l in text.splitlines():
            p=l.split()
            if len(p)<16 or not re.fullmatch(r"\d+\.\d{2}%",p[-1]):
                continue
            labels,a=p[:-15],list(map(num,p[-15:-1]))
            values=dict(zip(FIELDS,a))
            g=values
            check([sum(a[:7]),g["valid"]+g["invalid"],g["ballots"]+g["issued_not_cast"],g["issued"]+g["unused"]],
                [g["valid"],g["ballots"],g["issued"],g["electorate"]],l)
            check(pct(g["ballots"],g["electorate"],2)+"%",p[-1],l)
            if labels==["總計"]:
                official=a
                continue
            if len(labels)==3:
                check(labels[0],"大安區",l)
            village,n=labels[-2:]
            check(village[-1],"里",l)
            check(n,f"{len(stations)+1:03}",l)
            row=[n,village,*a,p[-1],page]
            stations.append(row)
            group[village].append(row)
    check(len(stations),163,"stations")
    sums=lambda rows:[sum(row[i+2] for row in rows) for i in range(len(FIELDS))]
    check(sums(stations),official,"Form 8 total")
    for area in [prod,*prod["town_results"]]:
        candidates=sorted(area["candidates"],key=lambda c:c["number"])
        check([c["name"] for c in candidates],NAMES,"production candidate order")
        check(official[:7],[c["votes"] for c in candidates],"production candidate totals")
        check({k:official[FIELDS.index(k)] for k in ("valid","invalid","ballots","electorate")},area["turnout"],"production turnout totals")
    villages=[[v,[r[0] for r in rr],*sums(rr)] for v,rr in group.items()]
    check(len(villages),53,"village groups")
    return stations,villages,official

def make_row(key,area,m,f,vm,vf,source_rates,source,page,production):
    prod=production[KINDS[key]]
    reference=prod if area=="總計" else next(x for x in prod["town_results"] if x["name"]==area)
    want=reference["turnout"]
    check(m+f,want["electorate"],f"{key} {area} registered")
    computed=[]
    for a,b,q in [(vm,m,source_rates[0]),(vf,f,source_rates[1])]:
        q=q.strip("%")
        computed.append(pct(a,b,len(q.split(".")[1])))
    diff=vm+vf-want["ballots"]
    check(diff,{"tp":3,"kh":1}.get(key,0),f"{key} ballot difference")
    rate_diff=[i for i in range(2) if computed[i]!=source_rates[i].strip("%")]
    return {"contest_id":KINDS[key],"area":area,"source_id":source,"source_page":page,
            "registered_male":m,"registered_female":f,"registered_total":m+f,
            "source_voted_male":vm,"source_voted_female":vf,"source_voted_total":vm+vf,
            "source_turnout_pct_male_female":source_rates,"recomputed_turnout_pct_male_female":computed,
            "rate_difference_columns_male_0_female_1":rate_diff,
            "main_cast_ballots":want["ballots"],"source_voted_minus_cast":diff}

def minutes_row(text,start,stop,key,source,production):
    segment=text[text.index(start):text.index(stop,text.index(start)+len(start))]
    vals=re.findall(r"([\d,]+)\s*人",segment)
    rates=re.findall(r"\d+\.\d+%",segment)
    check(len(vals),4,f"{key} minutes count cells")
    check(len(rates),2,f"{key} minutes turnout rates")
    m,vm,f,vf=map(num,vals)
    return make_row(key,"總計",m,f,vm,vf,rates,source,2,production)

def tainan_rows(page,production):
    # Original ROC-year report uses full-width percent signs; normalize layout only.
    found=[]
    for l in unicodedata.normalize("NFKC",page).splitlines():
        if "％" in l or "%" in l:
            match=re.match(r"^\s*(安平區|東\s*區|南\s*區|合\s*計)\s+(.*)$",l)
            if not match:
                continue
            a,p=match.groups()
            name=re.sub(r"\s+","",a)
            name="總計" if name=="合計" else name
            tokens=p.replace("%","").split()
            check(len(tokens),12,name)
            m,f,n,d,e,vm,vf,v,i,j,k,w=tokens
            m,f,n,vm,vf,v=map(num,(m,f,n,vm,vf,v))
            check((m+f,vm+vf),(n,v),name)
            entry=make_row("tn",name,m,f,vm,vf,[k+"%",w+"%"],"tn",30,production)
            entry["source_shares_pct"]=[d,e,i,j]
            check(entry["source_shares_pct"],[pct(x,y,2) for x,y in ((m,n),(f,n),(vm,v),(vf,v))],name)
            found.append(entry)
    check(len(found),4,"Tainan table rows")
    totals=next(r for r in found if r["area"]=="總計")
    for field in ("registered_male","registered_female","source_voted_male","source_voted_female"):
        check(sum(r[field] for r in found if r["area"]!="總計"),totals[field],field)
    return found

def main():
    archive,out=map(Path,sys.argv[1:])
    out.mkdir(parents=True,exist_ok=True)
    production={r["id"]:r for r in json.loads((ROOT/"assets/history-by-elections.json").read_text())["contests"]}
    src={}
    texts={}
    for k,u in SOURCE.items():
        pdf=archive/f"{k}.pdf"
        src[k]={"url":f"https://web.cec.gov.tw/api/file/{u}.pdf","sha256":sha256(pdf.read_bytes()).hexdigest()}
        texts[k]=subprocess.check_output(["pdftotext","-layout",str(pdf),"-"],encoding="utf-8").split("\f")
    station,villages,official=form8(texts["tp"],production[KINDS["tp"]])
    mltp=" ".join(texts["mltp"][1].split())
    khtn=" ".join(texts["khtn"][1].split())
    rows=[]
    rows.append(minutes_row(mltp,"（一）第 7 屆","（二）第 7 屆","ml","mltp",production))
    rows.append(minutes_row(mltp,"（二）第 7 屆","決 定","tp","mltp",production))
    rows.append(minutes_row(khtn,"（二）高雄市","決 定","kh","khtn",production))
    rows.extend(tainan_rows(texts["tn"][29],production))
    check(rows[1]["source_voted_total"],official[FIELDS.index("issued")],"Taipei gender nominal turnout vs Form 8 issued")
    write_rows(out/"daan-stations.json",station)
    write_rows(out/"daan-villages.json",villages)
    fmt(out/"research.json",{"schema_version":1,"status":"research_only","sources":src,
        "daan":{"contest_id":KINDS["tp"],"source":"tp","candidate_order":NAMES,
            "station_columns":["station","village_printed",*FIELDS,"turnout_pct_printed","pdf_page"],
            "village_columns":["village_printed","station_ids",*FIELDS],
            "original_district_total":dict(zip(FIELDS,official)),
            "station_file":"daan-stations.json","village_file":"daan-villages.json"},
        "sex_turnout_rows":rows})

if __name__=="__main__":
    main()
