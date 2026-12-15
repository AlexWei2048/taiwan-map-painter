"""Verify the visual transcription against the current governor asset."""
import csv
from decimal import Decimal, ROUND_HALF_UP
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
ROOT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE.parents[3]
COUNTY = "台北县"
ALIASES = {"樹林鎮": "樹林市", "汐止鎮": "汐止市", "蘆洲鄉": "蘆洲市"}
CORE = ["valid_votes", "invalid_votes", "ballots_cast", "registered_voters"]
VOTES = [f"votes_{i}" for i in range(1, 6)]
gov = json.loads((ROOT / "assets/history-governor-1994.json").read_text())

with (HERE / "returns.csv").open(newline="") as file:
    table = list(csv.DictReader(file))
total = table[-1]
assert len(table) == 30 and total["town_printed"] == "總計"
raw = {}
reconciled = {}
for row in table:
    name = row["town_printed"]
    assert name not in raw
    values = {k: int(v) for k, v in row.items() if k not in {"town_printed", "turnout_pct_printed"}}
    raw[name] = values
    reconciled[name] = values.copy()
    if name == "林口鄉":
        assert values["registered_voters"] == 25352
        reconciled[name]["registered_voters"] = values["ballots_issued"] + values["unused_ballots"]
    if name == "深坑鄉":
        assert values["ballots_issued"] == 8505
        reconciled[name]["ballots_issued"] = values["ballots_cast"] + values["issued_not_cast"]
    r = reconciled[name]
    assert sum(r[f] for f in VOTES) == r["valid_votes"]
    assert r["valid_votes"] + r["invalid_votes"] == r["ballots_cast"]
    assert r["ballots_cast"] + r["issued_not_cast"] == r["ballots_issued"]
    assert r["ballots_issued"] + r["unused_ballots"] == r["registered_voters"]
    # The printed two decimals agree with both cast and issued after reconciliation.
    for numerator in ["ballots_cast", "ballots_issued"]:
        pct = Decimal(100 * r[numerator]) / r["registered_voters"]
        assert pct.quantize(Decimal(".01"), rounding=ROUND_HALF_UP) == Decimal(row["turnout_pct_printed"]), name

assert sum(r["registered_voters"] for n, r in raw.items() if n != "總計") - raw["總計"]["registered_voters"] == 1000
assert sum(r["ballots_issued"] for n, r in raw.items() if n != "總計") - raw["總計"]["ballots_issued"] == 455
for f, result in reconciled["總計"].items():
    assert sum(r[f] for n, r in reconciled.items() if n != "總計") == result, f

def index(rows, key):
    d = {key(r): r for r in rows}
    assert len(d) == len(rows)
    return d

profiles = index([r for r in gov["townProfiles"] if r["county"] == COUNTY], lambda r: r["town"])
profile, = [r for r in gov["countyProfiles"] if r["county"] == COUNTY]
votes = index([r for r in gov["rows"] if r["county"] == COUNTY and r["level"] in {"town", "county"}],
              lambda r: (r["town"], int(r["number"])))
mapped = {ALIASES.get(n, n.translate(str.maketrans({"鄉": "乡", "鎮": "镇"}))): r
          for n, r in reconciled.items() if n != "總計"}
assert mapped.keys() == profiles.keys() and len(votes) == 150
for name, r in [("", reconciled["總計"]), *mapped.items()]:
    current = profile if not name else profiles[name]
    assert all(r[f] == current[f] for f in CORE), name
    assert all(r[f] == votes[name, i]["votes"] for i, f in enumerate(VOTES, 1)), name

print("29 townships + county: 150 candidate votes and 120 reconciled core statistics match.")
print("Original Linkou electorate and Shenkeng issued ballots preserved; no production change.")
