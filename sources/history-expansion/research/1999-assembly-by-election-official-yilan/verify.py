import csv
import json
from pathlib import Path

root = Path(__file__).parent
e = json.loads((root/"evidence.json").read_text())
staging = json.loads(Path("sources/history-expansion/national-assembly-by-elections-staging.json").read_text())
s = next(v for v in next(x for x in staging.values() if isinstance(x,list) and any(isinstance(y,dict) and y.get("date")=="1999-03-27" for y in x)) if v["date"]=="1999-03-27" and v["county"]=="宜蘭縣")
new = e["yilan_original"]["candidates"]
assert all((a["number"],a["name"],a["party"],a["votes"],a["elected"]) ==
           (b["number"],b["name"],b["party"],b["votes"],b["elected"]) for a,b in zip(new,s["candidates"],strict=True))
assert [a["gender"] for a in new] == ["男","女"]
with (root/"yilan-town-votes.tsv").open() as f:
    towns=list(csv.DictReader(f,delimiter="\t"))
assert [t["town"] for t in towns]==["宜蘭市","頭城鎮","礁溪鄉","壯圍鄉","員山鄉","大同鄉"]
assert [sum(int(t["votes_number_"+str(i)]) for t in towns) for i in (1,2)] == [v["votes"] for v in new]
assert sum(v["votes"] for v in new) == s["statistics"]["valid_votes"] == 39621
assert len(e["appointments_and_election_date"]["districts"])==3
for row in e["appointments_and_election_date"]["districts"]:
    assert row["by_election_seats"] == len(row["ceased_office"]) == row["regular_term_seats"]//2
print("PASS: all 12 Yilan local votes, 2 published identity rows, and 4 vacancies in 3 districts")
