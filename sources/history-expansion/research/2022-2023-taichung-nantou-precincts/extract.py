"""Usage: python extract.py <directory with t22.pdf, n23.pdf, tc-roster.pdf> <output dir>."""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys

BASE=Path(__file__).resolve().parents[4]
SPECS={
  "t22":("by:legislative:2022-01-09:台中市:2","6c58cafe-9622-4d33-a1c6-793a61bc19d2",10,258,
          ["張烱春","林金連","李昇翰","林靜儀","顏寬恒"]),
  "n23":("by:legislative:2023-03-04:南投县:2","90ad464c-121c-4827-8ebc-7df3cc055135",11,253,
          ["蔡培慧","林明溱","魯昱君","陳聰鑑"]),
}
CORE=["valid","invalid","ballots","electorate"]
STATS=["valid","invalid","ballots","issued_not_cast","issued","unused","electorate"]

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
        lines=page.splitlines()
        for ix,l in enumerate(lines):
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
                if n==4 and labels==["0243"]:
                    ck((pg,town,lines[ix-1].strip(),lines[ix+1].strip()),(11,"信義鄉","卡里布安","村"),l)
                    labels=["卡里布安村","0243"]
                ck(len(labels) in (2,3),True,l)
                v,st=labels[-2:]
                if len(labels)==3:
                    ck(labels[0],town,l)
                ck(town in towns,True,l)
                ck(v.endswith(("里","村")),True,l)
                ck(st,f"{len(rows)+1:04}",l)
                rows.append([st,town,v,*a,s[-1],pg])
    ck(len(rows),stations_expected,"precinct count")
    ck(set(printed),{"總計",*towns},"printed totals")
    for key,p in [("總計",known),*towns.items()]:
        a=printed[key]
        ck(a[:n],[c["votes"] for c in sorted(p["candidates"],key=lambda c:c["number"])],key)
        ck({f:a[fields.index(f)] for f in CORE},{f:p["turnout"][f] for f in CORE},key)
        if "issuedNotCast" in p["turnout"]:
            ck(a[fields.index("issued_not_cast")],p["turnout"]["issuedNotCast"],key)
        if rows:
            pool=rows if key=="總計" else [r for r in rows if r[1]==key]
            ck([sum(r[3+i] for r in pool) for i in range(k)],a,f"station sum {key}")
    return fields,rows,printed

def arrays(f,rows):
    f.write_text("[\n"+",\n".join(json.dumps(x,ensure_ascii=False,separators=(",",":")) for x in rows)+"\n]\n",encoding="utf-8")

def main(source,out):
    out.mkdir(exist_ok=True,parents=True)
    prod={c["id"]:c for c in json.loads((BASE/"assets/history-by-elections.json").read_text())["contests"]}
    contests={}
    for key,(cid,file,last,count,names) in SPECS.items():
        pdf=source/f"{key}.pdf"
        pages=pdt(pdf,1,last)
        for name in names:
            ck(name in pages[0],True,name)
        live=[c["name"] for c in sorted(prod[cid]["candidates"],key=lambda c:c["number"])]
        if key=="t22":
            ck(live[1:],names[1:],cid)
            ck(live[0] in ("張煥春","張烱春"),True,"same candidate #1")
        else:
            ck(live,["蔡培慧","林明溱","鲁昱君","陈聪鉴"],cid)
        f,rs,totals=parse_pages(pages,1,len(names),prod[cid],count)
        group=defaultdict(list)
        for row in rs:
            group[(row[1],row[2])].append(row)
        arrays(out/f"{key}-stations.json",rs)
        arrays(out/f"{key}-villages.json",[[t,v,[r[0] for r in g],*[sum(r[3+i] for r in g) for i in range(len(f))]] for (t,v),g in group.items()])
        contests[key]={
            "contest_id":cid,"source_url":f"https://web.cec.gov.tw/api/file/{file}.pdf","pdf_pages":[1,last],"sha256":sha256(pdf.read_bytes()).hexdigest(),
            "candidate_order_as_printed":names,"candidate_order_main":live,"station_count":len(rs),"village_rows":len(group),
            "station_columns":["station","town","village_as_printed",*f,"turnout_pct","pdf_page"],
            "village_columns":["town","village_as_printed","station_ids",*f],
            "totals":{k:dict(zip(f,v)) for k,v in totals.items()}}
    contests["n23"]["label_recovery"]={"0243":{"pdf_page":11,"printed_village":"卡里布安村","method":"verified wrapped source glyphs"}}
    report={"schema_version":1,"status":"research_only","contests":contests,
        "name_conflict":{
            "contest_id":SPECS["t22"][0],"candidate_number":1,"votes":337,
            "as_stored":contests["t22"]["candidate_order_main"][0],"form8_spelling":"張烱春",
            "official_result_roster":{"url":"https://web.cec.gov.tw/api/file/a62db449-682f-4cab-9b3c-d9d2cf5e286b.pdf",
                "sha256":sha256((source/"tc-roster.pdf").read_bytes()).hexdigest(),"pdf_page":1,"visually_reviewed":True},
            "official_bulletin":{"url":"https://web.cec.gov.tw/api/file/371a9cbe-8ba8-472f-9cf6-4a938db09121.pdf","spelling_in_official_indexed_text":"張烱春","pdf_page":1},
            "adjudication_proposed":"Use the spelling 張烱春 from the original bulletin and table; preserve the previous spelling as provenance, only for this by-election."}}
    (out/"research.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf8")

if __name__=="__main__":
    main(*map(Path,sys.argv[1:]))
