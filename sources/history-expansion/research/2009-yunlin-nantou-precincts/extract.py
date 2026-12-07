"""Run: python extract.py <dir containing yl.pdf, nt.pdf, ya.pdf, yc.pdf> <output dir>."""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT=Path(__file__).resolve().parents[4]
SPECS={
    "yl":("by:legislative:2009-09-26:云林县:2","4c7e8830-90b2-4559-82dc-99bf2f8ec3ff",11,258,["張輝元","張艮輝","劉建國"]),
    "nt":("by:legislative:2009-12-05:南投县:1","a1722429-0ff2-46d3-ac5e-352df199f886",10,212,["馬文君","林耘生"]),
}
CORE=["valid","invalid","ballots","electorate"]
VOTE=["valid","invalid","ballots","issued_not_cast","issued","unused","electorate"]
ANNOUNCED=[
    "崙背鄉","二崙鄉","西螺鎮","莿桐鄉","林內鄉","斗六市","大埤鄉","斗南鎮","古坑鄉"
]

def check(got,want,e):
    if got!=want:
        raise ValueError(f"{e}: {got!r} != {want!r}")

def extract(key,spec,source,prod):
    ident,url,page_count,count,order=spec
    vcount=len(order)
    fields=[*(f"candidate_{i+1}" for i in range(vcount)),*VOTE]
    k=len(fields)
    pdf=source/f"{key}.pdf"
    texts=subprocess.check_output(["pdftotext","-layout",str(pdf),"-"],text=True).split("\f")
    check(len([s for s in texts if s.strip()]),page_count,"page count")
    district=prod[ident]
    towns={t["name"]:t for t in district["town_results"]}
    if key=="yl":
        check(list(towns),ANNOUNCED,"Yunlin notice scope vs main")
    summaries={}
    stations=[]
    groups=defaultdict(list)
    by_town=defaultdict(list)
    name_fixes={}
    town=None
    for page, text in enumerate(texts,1):
        lines=text.splitlines()
        for ix,l in enumerate(lines):
            p=l.split()
            if key=="nt" and page==8 and p==["新城村","326"]:
                check(lines[ix-2].strip(),"共和村","first printed village for 326")
                check(len(lines[ix-1].split()),k+1,"separate numeric row for 326")
                p=["共和村／新城村","326",*lines[ix-1].split()]
            if len(p)<k+2 or not re.fullmatch(r"\d+\.\d{2}%",p[-1]):
                continue
            prefix=p[:-k-1]
            values=[int(a.replace(",","")) for a in p[-k-1:-1]]
            d=dict(zip(fields,values))
            check([sum(values[:vcount]),d["valid"]+d["invalid"],d["ballots"]+d["issued_not_cast"],d["issued"]+d["unused"]],
                [d["valid"],d["ballots"],d["issued"],d["electorate"]],l)
            rate=(Decimal(d["ballots"])*100/d["electorate"]).quantize(Decimal(".01"),rounding=ROUND_HALF_UP)
            check(str(rate)+"%",p[-1],l)
            if len(prefix)==1 and prefix[0] in [*towns,"總計"]:
                town=prefix[0]
                check(town in summaries,False,town)
                summaries[town]=values
                continue
            n=prefix[-1]
            if not re.fullmatch(r"\d{3}",n) or town not in towns:
                raise ValueError(l)
            if not prefix[:-1]:
                check((key,town,page,n) in [("yl","斗六市",7,"437"),("yl","斗六市",7,"438")],True,l)
                village="崙峯里"
                name_fixes[n]={"pdf_page":page,"village":village,"note":"Text-layer omission; transcribed visually with contemporary official place-name corroboration. Source 2008 station number is not a 2009 station identifier."}
            else:
                village=prefix[-2]
                if len(prefix)==3:
                    check(prefix[0],town,l)
            check(village[-1] in "村里",True,l)
            r=[n,town,village,*values,p[-1],page]
            stations.append(r)
            by_town[town].append(r)
            groups[(town,village)].append(r)

    check(len(stations),count,ident)
    ids=[int(r[0]) for r in stations]
    check(ids,sorted(set(ids)),ident)
    if key=="yl":
        check(ids,list(range(283,541)),"Yunlin station range")
    else:
        check(ids,list(range(64,185))+list(range(296,362))+list(range(402,427)),"Nantou historical station numbering")
    check(set(summaries),{*towns,"總計"},"summary coverage")
    def roll(rows):
        return [sum(r[3+i] for r in rows) for i in range(k)]
    for area, rows, observed in [("總計",stations,district),*((a,by_town[a],v) for a,v in towns.items())]:
        actual=roll(rows)
        check(actual,summaries[area],area)
        cs=sorted(observed["candidates"],key=lambda c:c["number"])
        check([c["name"] for c in cs],order,area)
        check(actual[:vcount],[c["votes"] for c in cs],area)
        check({f:actual[fields.index(f)] for f in CORE},observed["turnout"],area)
    meta={"contest_id":ident,"source":{"url":f"https://web.cec.gov.tw/api/file/{url}.pdf","pdf_pages":[1,page_count],
          "sha256":sha256(pdf.read_bytes()).hexdigest()},"candidate_order":order,
          "columns":{"stations":["station","town","village_source_label",*fields,"source_turnout_pct","pdf_page"],
                     "villages":["town","village_source_label","station_ids",*fields,"village_coverage"]},
          "totals":{k:dict(zip(fields,v)) for k,v in summaries.items()},"station_count":count,"village_rows":len(groups),
          "text_layer_repairs":name_fixes,"mixed_village_station_ids":["326"] if key=="nt" else []}
    if key=="yl":
        meta["scope_notice"]={"url":"https://web.cec.gov.tw/api/file/798cdeb8-7f69-4d66-a590-cdbd8dbe0e19.pdf",
            "sha256":sha256((source/"ya.pdf").read_bytes()).hexdigest(),"pdf_page":1,"printed_page":14,
            "number":"0983100204","seats":1,"poll_date":"2009-09-26","towns_as_printed":ANNOUNCED}
        winners=[c for c in district["candidates"] if c["elected"]]
        check([(c["name"],c["gender"],c["party"],c["votes"]) for c in winners],
              [("劉建國","男","民主進步黨",74272)],"Yunlin winner notice")
        meta["winner_notice"]={"url":"https://web.cec.gov.tw/api/file/61a0c74b-4d4d-4b16-aa8d-662a7857f5ab.pdf",
            "sha256":sha256((source/"yc.pdf").read_bytes()).hexdigest(),"pdf_page":1,"printed_page":19,
            "number":"0983100274","published_date":"2009-10-02","name":"劉建國","gender":"男","party":"民主進步黨","votes":74272}
        meta["village_spelling_corroboration"]="https://web.cec.gov.tw/api/file/ff6d7e9f-8fe1-4e6f-875e-986a9d2fb14c.pdf#page=312"
    def status(t,v):
        if key=="nt" and t=="魚池鄉":
            if v=="共和村／新城村":
                return "mixed_station_do_not_split"
            if v in ("共和村","新城村"):
                return "partial_excludes_mixed_station_326"
        return "sum_of_all_single_village_labeled_stations"
    return meta,stations,[[t,v,[r[0] for r in rows],*roll(rows),status(t,v)] for (t,v),rows in groups.items()]

def rows_file(path,rows):
    path.write_text("[\n"+",\n".join(json.dumps(r,ensure_ascii=False,separators=(",",":")) for r in rows)+"\n]\n",encoding="utf-8")

def main():
    source,out=map(Path,sys.argv[1:])
    out.mkdir(parents=True,exist_ok=True)
    prod={r["id"]:r for r in json.loads((ROOT/"assets/history-by-elections.json").read_text())["contests"]}
    m={}
    for key,spec in SPECS.items():
        meta,station,villages=extract(key,spec,source,prod)
        meta.update(station_file=f"{key}-stations.json",village_file=f"{key}-villages.json")
        rows_file(out/meta["station_file"],station)
        rows_file(out/meta["village_file"],villages)
        m[key]=meta
    (out/"research.json").write_text(json.dumps({"schema_version":1,"status":"research_only","contests":m},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")

if __name__=="__main__":
    main()
