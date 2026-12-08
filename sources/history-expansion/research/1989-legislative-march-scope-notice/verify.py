"""Verify March 1989 regional district notice against the fixed September evidence."""
import argparse
import csv
import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
ZH = "一二三四五六七八九十"


def district_label(value):
    if value < 11:
        return ZH[value-1]
    if value < 20:
        return "十" + ZH[value-11]
    return "二十" + ("一" if value == 21 else "")


def csv_rows(path):
    with path.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--march-pdf", type=Path, required=True)
    ap.add_argument("--september-csv", type=Path, required=True)
    args = ap.parse_args()
    src = json.loads((HERE / "source.json").read_text())
    assert digest(args.march_pdf) == src["publication"]["sha256"]
    assert digest(args.september_csv) == src["laterNotice"]["comparisonSha256"]
    prior = {(r["group"], r["scope_key"]):r for r in csv_rows(args.september_csv) if r["office"] == "legislative"}
    archive = json.loads((ROOT / "sources/history-expansion/legislative-1989-secondary-staging.json").read_text())
    archive_keys = {x["district"].replace("臺","台") for x in archive["contests"] if x["electorate"] == "regional"}
    rows = csv_rows(HERE / "regions.csv")
    seen, city_towns = set(), set()
    for r in rows:
        area = r["area_raw"]
        n = int(r["district_no"])
        old_name = f"{area}第{district_label(n)}選舉區"
        assert old_name not in seen and old_name in archive_keys, old_name
        seen.add(old_name)
        places = r["components_raw"].split("、")
        match_key = places[0] if area == "台灣省" else old_name
        assert places == prior[area,match_key]["scope_names"].split("；"), r
        if area != "台灣省":
            assert not city_towns.intersection(places), r
            city_towns.update(places)
        assert int(r["printed_page"]) == (32 if area == "台灣省" and n <= 14 else 33)
    assert len(seen) == len(rows) == 25 and len(city_towns) == 27
    assert archive_keys - seen == {"福建省選舉區"}
    tasks = {r["taskId"]:r for r in json.loads((ROOT / "reports/backfill-task-library.json").read_text())["records"]}
    for r in src["taskMappings"]:
        assert all(tasks[r["taskId"]][k] == r[k] for k in ("county", "field"))
    assert len(src["taskMappings"]) == 23
    print("25/25 district order and scopes match the September notice; 27 historical city subdivisions; 23 audit tasks linked.")


if __name__ == "__main__":
    main()
