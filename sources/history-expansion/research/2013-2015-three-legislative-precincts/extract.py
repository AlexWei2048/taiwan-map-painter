"""Run: python extract.py <dir containing tc.pdf, p1.pdf, p3.pdf, p2.pdf, ann.pdf, win.pdf> <output dir>."""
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
    "tc":("by:legislative:2013-01-26:台中市:2","260ffc89-32c0-4d45-b905-f2bfcddcfbd2",1,10,203,["顏寬恒","余思家","陳世凱"]),
    "p1":("by:legislative:2015-02-07:南投县:2","24fb58d7-b527-47ad-ba89-77aa051729d0",4,12,247,["湯火聖","石晉方","許淑華"]),
    "p3":("by:legislative:2015-02-07:屏东县:3","3d94dbea-2f42-42f6-8b7b-2692c07d3d55",4,13,217,["蔡宗融","吳甲第","廖婉汝","莊瑞雄"]),
}
CORE=["valid","invalid","ballots","electorate"]
VOTE=["valid","invalid","ballots","issued_not_cast","issued","unused","electorate"]

PT_MIXED={
    "063":(23,["來義村","義林村","丹林村","古樓村"]),
    "064":(23,["文樂村","望嘉村","南和村"]),
    "153":(27,["春日村","古華村","士文村","七佳村","歸崇村","力里村"]),
    "160":(28,["楓林村","丹路村","草埔村","內文村","竹坑村","獅子村","內獅村","南世村"]),
    "161":(28,["石門村","牡丹村","東源村","旭海村"]),
    "162":(28,["高士村","四林村"]),
}

def check(got,want,e):
    if got!=want:
        raise ValueError(f"{e}: {got!r} != {want!r}")

def extract(key,spec,source,prod):
    ident,url,first_page,last_page,count,order=spec
    vcount=len(order)
    fields=[*(f"candidate_{i+1}" for i in range(vcount)),*VOTE]
    k=len(fields)
    pdf=source/f"{key}.pdf"
    texts=subprocess.check_output(["pdftotext","-layout",str(pdf),"-"],text=True).split("\f")
    check(len([s for s in texts if s.strip()]),last_page,"page count")
    district=prod[ident]
    towns={t["name"]:t for t in district["town_results"]}
    summaries={}
    stations=[]
    groups=defaultdict(list)
    by_town=defaultdict(list)
    town=None
    for page in range(first_page,last_page+1):
        text=texts[page-1]
        check("在各投開票所" in text,True,f"Form 8 page {page}")
        lines=text.splitlines()
        for ix,l in enumerate(lines):
            p=l.split()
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
            if key=="p3" and n in ("153","160"):
                town=prefix[0]
                check(town,{"153":"春日鄉","160":"獅子鄉"}[n],l)
            if not re.fullmatch(r"\d{3}",n) or town not in towns:
                raise ValueError(l)
            check(len(prefix) in (2,3),True,l)
            village=prefix[-2]
            if len(prefix)==3:
                check(prefix[0],town,l)
            check(village[-1] in "村里",True,l)
            if key=="p3" and n in PT_MIXED:
                _,names=PT_MIXED[n]
                check([village,*[lines[ix+j].strip() for j in range(1,len(names))]],names,"Form 8 printed village group")
                village="／".join(names)
            r=[n,town,village,*values,p[-1],page]
            stations.append(r)
            by_town[town].append(r)
            groups[(town,village)].append(r)

    check(len(stations),count,ident)
    ids=[int(r[0]) for r in stations]
    check(ids,sorted(set(ids)),ident)
    check(ids,list(range(1,count+1)),"station numbering")
    if key=="p3":
        # Form 8 prints a single combined station for each of these two townships
        # without a separate subtotal. Use the actual township entries in Form 2.
        for where in ("春日鄉","獅子鄉"):
            check(where in summaries,False,where)
            row=next(l.split()[1:] for l in texts[1].splitlines() if l.split()[:1]==[where])
            summaries[where]=[int(v.replace(",","")) for v in row if not v.endswith("%")]
            check(len(summaries[where]),k,where)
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
    meta={"contest_id":ident,"source":{"url":f"https://web.cec.gov.tw/api/file/{url}.pdf","pdf_pages":[first_page,last_page],
          "sha256":sha256(pdf.read_bytes()).hexdigest()},"candidate_order":order,
          "columns":{"stations":["station","town","village_source_label",*fields,"source_turnout_pct","pdf_page"],
                     "villages":["town","village_source_label","station_ids",*fields]},
          "totals":{k:dict(zip(fields,v)) for k,v in summaries.items()},"station_count":count,"village_rows":len(groups)}
    if key=="p3":
        meta["mixed_villages_dont_split"]={n:{"assignment_pdf_page":v[0],"villages":v[1]} for n,v in PT_MIXED.items()}
        meta["assignment_source"]={"url":"https://web.cec.gov.tw/api/file/6f3cb7f9-28fd-4f3f-889c-bb587c46f0da.pdf",
            "sha256":sha256((source/"p2.pdf").read_bytes()).hexdigest(),
            "pdf_pages":[23,27,28],"station_count_confirmation_pdf_page":9}
    if key=="tc":
        d=[r for r in stations if r[1]=="大里區"]
        check({r[2] for r in d},{"東湖里","西湖里"},"2013 legal partial district")
        check([r[0] for r in d],[f"{i:03}" for i in range(196,204)],"2013 Dali precinct IDs")
        check(district["seats"],1,"2013 statutory number")
        winners=[(c["name"],c["votes"]) for c in district["candidates"] if c["elected"]]
        check(winners,[("顏寬恒",66457)],"2013 winner")
        meta["official_notices"]={
            "scope":{"url":"https://web.cec.gov.tw/api/file/0550502d-d5c8-4371-89db-d5f44b8e6b80.pdf","pdf_page":1,
                     "sha256":sha256((source/"ann.pdf").read_bytes()).hexdigest(),"document_number":"1013150225",
                     "seats":1,"subdistricts":{"full":["沙鹿區","龍井區","大肚區","烏日區","霧峰區"],"partial":{"大里區":["東湖里","西湖里"]}}},
            "winner":{"url":"https://web.cec.gov.tw/api/file/3fb63622-827c-4f27-ac14-2492c64b4e21.pdf","pdf_page":1,
                     "sha256":sha256((source/"win.pdf").read_bytes()).hexdigest(),"document_number":"1023150014","date":"2013-02-01","name":"顏寬恒","gender":"男","party":"中國國民黨","votes":66457}}
    return meta,stations,[[t,v,[r[0] for r in rows],*roll(rows)] for (t,v),rows in groups.items()]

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
