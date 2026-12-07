"""Extract and check the two official Form 8 PDFs. Requires Python 3 and pdftotext.
Usage: python extract.py <PDF directory> <output directory>.
"""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

REPO = Path(__file__).resolve().parents[4]
RACES = {
    "hs": ("by:legislative:2010-02-27:新竹县:all", "23dce3e8-bf89-446c-b96d-637d40d3d44f", 345, 16),
    "cy2": ("by:legislative:2010-02-27:嘉義县:2", "f226f535-3dff-42c7-a035-41303e38c7aa", 240, 11),
}
# The glyphs exist on the specified printed pages; only their text-layer names drop out.
VISIBLE = {
    "hs": {**{i: (4, "上捷里") for i in range(83, 89)},
           **{i: (5, "□林里") for i in range(103, 106)}, 310: (14, "水□村")},
    "cy2": {161: (8, "文峰村"), 173: (8, "塩舘村"), 193: (9, "石硦村"), 194: (9, "石硦村")},
}
TICKET = ["candidate_1", "candidate_2", "valid", "invalid", "ballots", "issued_not_cast", "issued", "unused", "electorate"]
STATION = ["station", "town", "village_source_label", *TICKET, "turnout_pct_as_printed", "pdf_page"]
GROUP = ["town", "village_source_label", "stations", *TICKET]
NUM = re.compile(r"[\d,]+")
PCT = re.compile(r"\d+\.\d{2}%")

def check(got, want, where):
    if got != want:
        raise ValueError(f"{where}: {got!r} != {want!r}")

def sums(rows):
    return [sum(x[3+i] for x in rows) for i in range(len(TICKET))]

def extract(base, label, meta, production):
    contest_id, uuid, station_count, page_count = meta
    pdf = base / f"{label}.pdf"
    raw = subprocess.check_output(["pdftotext", "-layout", str(pdf), "-"], encoding="utf-8")
    pages = [x for x in raw.split("\f") if x.strip()]
    check(len(pages), page_count, "page count")
    district = production[contest_id]
    towns = {r["name"]:r for r in district["town_results"]}
    printed, stations, grouped, by_town = {}, [], defaultdict(list), defaultdict(list)
    town = None
    visual = {}
    for page, lines in enumerate(pages, 1):
        for line in lines.splitlines():
            cells = line.split()
            if len(cells) < 11 or not PCT.fullmatch(cells[-1]) or not all(NUM.fullmatch(x) for x in cells[-10:-1]):
                continue
            prefix = cells[:-10]
            a = [int(x.replace(",", "")) for x in cells[-10:-1]]
            one,two,valid,invalid,ballots,not_cast,issued,unused,electorate = a
            check([one+two,valid+invalid,ballots+not_cast,issued+unused], [valid,ballots,issued,electorate], line)
            pct = (Decimal(ballots)*100/electorate).quantize(Decimal(".01"), rounding=ROUND_HALF_UP)
            check(str(pct)+"%", cells[-1], line)
            if len(prefix)==1 and prefix[0] in [*towns,"總計"]:
                town=prefix[0]
                check(town in printed, False, town)
                printed[town]=a
                continue
            if not re.fullmatch(r"\d{3}", prefix[-1]):
                raise ValueError(line)
            n=prefix[-1]
            check(int(n), len(stations)+1, "continuous station ids")
            names=prefix[:-1]
            if not names:
                p,v=VISIBLE[label][int(n)]
                check(page,p,n)
                visual[n]=[p,v]
            elif len(names)==1:
                v=names[0]
            else:
                check(names[:-1],[town],n)
                v=names[-1]
            if town not in towns or v[-1] not in "村里":
                raise ValueError(line)
            s=[n,town,v,*a,cells[-1],page]
            stations.append(s)
            grouped[(town,v)].append(s)
            by_town[town].append(s)
    check(len(stations),station_count,label)
    check(set(printed),{*towns,"總計"},label)
    check(set(visual),{f"{n:03}" for n in VISIBLE[label]},label)
    for area, rows, prod in [("總計", stations, district), *((t,by_town[t],d) for t,d in towns.items())]:
        totals=sums(rows)
        check(totals,printed[area],area)
        check(totals[:2],[x["votes"] for x in sorted(prod["candidates"],key=lambda c:c["number"])],area)
        check({k:totals[TICKET.index(k)] for k in ("valid","invalid","ballots","electorate")},prod["turnout"],area)
    return {"contest_id":contest_id,
            "source":{"url":f"https://web.cec.gov.tw/api/file/{uuid}.pdf","sha256":hashlib.sha256(pdf.read_bytes()).hexdigest(),"pdf_page_count":page_count},
            "candidate_order":[x["name"] for x in sorted(district["candidates"], key=lambda c:c["number"])],
            "published_totals":printed, "village_labels_missing_from_text_layer":visual,
            "station_count":station_count,
            "station_columns":STATION, "village_columns":GROUP,
            "villages_count":len(grouped)}, stations, [[t,v,[r[0] for r in rr],*sums(rr)] for (t,v),rr in grouped.items()]

def write_rows(path, rows):
    path.write_text("[\n"+",\n".join(json.dumps(r,ensure_ascii=False,separators=(",",":")) for r in rows)+"\n]\n",encoding="utf-8")

def main():
    base,out=map(Path,sys.argv[1:])
    out.mkdir(parents=True,exist_ok=True)
    prod={r["id"]:r for r in json.loads((REPO/"assets/history-by-elections.json").read_text())["contests"]}
    data={}
    for label, meta in RACES.items():
        record,stations,groups=extract(base,label,meta,prod)
        record.update(station_file=f"{label}-stations.json",village_file=f"{label}-villages.json")
        write_rows(out/record["station_file"],stations)
        write_rows(out/record["village_file"],groups)
        if label == "hs":
            record["unresolved_village_name_crosswalk"] = {
                "上捷里": "Looks like 上捷里 in Form 8; do not canonicalize as 上館里 without confirming the same-period station assignment.",
                "□林里": "Only 林里 is legible; do not canonicalize as 雞林里 without confirming the same-period station assignment.",
                "水□村": "Second glyph is not confidently legible; do not canonicalize as 水磜村 without confirming the same-period station assignment."
            }
        else:
            record["station_assignment_evidence"] = {
                "source_url": "https://web.cec.gov.tw/api/file/fcf2a702-5456-45ab-b772-c439ec837734.pdf",
                "sha256": "82e32c7fbf42c6db2b17416f9154de0c6922c53610caf5062d4cef2ca4b98312",
                "source_page_by_station": {"161":5,"173":5,"193":6,"194":6},
                "note": "Official poll-station assignment list resolves the village names for these four station IDs. Do not conflate venue or address with the assignment."
            }
        data[label]=record
    (out/"research.json").write_text(json.dumps({"schema_version":1,"status":"research_only","poll_date":"2010-02-27","contests":data},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")

if __name__=="__main__":
    main()
