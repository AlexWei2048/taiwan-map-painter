"""Reconcile handwritten transcription of 1991 CEC notice; optionally verify source PDF SHA-256."""
import argparse
import collections
import csv
import hashlib
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
CROSSWALK = ROOT / "sources/history-expansion/national-assembly-1991-1996-regional-scope-crosswalk.json"
ROSTER = ROOT / "reports/history-expansion-national-assembly-1991-roster-inventory.json"
QUOTAS = ROOT / "sources/history-expansion/research/1991-assembly-women-legal-quota/quota-evidence.json"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def tsv(name):
    with (HERE / name).open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream, delimiter="\t"))


def canonical(county):
    return county.replace("臺", "台")


def base(town):
    return re.sub("[鄉鎮市區]$", "", canonical(town))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pdf", type=Path)
    parser.add_argument("--write-comparison", action="store_true")
    args = parser.parse_args()
    metadata = read(HERE / "source.json")
    if args.pdf:
        assert hashlib.sha256(args.pdf.read_bytes()).hexdigest() == metadata["publication"]["sha256"]
    groups, districts = tsv("groups.tsv"), tsv("districts.tsv")
    existing_groups = {canonical(x["countyOfficial"]): x for x in read(QUOTAS)["regionalGroups"]}
    existing = {(canonical(x["county"]), x["number"]): x for x in read(ROSTER)["districts"]}
    ref = {(canonical(x["county"]), x["number"]): x for x in read(CROSSWALK)["districts"]}
    seen = set()
    sums = collections.defaultdict(int)
    names = collections.defaultdict(set)
    changes = []
    whole, town_count = 0, 0
    for item in districts:
        county, no = item["county_raw"], int(item["district_no"]) if item["district_no"] else None
        seats, page = int(item["seats"]), int(item["printed_page"])
        key = (county, no)
        assert key not in seen and key in existing and 21 <= page <= 23 and seats > 0, item
        assert seats == existing[key]["elected"], (item, existing[key])
        matching_quota = next(x for x in existing_groups[county]["districts"] if x["number"] == no)
        assert seats == matching_quota["seats"], item
        sums[county] += seats
        seen.add(key)
        if item["scope_type"] == "whole_county_city":
            assert not item["towns_raw"] and no is None
            whole += 1
            continue
        assert item["scope_type"] == "listed" and no is not None and item["towns_raw"]
        towns = item["towns_raw"].split("、")
        stems = {base(t): t for t in towns}
        assert len(stems) == len(towns) and not names[county].intersection(stems), item
        names[county].update(stems)
        town_count += len(towns)
        reference = {base(x["rawName"]): x["rawName"] for x in ref[key]["reference1996TownScope"]}
        raw_difference = [[t, reference[base(t)]] for t in towns if base(t) in reference and reference[base(t)] != t]
        only_notice = [t for t in towns if base(t) not in reference]
        only_reference = [t for t in reference.values() if base(t) not in stems]
        if raw_difference or only_notice or only_reference:
            changes.append({"county_raw": county, "district_no": no, "printed_page": page,
                            "matching_stem_raw_differences": raw_difference, "only_1991_notice": only_notice,
                            "only_1996_digital_reference": only_reference})
    assert seen == set(existing) == set(ref) and (len(seen), whole, town_count) == (56, 9, 299)
    assert sum(sums.values()) == 219 and len(groups) == len(sums) == len(existing_groups) == 25
    quotes = 0
    group_keys = set()
    for x in groups:
        county, seats = x["county_raw"], int(x["seats"])
        assert county not in group_keys and seats == sums[county] == existing_groups[county]["seats"], x
        group_keys.add(county)
        legal_min = 0 if seats < 5 else max(1, seats // 10)
        if x["printed_women_min"]:
            assert int(x["printed_women_min"]) == legal_min
            quotes += int(x["printed_women_min"])
        else:
            assert legal_min == 0  # blank in scan, not printed as 0
        assert legal_min == existing_groups[county]["womenReservedSeatsDerived"], x
    assert quotes == 19
    counts = {"districts": len(seen), "county_groups": len(groups), "regional_seats": sum(sums.values()),
              "printed_women_minimum_seats": quotes, "explicit_quota_groups": sum(bool(x["printed_women_min"]) for x in groups),
              "explicit_town_memberships": town_count, "whole_county_city_districts": whole,
              "districts_with_1996_raw_name_differences": len(changes)}
    result = {"method": "For explicitly listed towns compare raw names after 台/臺 and trailing administrative suffix normalization solely to identify counterparts; compare a later digital file, not a later legal notice. Do not auto-map unmatched names or infer boundary changes.", "counts": counts, "differences": changes}
    comparison = HERE / "comparison.json"
    if args.write_comparison:
        comparison.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    else:
        assert result == read(comparison)
    print(json.dumps(counts, ensure_ascii=False))


if __name__ == "__main__":
    main()
