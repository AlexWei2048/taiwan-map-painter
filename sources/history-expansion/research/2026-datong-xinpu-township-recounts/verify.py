import csv, json, sys
from pathlib import Path

evidence = json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
with open(sys.argv[1] if len(sys.argv)>1 else "assets/results-2026-provisional.csv", newline="", encoding="utf-8-sig") as f:
    rows = {row[5]: row for row in csv.reader(f) if len(row) >= 9}
for case in evidence["cases"]:
    cs = case["candidates"]
    for c in cs:
        row = rows[c["candidate_id"]]
        assert int(row[6]) == c["number"] and int(row[7]) == c["original_votes"]
        assert int(row[8]) == int(c["original_elected"])
    for key in ("original", "recount"):
        vals = [c[key+"_votes"] for c in cs]
        stats = case[key]
        assert sum(vals) == stats["valid_votes"] and abs(vals[0]-vals[1]) == stats["winning_margin"]
        assert cs[vals.index(max(vals))]["original_elected"]
        if stats["ballots_cast"] is not None:
            assert stats["valid_votes"] + stats["invalid_votes"] == stats["ballots_cast"]
    if case["verification"].startswith("media_"):
        assert case["recount"]["invalid_votes"] is None and case["recount"]["ballots_cast"] is None
assert evidence["production_mutations"] == 0
print("OK: 4 original candidates, 2 recount margins, applicable ballot arithmetic")
