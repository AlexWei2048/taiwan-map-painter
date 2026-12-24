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
# The archived 2026-12-06 roster had 19 blanks. Reproduce that exact
# historical observation by reversing only the independently adjudicated
# 19 non-elected candidate fields; never relax the original baseline check.
proof = json.loads((ROOT / "sources/history-expansion/research/1994-nantou-council-gender-exhaustion/evidence.json").read_text())
assert (proof["county"], proof["year"], proof["office"], proof["election_date"]) == (data["county"], 1994, "council", d1994["election_date"])
assert proof["source_original_row"] == d1994["raw_cells"]
assert proof["source_sha256"] == source["member_sha256"]
assert proof["source_archive_sha256"] == source["archive_sha256"]
assert hashlib.sha1(b"blob " + str(len((HERE / "county-profiles.json").read_bytes())).encode() + bytes([0]) + (HERE / "county-profiles.json").read_bytes()).hexdigest() == proof["source_prior_accepted_record_blob"]
assert proof["method"] == "official_county_non_elected_gender_exact_residual"
targets = {(x["district"], x["ballot_number"]): x for x in proof["targets"]}
assert len(targets) == len(proof["targets"]) == 19
restored = []
seen = set()
for d in districts:
    assert len({c[0] for c in d["candidates"]}) == len(d["candidates"])
    assert sum(c[2] for c in d["candidates"]) == d["valid_votes"]
    assert sum(c[5] for c in d["candidates"]) == d["seats"]
    assert d["ballots_cast"] == d["valid_votes"] + d["invalid_votes"]
    for c in d["candidates"]:
        key = (d["number"], c[0])
        evidence = d.get("gender_sources", {}).get(str(c[0]), {})
        if key in targets:
            target = targets[key]
            assert (target["electorate"], target["name"], target["votes"], target["party"], target["elected"]) == (d["electorate"], c[1], c[2], c[3], c[5])
            assert target["previous_gender"] == "" and c[4] == "男" and c[5] is False
            assert (evidence["method"], evidence["source_sha256"], evidence["value"]) == (proof["method"], proof["source_sha256"], "男")
            seen.add(key)
            restored.append(target["previous_gender"])
        else:
            assert evidence.get("method") != proof["method"]
            restored.append(c[4])
assert seen == set(targets)
assert Counter(restored) == {"男":45, "女":9, "":19}
assert candidate_sex == {"男":stat["male_candidates"], "女":stat["female_candidates"]}
assert elected_sex == {"男":stat["male_elected"], "女":stat["female_elected"]}
lost = [c for c in candidates if not c[5]]
assert len(lost) == 36
female_losers = [(d["number"], c[0], c[1]) for d in districts for c in d["candidates"] if c[4] == "女" and not c[5]]
assert female_losers == [(x["district"], x["ballot"], x["name"]) for x in proof["independent_identity_evidence"]]
assert len(female_losers) == stat["female_candidates"] - stat["female_elected"] == 3
assert candidate_sex["男"] - elected_sex["男"] - len(targets) == 14
for k in ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes"):
    assert sum(d[k] for d in districts) == stat[k] == proof["integrity"][k]
# Exact unchanged candidate fields (including each existing incumbency source).
projection = [{"number":d["number"], "electorate":d["electorate"], "scope":d["scope"],
               "candidates":[[None if i == 4 else v for i, v in enumerate(c)] for c in d["candidates"]],
               "incumbent_sources":d["incumbent_sources"]} for d in districts]
assert hashlib.sha256(json.dumps(projection, ensure_ascii=False, separators=(",", ":")).encode()).hexdigest() == proof["integrity"]["immutable_candidate_projection_sha256"]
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
