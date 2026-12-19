"""Run from the repository root with Python 3; compares against the current asset."""
import csv
from decimal import Decimal
import json
from pathlib import Path

here = Path(__file__).resolve().parent

def csv_rows(name):
    with (here / name).open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream))

total, *districts = csv_rows("official-overview.csv")
scopes = csv_rows("official-scopes.csv")
asset = json.loads(Path("assets/history-local-1994-council.json").read_text(encoding="utf-8"))
existing = {str(row["number"]): row for row in asset["districts"] if row["county"] == "臺北縣"}
numbers = [str(i) for i in range(1, 13)]
assert [r["district_number"] for r in districts] == numbers
assert [r["district_number"] for r in scopes] == numbers
assert set(existing) == set(numbers)
for field in total:
    if field != "district_number" and not field.endswith("_pct_as_printed"):
        assert sum(int(row[field]) for row in districts) == int(total[field]), field

ratios = (
    ("registered_voters", "population_as_printed", "registered_rate_pct_as_printed"),
    ("ballots_cast", "registered_voters", "turnout_pct_as_printed"),
    ("elected_total", "candidates_total", "elected_rate_pct_as_printed"),
)
printed_percent_conflicts = []
new_cells = 0
for row in [total, *districts]:
    n = row["district_number"]
    value = lambda field: int(row[field])
    assert value("ballots_cast") == value("valid_votes") + value("invalid_votes"), n
    assert 0 <= value("issued_not_cast") <= value("registered_voters") - value("ballots_cast"), n
    for numerator, denominator, field in ratios:
        computed = (Decimal(value(numerator)) * 100 / value(denominator)).quantize(Decimal(".01"))
        if computed != Decimal(row[field]):
            printed_percent_conflicts.append((n, field, row[field], str(computed)))
    if n == "total":
        continue
    m = existing[n]
    for field in ("registered_voters", "ballots_cast", "valid_votes", "invalid_votes"):
        assert value(field) == m[field], (n, field)
    known = m.get("issued_not_cast")
    assert known is None or known == value("issued_not_cast"), (n, known)
    new_cells += known is None
    assert sum(c[2] for c in m["candidates"]) == value("valid_votes")
    assert value("candidates_total") == len(m["candidates"])
    assert value("elected_total") == sum(c[5] is True for c in m["candidates"])
    for suffix, gender in (("male", "男"), ("female", "女")):
        assert value("candidates_" + suffix) == sum(c[4] == gender for c in m["candidates"])
        assert value("elected_" + suffix) == sum(c[4] == gender and c[5] is True for c in m["candidates"])
assert printed_percent_conflicts == [("total", "registered_rate_pct_as_printed", "62.53", "62.86")]
modern_aliases = []
for row in scopes:
    n = row["district_number"]
    m = existing[n]
    printed = set(row["scope_as_printed"].split("、"))
    assert printed == set(m["scope"].split("、")), n
    if m["scope_names"] and printed != set(m["scope_names"]):
        modern_aliases.append(n)
print(f"PASS: 12 districts; {new_cells} missing issued_not_cast cells; 1 printed percentage conflict; "
      f"scope lookup alias districts: {', '.join(modern_aliases)}")
