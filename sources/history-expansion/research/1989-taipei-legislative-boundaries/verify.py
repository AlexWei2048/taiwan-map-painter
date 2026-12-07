import json
from decimal import Decimal
from pathlib import Path

p = Path(__file__).resolve().parent
repo = p.parents[3]
e = json.loads((p / "evidence.json").read_text())
s = json.loads((repo / "sources/history-expansion/legislative-1989-secondary-staging.json").read_text())
rows = {r["district"]: r for r in s["contests"] if r["county"] == e["county"] and r["electorate"] == "regional"}
assert len(rows) == len(e["districts"]) == 2
historic = set()
for d in e["districts"]:
    r = rows[d["district"]]
    assert r["sourceSeats"] == d["seats"] == len(d["winnersAsPrinted"]) == 6
    assert set(d["winnersAsPrinted"]) == {x["name"] for x in r["candidates"] if x["elected_as_listed"]}
    assert set(d["femaleExplicitlyPrinted"]) <= set(d["winnersAsPrinted"])
    stats = r["statistics"]
    assert stats["ballots_cast"] == stats["valid_votes"] + stats["invalid_votes"]
    pct = round(100 * Decimal(stats["ballots_cast"]) / stats["registered_voters"], 2)
    assert pct == Decimal(d["reportedTurnoutPercent"])
    assert not historic.intersection(d["periodDistricts"])
    historic.update(d["periodDistricts"])
assert len(historic) == 16
assert sum(len(d["femaleExplicitlyPrinted"]) for d in e["districts"]) == 3
t = e["sources"]["electionCommissionCitySummary"]
assert t["reportedRegisteredVoters"] == sum(r["statistics"]["registered_voters"] for r in rows.values()) == 1519847
assert t["reportedBallotsCast"] - sum(r["statistics"]["ballots_cast"] for r in rows.values()) == 18000
assert round(100 * Decimal(t["reportedBallotsCast"]) / t["reportedRegisteredVoters"], 2) == Decimal("70.06") != Decimal(t["reportedTurnoutPercent"])
tasks = json.loads((repo / "reports/backfill-task-library.json").read_text())["records"]
for field, tid in e["taskIds"].items():
    row, = [r for r in tasks if r["taskId"] == tid]
    assert (row["year"], row["office"], row["county"], row["field"]) == (1989, "legislative", "台北市", field)
print("OK: 16 distinct period districts, 12 winners and 2 turnout rates matched; 3 explicit female markers; 18,000-ballot discrepancy preserved.")
