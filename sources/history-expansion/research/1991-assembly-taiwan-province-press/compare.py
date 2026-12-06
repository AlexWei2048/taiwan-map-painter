"""Compare archival newspaper observations to the 1991 research baselines.
Run from repository root: python sources/history-expansion/research/1991-assembly-taiwan-province-press/compare.py
"""
from collections import defaultdict
from csv import DictReader
import json
from pathlib import Path

here = Path(__file__).resolve().parent
sources = Path("sources/history-expansion")
report = Path("reports/history-expansion-national-assembly-1991-aggregate-reconciliation.json")
fields = "registered_voters ballots_cast valid_votes invalid_votes".split()
genders = "candidates_total candidates_male candidates_female elected_total elected_male elected_female".split()
data = defaultdict(list)
minorities = {}
for path in sorted(sources.glob("national-assembly-1991-*-secondary-staging.json")):
    for row in json.loads(path.read_text())["districts"]:
        if row.get("county") is None:
            minorities[row["ballot"]] = row["statistics"]
        elif row["county"] not in {"臺北市", "高雄市", "金門縣", "連江縣"}:
            data[row["county"]].append(row["statistics"])
for key in ("taipei", "kaohsiung"):
    original = json.loads((sources / f"national-assembly-{key}-1991-official.json").read_text())
    data[original["county"]].append(original["countyRegionalStatistics"])
data["宜蘭縣"].extend(json.loads(report.read_text())["yilanSupplement"])
total = lambda rows: {key: sum(r[key] for r in rows) for key in fields}
base = {county: total(rs) for county, rs in data.items()}
base_province = total(base.values())
base_minority = total(minorities.values())
base_combined = total((base_province, base_minority))
with (here / "press-summary.csv").open() as f:
    rows = list(DictReader(f))
for row in rows:
    for key in fields + genders:
        row[key] = int(row[key]) if row[key] else None
    assert row["ballots_cast"] <= (row["registered_voters"] or row["ballots_cast"])
    if row["valid_votes"] is not None:
        assert row["ballots_cast"] == row["valid_votes"] + row["invalid_votes"]
    assert row["candidates_total"] == row["candidates_male"] + (row["candidates_female"] or 0)
    assert row["elected_total"] == row["elected_male"] + (row["elected_female"] or 0)

county_rows = [r for r in rows if r["scope"] == "county_regional"]
assert len(county_rows) == len(base) == 21
assert {r["printed_label"] for r in county_rows} == set(base)
comparison = []
for row in rows:
    scope, label = row["scope"], row["printed_label"]
    expected = {
        "county_regional": base.get(label),
        "regional_rollup": base_province,
        "province_plus_minority": base_combined,
        "minority_rollup": base_minority,
        "minority_mountain": minorities["mountain"],
        "minority_plains": minorities["plains"],
    }[scope]
    delta = {k: row[k] - expected[k] if row[k] is not None else None for k in fields}
    anomalies = {k: v for k, v in delta.items() if v != 0}
    comparison.append({"scope":scope,"label":label,"baseline":{k:expected[k] for k in fields},"delta":delta})
    if anomalies:
        print(label, anomalies, file=__import__("sys").stderr)
assert [(r["label"],r["delta"]["registered_voters"]) for r in comparison if r["delta"]["registered_voters"] not in (0,None)] == [("總計",-1),("宜蘭縣",10),("山胞選舉",-1)]
assert [r["label"] for r in comparison if r["delta"]["valid_votes"] is None] == ["臺中市"]
assert all(sum(r[k] or 0 for r in county_rows)==rows[1][k] for k in genders)
print(json.dumps({"source":{"title":"建國日報","issueDate":"1991-12-22","page":7,"locator":"版面左下表；不含当时台北市、高雄市及金门连江；区域21县市与两类少数民族另列","url":"https://ens.phlib.nat.gov.tw/df_ufiles/paper/pb199112/pb19911222_07.jpg","sha256":"86e7035a9085fd2dd6cdbf54f486475fa90f405f2faad150de9e1b12da99f8d8"},"date":"1991-12-21","office":"national-assembly","status":"secondary_contemporary_aggregate_crosscheck","comparison":comparison}, ensure_ascii=False, indent=2))
