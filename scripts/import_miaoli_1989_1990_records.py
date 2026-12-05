#!/usr/bin/env python3
"""Rebuild the Miaoli early-election evidence from the yearbook and roster transcripts."""
import argparse
import csv
import hashlib
import json
import pathlib
import re
import subprocess


YEARBOOK = "https://webws.miaoli.gov.tw/Download.ashx?icon=.pdf&n=MTEy5bm057Wx6KiI5bm05aCxICg3MykucGRm&u=LzAwMS9VcGxvYWQvNDE1L3JlbGZpbGUvOTczMi83ODg4NjUvMWUwOGIxN2ItZGI1My00ZDJkLWE5MDAtODA4YjlhMWNjYzRlLnBkZg%3D%3D"
SHA256 = "ed9d9b32816f98901f8198ea24e21ac5ec6eda49116e4553c779e5b33f0abecb"
BASE = "https://digital.th.gov.tw/app.php?act=getimg&file=016z-12-01/016z-12-01-"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("pdf", type=pathlib.Path)
parser.add_argument("districts", type=pathlib.Path)
parser.add_argument("biographies", type=pathlib.Path)
args = parser.parse_args()
if hashlib.sha256(args.pdf.read_bytes()).hexdigest() != SHA256:
    parser.error("yearbook does not match reviewed PDF")


def pdf_text(page):
    return subprocess.check_output(
        ["pdftotext", "-layout", "-f", str(page), "-l", str(page), str(args.pdf), "-"],
        text=True,
    )


def parse_row(office, table, page, date, term, row_number):
    left, right = pdf_text(page), pdf_text(page + 1)
    if f"表 {table}" not in left or f"Table {table}" not in right:
        parser.error(f"incorrect table for {office}")
    date_fields = r"\s+".join(date.split())
    match = re.search(rf"^.*?{term}(?:th|st) Term\s+{date_fields}\s+([\d,]+)\s+(\d+)\s+(\d+)\s+([\d－]+)", left, re.M)
    if not match:
        parser.error(f"wrong date or term for {office}")
    eligible, total, men, women = [int(s.replace(",", "").replace("－", "0")) for s in match.groups()]
    returns = [m.groups() for line in right.splitlines() if (m := re.fullmatch(r" *([\d,]+) +([\d,.]+) +([\d,.]+) +(.*?) +(\d+\.\d+)(?: +([\d.…]+))? *", line))]
    ballots, valid, invalid, winner_info, turnout, winner_share = returns[row_number]
    out = dict(date="1989-12-02" if office == "mayor" else "1990-01-20", term=term,
               table=table, pdf_pages=[page, page + 1], printed_pages=[page - 14, page - 13],
               registered_voters=eligible, ballots_cast=int(ballots.replace(",", "")),
               turnout_as_printed=turnout, candidate_count=total, candidate_male_count=men,
               candidate_female_count=women)
    if valid != "...":
        out.update(valid_votes=int(valid.replace(",", "")), invalid_votes=int(invalid.replace(",", "")))
    if office == "mayor":
        out["winner_as_printed"] = winner_info.split()[0]
    elif office == "council":
        out["winner_count"], out["winner_male_count"], out["winner_female_count"] = map(int, winner_info.split())
    else:
        out["winner_share_as_printed"] = winner_share
    return out


profiles = {
    "mayor": parse_row("mayor", "3-8", 116, "78 12 2", 11, 2),
    "council": parse_row("council", "3-9", 118, "79 1 20", 12, 2),
    "township": parse_row("township", "3-11", 122, "79 1 20", 11, 1),
}
districts = []
with args.districts.open() as fp:
    for number, place, names in csv.reader(fp, delimiter="\t"):
        districts.append(dict(number=int(number), place_as_printed=place, names_as_printed=names.split("、")))
with args.biographies.open() as fp:
    biographies = []
    for row in csv.DictReader(fp, delimiter="\t"):
        row["printed_page"] = int(row["printed_page"])
        biographies.append(row)
archive = {
    "volume": "016z-12-01",
    "catalog": "https://mcc.digital.th.gov.tw/query.php?act=opendata",
    "modern_roster": "https://www.mcc.gov.tw/imgtxt_list.php?menu=&typeid=2618",
    "scan_prefix": BASE,
    "districts_scan": {"page": 39, "scan": "0039.jpg", "sha256": "59b814da58a5406170223082e65f235d45bfc795edabf037181ec82469db1219"},
    "summary_scan": {"page": 41, "scan": "0043.jpg", "sha256": "09868988e137a0332c959d7fb7f2b0572b1f3373432f11dd78d354bef8c07f32"},
    "oath_scan": {"page": 33, "scan": "0031.jpg", "sha256": "d013fcec4dc21fe05da70bb6767850d0df1349018c206fdbf75e88546103c3b3"},
    "comparison": {"printed_district_name": "洪木桂", "adopted_name": "洪木貴", "district": 3, "biography_page": 20},
    "newly_elected": 25, "reelected": 13,
    "districts": districts, "biographies": biographies,
}
result = dict(schema_version=1, county="苗栗縣", yearbook={"url": YEARBOOK, "sha256": SHA256}, profiles=profiles, council_archive=archive)
print(json.dumps(result, ensure_ascii=False, indent=2))
