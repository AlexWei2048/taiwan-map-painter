"""Run: python extract.py <dir containing tm.pdf, m3.pdf, tc2.pdf, mlassign.pdf, official.pdf> <output dir>."""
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
    "tm":("by:legislative:2015-02-07:台中市:6","7002c994-c9d7-439c-b9bd-d62577510d5e",4,10,183,["黃國書","蕭家淇"]),
    "m3":("by:legislative:2015-02-07:彰化县:4","0f640e7c-8668-4ab0-b43a-dd78d460bf93",4,14,275,["陳素月","洪麗娜","卓伯源","張春男"]),
    "tc2":("by:legislative:2015-02-07:苗栗县:2","cd85decd-4598-42de-ac2c-9807501aee27",4,12,244,["吳宜臻","徐志榮","陳淑芬"]),
}
WINNERS=[
    ("台中市",6,"黃國書","男","民主進步黨",45143),
    ("彰化县",4,"陳素月","女","民主進步黨",51907),
    ("苗栗县",2,"徐志榮","男","中國國民黨",47105),
    ("南投县",2,"許淑華","女","中國國民黨",38694),
    ("屏东县",3,"莊瑞雄","男","民主進步黨",42988),
]
CORE=["valid","invalid","ballots","electorate"]
VOTE=["valid","invalid","ballots","issued_not_cast","issued","unused","electorate"]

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
            if not re.fullmatch(r"\d{3}",n) or town not in towns:
                raise ValueError(l)
            check(len(prefix) in (2,3),True,l)
            village=prefix[-2]
            if len(prefix)==3:
                check(prefix[0],town,l)
            check(village[-1] in "村里",True,l)
            if key=="tc2" and n=="243":
                check((page,town,village,lines[ix+1].strip()),(12,"卓蘭鎮","坪林里","西坪里"),"Form 8 mixed village 243")
                village="坪林里／西坪里"
            r=[n,town,village,*values,p[-1],page]
            stations.append(r)
            by_town[town].append(r)
            groups[(town,village)].append(r)

    check(len(stations),count,ident)
    ids=[int(r[0]) for r in stations]
    check(ids,sorted(set(ids)),ident)
    check(ids,list(range(1,count+1)),"station numbering")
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
                     "villages":["town","village_source_label","station_ids",*fields,"village_coverage"]},
          "totals":{k:dict(zip(fields,v)) for k,v in summaries.items()},"station_count":count,"village_rows":len(groups)}
    def status(t,v):
        if key=="tc2" and t=="卓蘭鎮":
            if v=="坪林里／西坪里":
                return "mixed_station_do_not_split"
            if v in ("坪林里","西坪里"):
                return "partial_excludes_station_243"
        return "sum_of_single_village_labeled_stations"
    if key=="tc2":
        assignment=source/"mlassign.pdf"
        page=subprocess.check_output(["pdftotext","-layout","-f","2","-l","2",str(assignment),"-"],text=True)
        check(bool(re.search(r"243\s+雙連社區活動中心\s+12~17鄰（坪林里）、1、2鄰（西坪里）",page)),True,"designation 243")
        check(bool(re.search(r"244\s+景山里\s+景山社區活動中心",page)),True,"designation 244")
        meta["station_assignment"]={
            "url":"https://web.cec.gov.tw/api/file/d9414eb6-ecea-4ff9-b618-8f0ddf8f8b9f.pdf","pdf_page":2,
            "sha256":sha256(assignment.read_bytes()).hexdigest(),
            "243":{"villages":["坪林里","西坪里"],"neighborhoods":{"坪林里":"12–17","西坪里":"1–2"}},
            "244":{"villages":["景山里"]}}
    return meta,stations,[[t,v,[r[0] for r in rows],*roll(rows),status(t,v)] for (t,v),rows in groups.items()]

def parse_notices(source,prod):
    pdf=source/"official.pdf"
    filehash=sha256(pdf.read_bytes()).hexdigest()
    raw=subprocess.check_output(["pdftotext","-layout","-f","34","-l","37",str(pdf),"-"],text=True).split("\f")
    winners=[]
    check("1043150044" in raw[3],True,"winner notice number")
    for county,district,name,gender,party,votes in WINNERS:
        cname=county.replace("台","臺").replace("县","縣").replace("东","東")
        line=next(x for x in raw[3].splitlines() if re.search(rf"{cname}\s*第\s*{district}\s*選舉區\s+{name}",x))
        check(line.split()[-5:-3],[name,gender],line)
        check(line.split()[-2:], [party,f"{votes:,}"],line)
        cid=f"by:legislative:2015-02-07:{county}:{district}"
        elected=[c for c in prod[cid]["candidates"] if c["elected"]]
        check([(c["name"],c["gender"],c["party"],c["votes"]) for c in elected],[(name,gender,party,votes)],cid)
        winners.append({"contest_id":cid,"name":name,"gender":gender,"recommendation":party,"votes":votes})
    cid="by:legislative:2015-02-07:屏东县:3"
    contest=prod[cid]
    reg={t["name"]:t["turnout"]["electorate"] for t in contest["town_results"]}
    reg["總計"]=contest["turnout"]["electorate"]
    registration=[]
    check("10432500161" in raw[0],True,"registration notice number")
    for i in [1,2]:
        for l in raw[i].splitlines():
            parts=l.split()
            if parts[:2]==["總","計"]:
                parts=["總計",*parts[2:]]
            if len(parts)!=4 or parts[0] not in reg:
                continue
            area,*counts=parts
            n,m,f=[int(t.replace(",","")) for t in counts]
            check(m+f,n,l)
            check(reg[area],n,l)
            registration.append({"area":area,"total":n,"male":m,"female":f,"pdf_page":34+i})
    check(sorted(r["area"] for r in registration),sorted(reg),"registration coverage")
    for field in ["male","female","total"]:
        check(sum(r[field] for r in registration if r["area"]!="總計"),
              next(r[field] for r in registration if r["area"]=="總計"),field)
    return {"source_url":"https://web.cec.gov.tw/api/file/6f3cb7f9-28fd-4f3f-889c-bb587c46f0da.pdf","sha256":filehash,
            "winners":{"number":"1043150044","date":"2015-02-12","pdf_page":37,"records":winners},
            "pingtung_registration_only":{"number":"10432500161","date":"2015-02-03","contest_id":cid,
                                          "pdf_pages":[34,35,36],"not_turnout":True,"records":registration}}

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
    (out/"research.json").write_text(json.dumps({"schema_version":1,"status":"research_only","contests":m,"official_notices":parse_notices(source,prod)},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")

if __name__=="__main__":
    main()
