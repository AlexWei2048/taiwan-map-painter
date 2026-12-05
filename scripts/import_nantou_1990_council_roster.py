#!/usr/bin/env python3
"""Join transcribed Nantou council district/biography tables with original scan identifiers."""
import argparse
import csv
from collections import Counter
import hashlib
import json
from pathlib import Path
import re

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("districts", type=Path)
parser.add_argument("biographies", type=Path)
parser.add_argument("--scans", type=Path, help="optionally verify all source scan digests")
args = parser.parse_args()

with args.districts.open() as fp:
    districts = [dict(number=int(r["number"]), places_as_printed=r["places_as_printed"],
                      names_as_printed=r["names_as_printed"].split("、"))
                 for r in csv.DictReader(fp, delimiter="\t")]
with args.biographies.open() as fp:
    members = [dict(r, printed_page=int(r["printed_page"])) for r in csv.DictReader(fp, delimiter="\t")]
names = [name for district in districts for name in district["names_as_printed"]]
bio_names = [r["name"] for r in members]
if ([d["number"] for d in districts] != list(range(1, 8))
        or [len(d["names_as_printed"]) for d in districts] != [9, 7, 5, 6, 8, 1, 1]
        or len(set(names)) != 37 or Counter(names) != Counter(bio_names)
        or Counter(r["printed_sex"] for r in members) != {"男": 29, "女": 8}):
    parser.error("district and biography lists do not reconcile to the printed aggregate")
by_page = Counter(r["printed_page"] for r in members)
if by_page != {p: (1 if p in (9, 10, 28) else 2) for p in range(9, 29)}:
    parser.error("unexpected number of profiles on a scanned page")
refs = {
    "oath": {"print_page": 3, "scan": "0010.jpg", "sha256": "30615c22708c127a7f818af490f87fa3aa567b0ca2bf1188ee11b09a457d1ec3",
              "members_sworn_in_recorded_ceremony": 18},
    "classification": {"print_page": 7, "scan": "0014.jpg", "sha256": "4e158f97f6402ae112ec63a8ea717a6249164806b099b2d8aa8da611bf538a5a"},
    "district_roll": {"print_page": 8, "scan": "0015.jpg", "sha256": "b0eafd0fcce84120c9f7180ceb106844e14bf740fa2a3d1ff8492eeb95109b06"},
}
for r in [*refs.values(), *members]:
    if not re.fullmatch(r"\d{4}\.jpg", r["scan"]) or not re.fullmatch(r"[a-f0-9]{64}", r["sha256"]):
        parser.error("invalid scan identifier or digest")
    if args.scans and hashlib.sha256((args.scans / r["scan"]).read_bytes()).hexdigest() != r["sha256"]:
        parser.error(f"scan digest differs for {r['scan']}")
data = {
    "schema_version": 1, "county": "南投縣", "date": "1990-01-20", "office": "council", "term": 12,
    "vote_day_source": "https://web.cec.gov.tw/central/article/18789",
    "archive": {"volume": "018c-12-01", "catalog_url": "https://ntcc.digital.th.gov.tw/query.php?act=opendata",
                "scan_prefix": "https://digital.th.gov.tw/app.php?act=getimg&file=018c-12-01/018c-12-01-",
                **refs},
    "aggregate_as_printed": {"members": 37, "male": 29, "female": 8, "newly_elected": 20, "reelected": 17},
    "districts": districts, "members": members,
}
print(json.dumps(data, ensure_ascii=False, indent=2))
