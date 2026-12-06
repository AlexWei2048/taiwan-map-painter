"""Verify aggregate and explicitly named evidence against the main staging file."""
import csv
import json
from pathlib import Path

folder = Path(__file__).resolve().parent
src = json.loads((folder / "evidence.json").read_text())
baseline = json.loads(Path("sources/history-expansion/national-assembly-1996-list-roster-staging.json").read_text())
groups = {(g["ballot"], g["party"]): g for g in baseline["groups"]}
named = {}
for g in src["groups"]:
    k = g["ballot"], g["party"]
    b = groups[k]
    assert len(b["candidates"]) == g["nominees"]
    elected = {c["name"]: c for c in b["candidates"] if c["elected"]}
    assert len(elected) == g["elected"] == b["seats"]
    if g["women_elected"] is not None:
        assert len(g["women_named"]) == g["women_elected"]
        assert 0 < g["women_reserved"] <= g["women_elected"]
    for status, names in [("initial_winner_named", g["winners_named"]), ("initial_woman_winner_named", g["women_named"])]:
        for name in names:
            key = (*k, elected[name]["rank"])
            assert key not in named
            named[key] = (name, True, status, g["source"], g["pdf_page"], g["printed_page"])
x = src["initial_outcome_and_litigation"]
k = x["ballot"], x["party"], x["rank"]
b = next(c for c in groups[k[:2]]["candidates"] if c["rank"] == k[2])
assert b["name"] == x["name"] and b["elected"] == x["initial_elected"] and x["final_amended_elected"] is None
assert k not in named
named[k] = (x["name"], True, "initial_winner_with_nonfinal_litigation_evidence", x["source"], 3, 13)
assert len(named) == 17 and sum(g["elected"] for g in src["groups"]) == 83
with (folder / "initial-winners-comparison.csv").open("w", encoding="utf-8", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(("ballot", "party", "nomination_rank", "name", "initial_elected", "evidence_type", "source", "pdf_page", "printed_page"))
    for key, value in sorted(named.items()):
        w.writerow((*key, *value))
print("Four groups; 83 combined seats, 17 individually named, 12 women initially elected and quotas separately recorded.")
