"""Run with Python 3 and pdftotext: extract.py <directory containing four official PDFs>.
Write deterministic research JSON to stdout. Never writes into the formal dataset.
"""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[3]
DATE = "2010-02-27"
IDS = {
    "hl": "by:legislative:2010-02-27:花蓮县:all",
    "hs": "by:legislative:2010-02-27:新竹县:all",
    "ty": "by:legislative:2010-02-27:桃園县:3",
}
FILES = {
    "hl-v": "e18f85ef-6b25-44c9-9939-b5a36d54dd51",
    "hl": "0c9e6c9b-bcc1-4c37-8095-49e57bf509e0",
    "hs": "248a890d-c34b-4aa9-9567-35c0c2491c46",
    "ty": "8e225cb3-4362-4797-a70f-9a94f362e62d",
}
COUNTS = ("valid", "invalid", "ballots", "issued_not_cast", "issued", "unused", "electorate")
CORE = ("valid", "invalid", "ballots", "electorate")
SUM_KEYS = ("registered_male", "registered_female", "registered_total", "voted_male", "voted_female", "voted_total")
MIXED = {"022": ["民主里", "民治里"], "023": ["民族里", "民權里"], "029": ["主義里", "主睦里"]}

def num(s):
    return int(s.replace(",", ""))

def pct(a, b):
    return str((Decimal(a * 100) / b).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))

def expect(got, want, label):
    if got != want:
        raise ValueError(f"{label}: {got!r} != {want!r}")

def pages(dir, name):
    path = dir / f"{name}.pdf"
    return subprocess.check_output(["pdftotext", "-layout", str(path), "-"], text=True).split("\f")

