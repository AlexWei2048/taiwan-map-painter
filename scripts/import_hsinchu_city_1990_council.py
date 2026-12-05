#!/usr/bin/env python3
"""Join the published CEC citywide row with the council's third-term roster.

Pass the original CEC PDF and a TSV of the council's third-term name and
officer/member rows, transcribed in site order. Keep the original writing.
Only election-wide quantities and roster names enter the audit.
"""
import argparse
import hashlib
import json
import pathlib
import re
import subprocess

CEC_URL = "https://web.cec.gov.tw/api/file/5405a8b6-a012-4cc9-8d73-6cd3efbad85d.pdf"
CEC_SHA = "b328251fed289bd46d16bfa311dec0ce0a9e0709dabff86fa268bfbc3f702140"
COUNCIL_URL = "https://www.hsinchu-cc.gov.tw/tc/history.aspx?mid=103"
CHRONICLE_URL = "https://www.hsinchu-cc.gov.tw/TC/page.aspx?mid=24"

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("pdf", type=pathlib.Path)
parser.add_argument("roster", type=pathlib.Path)
args = parser.parse_args()
if hashlib.sha256(args.pdf.read_bytes()).hexdigest() != CEC_SHA:
    parser.error("CEC PDF differs from the reviewed original")
raw = subprocess.check_output(["pdftotext", "-layout", str(args.pdf), "-"], text=True)
row = next((line for line in raw.splitlines() if "第三屆議員選舉" in line), "")
match = re.search(r"79\.01\.20\s+([\d,]+)\s+([\d,]+)\s+(\d+\.\d+)\s+當選議員\s*(\d+)\s*名", row)
if not match:
    parser.error("missing reviewed third-term row")
registered, cast, rate, winners = match.groups()
names = []
for line in args.roster.read_text().splitlines():
    name, role = line.split("\t")
    if not re.fullmatch(r"[\u3400-\u9fff]{2,6}", name) or role != ("officer" if len(names) < 2 else "member"):
        parser.error("unexpected name or ordering in council roster")
    names.append(name)
if len(names) != int(winners) or len(set(names)) != len(names):
    parser.error("CEC and council roster counts do not agree")
record = {
    "schema_version": 1, "county": "新竹市", "office": "council",
    "date": "1990-01-20", "term": 3,
    "source": {"url": CEC_URL, "pdf_page": 1, "sha256": CEC_SHA},
    "registered_voters": int(registered.replace(",", "")),
    "ballots_cast": int(cast.replace(",", "")), "turnout_as_printed": rate,
    "winner_count": int(winners),
    "roster": {"url": COUNCIL_URL, "chronicle_url": CHRONICLE_URL,
               "term_selection": "第3屆", "names_as_printed": names},
}
print(json.dumps(record, ensure_ascii=False, indent=2))
