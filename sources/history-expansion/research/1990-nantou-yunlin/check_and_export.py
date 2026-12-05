#!/usr/bin/env python3
"""Verify research-only extracts and export UTF-8 CSVs. No deployment or production writes."""
import argparse
from collections import Counter
import csv
import hashlib
import io
import json
from pathlib import Path

here = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--write-csv", action="store_true")
parser.add_argument("--nantou-scans", type=Path)
parser.add_argument("--yunlin-scans", type=Path)
args = parser.parse_args()


def read(name):
    return json.loads((here / name).read_text(encoding="utf-8"))


def check(value, reason):
    if not value:
        raise SystemExit(reason)


def emit(filename, rows):
    fields = list(rows[0])
    out = io.StringIO(newline="")
    w = csv.DictWriter(out, fields, lineterminator="\n")
    w.writeheader()
    w.writerows(rows)
    expected = out.getvalue().encode("utf-8")
    path = here / filename
    if args.write_csv:
        path.write_bytes(expected)
    else:
        check(path.read_bytes() == expected, f"{filename} does not match reviewed JSON")


nantou = read("nantou-1990-council.json")
yunlin = read("yunlin-1990-council-and-kouhu.json")
scope = read("council-1990-applicability.json")
check(nantou["date"] == yunlin["date"] == scope["batch_date"] == "1990-01-20", "mixed voting dates")
check(nantou["county"] == "南投縣" and yunlin["county"] == "雲林縣", "misidentified county")
members = nantou["members"]
districts = nantou["districts"]
seen = [name for d in districts for name in d["names_as_printed"]]
check([len(d["names_as_printed"]) for d in districts] == [9, 7, 5, 6, 8, 1, 1], "wrong Nantou district counts")
check(len(set(seen)) == 37 and Counter(seen) == Counter(x["name"] for x in members),
      "Nantou district and biography lists do not agree")
check(Counter(x["printed_sex"] for x in members) == {"男": 29, "女": 8}, "Nantou printed sex tally mismatch")
check(nantou["archive"]["oath"]["members_sworn_in_recorded_ceremony"] == 18, "oath not sourced")
check(nantou["aggregate_as_printed"]["members"] == 37 and
      sum(nantou["aggregate_as_printed"][k] for k in ("newly_elected", "reelected")) == 37, "Nantou totals")
check(Counter(m["printed_page"] for m in members) == {p: 1 if p in (9, 10, 28) else 2 for p in range(9, 29)},
      "Nantou biography page mapping")
if args.nantou_scans:
    for obj in [*members, *(nantou["archive"][k] for k in ("classification", "district_roll", "oath"))]:
        check(hashlib.sha256((args.nantou_scans / obj["scan"]).read_bytes()).hexdigest() == obj["sha256"],
              f"incorrect Nantou original: {obj['scan']}")
groups = {n: d["number"] for d in districts for n in d["names_as_printed"]}
emit("nantou-1990-council.csv",
     [dict(vote_date=nantou["date"], county=nantou["county"], office="council", term=12,
           district_number_as_printed=groups[m["name"]], name=m["name"], printed_sex=m["printed_sex"],
           printed_page=m["printed_page"], source_url=nantou["archive"]["scan_prefix"] + m["scan"],
           sha256=m["sha256"], verification_status="archive_crosschecked")
      for m in members])
council = yunlin["council"]
names = council["seating_names"]
check(len(set(names)) == len(names) == council["members_as_printed"] == 43, "Yunlin term name count")
check(council["officers"] == names[:2] and council["reelected_as_printed"] + council["newly_elected_as_printed"] == 43,
      "Yunlin chair inclusion or printed total mismatch")
links = {x["printed_page"]: x for x in council["pages"]}
check(set(links) == {6, 7, 8}, "Yunlin printed page linkage")
if args.yunlin_scans:
    for m in links.values():
        scan = m["url"].split("-")[-1]
        check(hashlib.sha256((args.yunlin_scans / scan).read_bytes()).hexdigest() == m["sha256"],
              f"incorrect Yunlin original: {scan}")
emit("yunlin-1990-council.csv",
     [dict(vote_date=yunlin["date"], county=yunlin["county"], office="council", term=12, name=n,
           meeting_seat_number_not_ballot_number=i, printed_page=6,
           seating_source_url=links[6]["url"], verification_status="contemporary_seating_and_minutes")
      for i, n in enumerate(names, 1)])
k = yunlin["kouhu"]
check(k["town"] == "口湖鄉" and k["term"] == 11 and k["winner"] == "楊保雄", "mis-scoped Kouhu records")
check(k["ballots_cast"] == k["valid_votes"] + k["invalid_votes"] and
      f'{100*k["ballots_cast"]/k["registered_voters"]:.2f}' == k["turnout_as_printed"], "Kouhu turnout does not reconcile")
emit("kouhu-1990-township.csv",
     [dict(vote_date=yunlin["date"], county=yunlin["county"], office="township", term=k["term"], town=k["town"],
           registered_voters=k["registered_voters"], ballots_cast=k["ballots_cast"], valid_votes=k["valid_votes"],
           invalid_votes=k["invalid_votes"], turnout_percent_as_printed=k["turnout_as_printed"], winner=k["winner"],
           candidate_count=k["candidate_count"], printed_pages="44–45", source_url=k["yearbook"],
           verification_status="yearbook_and_town_chronicle")])
check(len(scope["records"]) == 4 and all(r["other_regular_polling_date"] != scope["batch_date"] and r["not_applicable_to_batch"] for r in scope["records"]),
      "misstated scope comparison")
print("Verified: 37 Nantou name/sex records across 7 groups; 43 Yunlin term names; 4/4 Kouhu turnout fields; four scope decisions.")
