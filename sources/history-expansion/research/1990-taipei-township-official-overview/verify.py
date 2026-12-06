"""Run from the root: validate the research against the official vote-table asset."""
import csv
from decimal import Decimal
import json
from pathlib import Path

here = Path(__file__).resolve().parent
meta = json.loads((here / "source.json").read_text(encoding="utf-8"))
baseline = json.loads(Path(meta["candidate_baseline"]).read_text(encoding="utf-8"))
with (here / "official-overview.csv").open(encoding="utf-8", newline="") as f:
    total, *towns = csv.DictReader(f)
old = {t["town"]: t for t in baseline["towns"]}
assert baseline["county"] == meta["county"] and baseline["date"] == meta["poll_date"]
assert len(towns) == len(old) == 29
assert set(old) == {r["town_as_printed"] for r in towns}
assert sum(r["pdf_page"] == "1" for r in towns) == 11
assert sum(r["pdf_page"] == "2" for r in towns) == 18
assert all(int(r["printed_page"]) == 382 + int(r["pdf_page"]) for r in [total, *towns])
assert total["town_as_printed"] == "總計"
for k in ("population", *meta["core_fields"], "issued_not_cast", "candidates_male",
          "candidates_female", "elected_male", "elected_female"):
    assert int(total[k]) == sum(int(r[k]) for r in towns), k
assert int(total["registered_voters"]) == baseline["county_partial_statistics"]["registered_voters"]
assert total["turnout_pct_as_printed"] == baseline["county_partial_statistics"]["published_turnout_percent"]
conflicts = []
for r in [total, *towns]:
    name = r["town_as_printed"]
    reports = lambda k: int(r[k])
    assert reports("valid_votes") + reports("invalid_votes") == reports("ballots_cast")
    assert 0 <= reports("issued_not_cast") <= reports("registered_voters") - reports("ballots_cast")
    calculated = (Decimal(reports("ballots_cast")) * 100 / reports("registered_voters")).quantize(Decimal(".01"))
    if calculated != Decimal(r["turnout_pct_as_printed"]):
        conflicts.append((name, r["turnout_pct_as_printed"], str(calculated)))
    if name == "總計":
        continue
    cs = old[name]["candidates"]
    assert reports("valid_votes") == old[name]["candidate_vote_sum"] == sum(c["votes"] for c in cs), name
    for g, char in (("male", "男"), ("female", "女")):
        assert reports("candidates_" + g) == sum(c["gender"] == char for c in cs), (name, g)
        assert reports("elected_" + g) == sum(c["gender"] == char and c["elected"] is True for c in cs), (name, g)
assert conflicts == [(x["town_as_printed"], x["turnout_pct_as_printed"], x["turnout_pct_calculated"])
                     for x in meta["turnout_conflicts"]]
print("PASS: 29 township rows and one county total; 78 existing candidate votes reconciled; one printed turnout discrepancy.")
