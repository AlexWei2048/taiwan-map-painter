from collections import Counter
from pathlib import Path
import csv
import json
import sys

folder = Path(__file__).parent
evidence = json.loads((folder / "evidence.json").read_text())

def read(path):
    with Path(path).open() as f:
        return list(csv.DictReader(f, delimiter="\t"))

rows = read(folder / "cec-gazette-list10.tsv")
assert [int(row["nomination_rank"]) for row in rows] == list(range(1, 148))
assert {row["list_number"] for row in rows} == {"10"}
assert len({row["name_official"] for row in rows}) == 147
assert Counter(row["gender_as_printed"] for row in rows) == {"男": 112, "女": 35}
for page, column, first, last in evidence["final_bulletin"]["columns"]:
    assert all((r["bulletin_pdf_page"], r["bulletin_column"]) == (str(page), column)
               for r in rows[first-1:last])
assert rows[38]["name_official"] == "陳元利"
assert rows[119]["name_official"] == "簡良鑑"
assert not any(row["name_official"] == "張美麗" for row in rows)
asset = json.loads(Path("assets/history-national-assembly-2005.json").read_text())
existing = next(item for item in asset["lists"] if item["number"] == 10)
winners = [row["name_official"] for row in rows if row["certified_elected"] == "true"]
assert len(winners) == evidence["certification"]["initial_seats"] == existing["seats"] == 117
assert winners == [m["name"] for m in existing["members"]]

if len(sys.argv) > 1:
    all_rows = rows + [row for path in sys.argv[1:] for row in read(path)]
    keys = [(int(row["list_number"]), int(row["nomination_rank"])) for row in all_rows]
    expected = evidence["series"]["final_nomination_counts_by_number"]
    assert sorted(keys) == [(number, rank) for number, count in enumerate(expected, 1)
                            for rank in range(1, count+1)]
    assert len(keys) == evidence["series"]["final_nomination_total"] == 686
    results = Counter(int(row["list_number"]) for row in all_rows if any(
        row.get(field) == "true" for field in (
            "certified_elected", "certified_elected_cec_346", "elected_initial_cec")))
    assert all(results[item["number"]] == item["seats"] for item in asset["lists"])
    assert sum(results.values()) == evidence["series"]["initial_certified_seats_total"] == 300
    print("PASS: all 686 nomination ranks across 12 lists, no overlaps, 300 initial elected")
print("PASS: official ranks and gender for 147 KMT nominees, 117 initial elected in current main")
