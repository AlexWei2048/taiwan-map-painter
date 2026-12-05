import csv
import json
from collections import defaultdict
from pathlib import Path

folder = Path(__file__).resolve().parent
tag = Path("sources/history-expansion/national-assembly-1991-five-counties-secondary-staging.json")
b = next(c for c in json.loads(tag.read_text())["districts"] if c["county"] == "澎湖縣")
sums = defaultdict(lambda: [0]*5)
raw = list(csv.DictReader((folder / "southern-transcription.csv").open(encoding="utf-8")))
assert [int(r["precinct_printed"]) for r in raw] == list(range(81,108))
areas = ["西嶼鄉"]*12+["望安鄉"]*9+["七美鄉"]*6
assert [r["area_printed"] for r in raw] == areas
for row in raw:
    for n in range(1,6):
        v = int(row[f"ballot_{n}"])
        assert v >= 0
        sums[row["area_printed"]][n-1] += v
county = [x["votes"] for x in b["candidates"]]
assert all(sum(v[n] for v in sums.values()) < county[n] for n in range(5))
assert sum(county) == b["statistics"]["valid_votes"] == 40202
assert list(b["statistics"][n] for n in ("registered_voters","ballots_cast","valid_votes","invalid_votes")) == [63191,40983,40202,781]
with (folder / "town-sums.csv").open("w", encoding="utf-8", newline="") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(("date", "office", "county", "level", "town", "ballot_number","candidate","votes","verification"))
    for town, data in sums.items():
        for c, votes in zip(b["candidates"], data):
            w.writerow(("1991-12-21", "national-assembly", "澎湖縣", "town", town, c["number"], c["name"], votes, "provisional_press_precinct_sum"))
print("town", list(sums.items()))
print("southern subtotal", [sum(v[n] for v in sums.values()) for n in range(5)])
