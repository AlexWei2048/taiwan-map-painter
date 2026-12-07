import csv
import json
from collections import Counter
from pathlib import Path

here = Path(__file__).resolve().parent
def csv_rows(name):
    with (here / name).open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))
meta = json.loads((here / "evidence.json").read_text())
groups = csv_rows("statutory-seats.csv")
roster = csv_rows("roster-comparison.csv")
slots = {g["group"]: int(g["legislative_seats"]) for g in groups}
assert list(slots) == [str(n) for n in range(1, 9)] + ["at-large"]
assert list(slots.values()) == [2, 5, 6, 6, 1, 2, 1, 1, 5]
assert sum(slots.values()) == meta["primaryLaw"]["statutorySeatTotal"] == 29
assert Counter(r["group"] for r in roster) == slots
for col in ("secondary_list_a_name", "secondary_list_b_name"):
    assert len({r[col] for r in roster}) == 29
variants = [(r["secondary_list_a_name"], r["secondary_list_b_name"]) for r in roster if r["secondary_list_a_name"] != r["secondary_list_b_name"]]
assert variants == [("陳歷健", "陳歷建"), ("楊雪峯", "楊雪峰")]
assert meta["formalOutcomeAnnouncementDate"] is None
print("OK: 9 statutory groups / 29 seats; 27 literal matches and 2 retained source variants; no vote fields or asserted order.")
