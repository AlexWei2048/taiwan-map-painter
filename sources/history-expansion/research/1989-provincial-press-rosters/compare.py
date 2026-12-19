"""Run from the repository root; compares transcriptions to the staged register."""
import csv
import json
from collections import Counter
from pathlib import Path

folder = Path(__file__).resolve().parent
data = json.loads(Path("sources/history-expansion/provincial-council-1989-secondary-staging.json").read_text())
candidate = {(c["district"], r["name"]): r for c in data["contests"] for r in c["candidates"]}
aliases = {
    ("基隆市", "劉文碩"): ("基隆市", "劉文雄"),
    ("臺北縣", "周慧英"): ("臺北縣", "周慧瑛"),
    ("臺中縣", "楊瓊櫻"): ("臺中縣", "楊瓊瓔"),
    ("臺南市", "李通明"): ("臺南市", "李明通"),
    ("平地山胞", "楊仁福"): ("平地山胞（北區）", "楊仁福"),
    ("平地山胞", "陳建年"): ("平地山胞（南區）", "陳建年"),
}
party = dict(K="國民黨", D="民進黨", I="無黨籍")
counts = Counter()
found = {"paper": set(), "magazine": set()}
with (folder / "roster-comparison.csv").open("w", newline="", encoding="utf-8") as f:
    w = csv.writer(f, lineterminator="\n")
    w.writerow(("source", "page", "printed_area_normalized", "printed_name", "printed_party_affiliation",
                "comparison_district", "comparison_candidate", "main_ballot_number", "main_elected", "review_state"))
    for line in (folder / "transcription.txt").read_text().splitlines():
        page, district, group = line.split("|")
        source = "paper" if page == "8" else "magazine"
        for item in group.split():
            pname, label = (item, "") if source == "paper" else (item[:-1], party[item[-1]])
            key = aliases.get((district, pname), (district, pname))
            r = candidate[key]
            status = ("contradicted_by_register" if not r["elected"]
                      else "name_variant_same_context" if key[1] != pname
                      else "matches_existing_winner")
            assert key not in found[source]
            found[source].add(key)
            counts[(source, status)] += 1
            w.writerow((source, page, district, pname, label, *key, r["number"], str(r["elected"]).lower(), status))
winners = {key for key, r in candidate.items() if r["elected"]}
print("count", len(winners), counts)
for s, keys in found.items():
    print("omissions", s, sorted(winners - keys))
print("not in either", sorted(winners - found["paper"] - found["magazine"]))
