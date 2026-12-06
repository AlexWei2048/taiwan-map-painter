#!/usr/bin/env python3
"""From the repo root: python3 PATH/check.py [--workbook /path/to/3-9.xls]."""
import argparse
from collections import Counter
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--workbook", type=Path, help="Optional official workbook (requires xlrd)")
args = parser.parse_args()
data = json.loads((HERE / "county-profiles.json").read_text())
source = data["source"]
baseline = json.loads((ROOT / "assets/history-local-1994-council.json").read_text())
d1990, d1994 = data["records"]
stat = d1994["statistics"]
if args.workbook:
    import xlrd
    assert hashlib.sha256(args.workbook.read_bytes()).hexdigest() == source["member_sha256"]
    sheet = xlrd.open_workbook(str(args.workbook)).sheet_by_name(source["sheet"])
    for row, record in enumerate(data["records"], start=19):
        assert sheet.row_values(row - 1) == record["raw_cells"]
        assert record["source_cells"] == f"A{row}:Q{row}"

def rate(a, b):
    return (Decimal(a) * 100 / b).quantize(Decimal(".01"), rounding=ROUND_HALF_UP)

for rec in data["records"]:
    s, raw = rec["statistics"], rec["raw_cells"]
    assert date(raw[2]+1911, raw[3], raw[4]).isoformat() == rec["election_date"]
    assert raw[0] == f'第{rec["term"]}屆'
    assert list(s.values()) == raw[5:15]
    assert 0 <= s["ballots_cast"] <= s["registered_voters"]
    assert s["ballots_cast"] == s["valid_votes"] + s["invalid_votes"]
    assert s["candidate_count"] == s["male_candidates"] + s["female_candidates"]
    assert s["elected_count"] == s["male_elected"] + s["female_elected"]
    assert rate(s["ballots_cast"], s["registered_voters"]) == Decimal(str(rec["printed_rates_pct"]["turnout"])) == Decimal(str(raw[15]))
    assert rate(s["elected_count"], s["candidate_count"]) == Decimal(str(rec["printed_rates_pct"]["elected_to_candidates"])) == Decimal(str(raw[16]))

districts = sorted((d for d in baseline["districts"] if d["county"] == data["county"]), key=lambda d: d["number"])
assert [d["number"] for d in districts] == list(range(1, 8))
candidates = [c for district in districts for c in district["candidates"]]
elected = [c for c in candidates if c[5]]
assert sum(d["valid_votes"] for d in districts) == sum(c[2] for c in candidates) == stat["valid_votes"]
assert len(candidates) == stat["candidate_count"]
assert sum(d["seats"] for d in districts) == len(elected) == stat["elected_count"]
candidate_sex = Counter(c[4] for c in candidates)
elected_sex = Counter(c[4] for c in elected)
assert candidate_sex == {"男":45, "女":9, "":19}
assert elected_sex == {"男":stat["male_elected"], "女":stat["female_elected"]}
assert stat["male_candidates"] >= candidate_sex["男"] and stat["female_candidates"] >= candidate_sex["女"]
# Counties which acquire published statistics later must agree with this evidence.
for profile in baseline["verified_county_profiles"]:
    if profile["county"] == data["county"]:
        assert all(profile.get(k) == stat[k] for k in stat)

conflict = data["unresolved_1990_elected_sex_split"]
prior = json.loads((ROOT / conflict["term_roster_reference"]).read_text())
s1990 = d1990["statistics"]
assert len(prior["members"]) == s1990["elected_count"] == prior["aggregate_as_printed"]["members"]
assert conflict["yearbook"] == {"male":s1990["male_elected"], "female":s1990["female_elected"]}
assert conflict["term_roster"] == {k:prior["aggregate_as_printed"][k] for k in ("male","female")}
assert Counter(m["printed_sex"] for m in prior["members"]) == {"男":29,"女":8}
assert conflict["yearbook"] != conflict["term_roster"]
print("Verified two official county aggregates; 1994: 7 districts, 73 candidates, 37 elected, 271015 valid votes. 1990 elected sex split remains unresolved.")