def run(dir):
    actual = {d["id"]: d for d in json.loads((REPO / "assets/history-by-elections.json").read_text())["contests"]}
    known = actual[IDS["hl"]]
    towns = {r["name"]: r for r in known["town_results"]}
    registration = {}
    printed_register = {}
    for pg, page in enumerate(pages(dir, "hl"), 1):
        town = next((x for x in towns if re.search(r"花蓮縣\s*" + x + "選舉人人數確定統計表", page)), None)
        for l in page.splitlines():
            m = re.search(r"第(\d{3})投開票所.*?男\s*([\d,]+)\s*女\s*([\d,]+)\s*([\d,]+)\s*$", l)
            if m:
                n, *counts = m.groups()
                expect(n in registration, False, f"register duplicate {n}")
                registration[n] = (town, pg, *map(num, counts))
            if pg == 2 and (m := re.match(r"\s*(\S+)\s+男\s*([\d,]+)\s+女\s*([\d,]+)\s+([\d,]+)", l)):
                name, *counts = m.groups()
                printed_register[name] = list(map(num, counts))
    want_ids = [f"{i:03}" for i in range(1, 278)]
    expect(sorted(registration), want_ids, "register stations")
    rows = {}
    printed_votes = {}
    town = None
    for pg, page in enumerate(pages(dir, "hl-v"), 1):
        ls = page.splitlines()
        for i, l in enumerate(ls):
            p = l.split()
            if not p:
                continue
            if p[-1] in MIXED and not p[-1].endswith("%"):
                n = p[-1]
                expect(ls[i - 2].split()[-1], MIXED[n][0], f"first village {n}")
                expect(p[-2], MIXED[n][1], f"second village {n}")
                loc, rate, v = MIXED[n], ls[i - 1].split()[-1], ls[i - 1].split()[:-1]
            elif len(p) >= 11 and p[-1].endswith("%"):
                v, rate, labels = p[-11:-1], p[-1], p[:-11]
                if len(labels) == 1 and labels[0] in [*towns, "總計"]:
                    town = labels[0]
                    printed_votes[town] = list(map(num, v))
                    continue
                if not labels or not re.fullmatch(r"\d{3}", labels[-1]):
                    continue
                n, loc = labels[-1], [labels[-2]]
                if len(labels) == 3:
                    expect(labels[0], town, f"continued town {n}")
            else:
                continue
            expect(n in rows, False, f"duplicate station {n}")
            a = list(map(num, v))
            data = dict(zip(COUNTS, a[3:]))
            b = data
            expect([sum(a[:3]), b["valid"]+b["invalid"], b["ballots"]+b["issued_not_cast"], b["issued"]+b["unused"]],
                   [b[k] for k in ("valid","ballots","issued","electorate")], f"ballot identities {n}")
            expect(pct(b["ballots"], b["electorate"])+"%", rate, f"turnout {n}")
            rtown, rp, male, female, total = registration[n]
            expect((rtown, male+female,total), (town,b["electorate"],b["electorate"]), f"independent registration {n}")
            rows[n] = {"station": n, "town": town, "villages_printed": loc, "candidate_votes_by_number": a[:3], **b,
                       "registered_male": male, "registered_female": female, "turnout_pct_printed": rate,
                       "returns_pdf_page": pg, "register_pdf_page": rp}
    expect(sorted(rows), want_ids, "returns stations")

    def sum_rows(ss):
        return [sum(r["candidate_votes_by_number"][i] for r in ss) for i in range(3)] + [sum(r[k] for r in ss) for k in COUNTS]

    def validate_totals(name, ss, original):
        values = sum_rows(ss)
        expect(values, printed_votes[name], f"printed returns {name}")
        expect([sum(r["registered_male"] for r in ss), sum(r["registered_female"] for r in ss), values[-1]], printed_register[name], f"printed registration {name}")
        expect(values[:3], [c["votes"] for c in sorted(original["candidates"], key=lambda c: c["number"])], f"main votes {name}")
        expect({k: values[3+COUNTS.index(k)] for k in CORE},
               {k: original["turnout"][k] for k in CORE}, f"main core counts {name}")

    validate_totals("總計", list(rows.values()), known)
    for town, orig in towns.items():
        validate_totals(town, [r for r in rows.values() if r["town"] == town], orig)
    grouped = defaultdict(list)
    for r in rows.values():
        grouped[(r["town"], tuple(r["villages_printed"]))].append(r)
    groups = [{"town": t, "villages_printed": v, "is_mixed_village_group": len(v)>1,
               "stations": [r["station"] for r in rr],
               "candidate_votes_by_number": sum_rows(rr)[:3], **dict(zip(COUNTS, sum_rows(rr)[3:])),
               "registered_male": sum(r["registered_male"] for r in rr),
               "registered_female": sum(r["registered_female"] for r in rr),
               "can_use_as_single_village_election_total": len(v)==1 and not any(mixed_t==t and v[0] in mix for mixed_t,mix in grouped if len(mix)>1)}
              for (t,v),rr in grouped.items()]
    sex = []
    for sh in ("hs", "ty"):
        race = actual[IDS[sh]]
        orig = {r["name"]:r for r in race["town_results"]}
        orig["總計"] = race
        totals = None
        collected = []
        for pg, page in enumerate(pages(dir, sh), 1):
            for l in page.splitlines():
                p = l.split()
                if len(p)<13 or not p[-1].endswith("%"):
                    continue
                name, a,b,c,d,e,f,g,h,i,j,k,m = p[-13:]
                ma, fe, rt, vm, vf, vt = map(num,(a,b,c,f,g,h))
                expect([ma+fe,vm+vf], [rt,vt], f"gender sums {sh}/{name}")
                expect([pct(n,de)+"%" for n,de in ((ma,rt),(fe,rt),(vm,vt),(vf,vt),(vm,ma),(vf,fe))], [d,e,i,j,k,m], f"gender percentages {sh}/{name}")
                expect(rt, orig[name]["turnout"]["electorate"], f"main electorate {sh}/{name}")
                entry = {"town": name, "pdf_page": pg, **dict(zip(SUM_KEYS, (ma,fe,rt,vm,vf,vt))),
                         "source_reported_percentage": dict(zip(("male_share_registered","female_share_registered","male_share_voted","female_share_voted","male_turnout","female_turnout"), (d,e,i,j,k,m))), "main_cast_ballots": orig[name]["turnout"]["ballots"],
                         "reported_voters_minus_cast_ballots": vt-orig[name]["turnout"]["ballots"]}
                if name=="總計":
                    totals = entry
                else:
                    collected.append(entry)
        expect({r["town"] for r in collected}, set(orig)-{"總計"}, f"gender coverage {sh}")
        if totals:
            expect([sum(r[k] for r in collected) for k in SUM_KEYS], [totals[k] for k in SUM_KEYS], f"gender contest sums {sh}")
        sex.append({"contest_id": IDS[sh], "source_id": sh, "district_total_printed": totals, "town_rows": collected})
    return {"schema_version": 1, "status": "research_only", "poll_date": DATE,
            "sources": {s: {"url": f"https://web.cec.gov.tw/api/file/{u}.pdf", "sha256": sha256((dir/f"{s}.pdf").read_bytes()).hexdigest()} for s,u in FILES.items()},
            "hualien": {"contest_id": IDS["hl"], "candidate_order": ["施勝郎", "蕭美琴", "王廷升"],
                        "stations": list(rows.values()), "village_groups": groups},
            "sex_turnout": sex}

if __name__ == "__main__":
    result = run(Path(sys.argv[1]))
    if len(sys.argv) == 2:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        output = Path(sys.argv[2])
        output.mkdir(parents=True, exist_ok=True)
        def write(name, data):
            payload = "[\n" + ",\n".join(json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in data) + "\n]" if isinstance(data, list) else json.dumps(data, ensure_ascii=False, indent=2)
            (output / name).write_text(payload + "\n", encoding="utf-8")
        stations = result["hualien"].pop("stations")
        result["hualien"]["station_files"] = []
        for i in range(0, len(stations), 93):
            chunk = stations[i:i+93]
            name = f"hualien-stations-{chunk[0]['station']}-{chunk[-1]['station']}.json"
            result["hualien"]["station_files"].append(name)
            write(name, chunk)
        write("hualien-village-groups.json", result["hualien"].pop("village_groups"))
        result["hualien"]["village_groups_file"] = "hualien-village-groups.json"
        write("research.json", result)
