"""Reproduce comparisons from the 1998 official register and current repository data."""
import csv
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parent
source = "https://web.cec.gov.tw/api/file/3917cc1e-42bc-46e3-aec6-2c9c20b9246d.pdf"
base = "assets/history-local-1998.json"
with (root / "register.csv").open() as f:
    rows = list(csv.DictReader(f))
data = json.loads(Path(base).read_text())
prefix = "1998-council:宜兰县:"
ref = {(int(re.search(r"第(\d+)选举区", r["contest_id"])[1]), int(r["ballot_number"])):r
       for r in data["candidacies"] if r["contest_id"].startswith(prefix)}
counts = {f:0 for f in ["name","gender","votes","elected","explicit_recommendation"]}
keys, party_blanks, marks = set(), [], []
actual = []
for row in rows:
    k = int(row["district"]), int(row["ballot_number"])
    assert k not in keys
    keys.add(k)
    line = ref[k]
    same = [row["name_printed"]==line["candidate_name_official"],
            row["gender_printed"]==line["gender"],
            int(row["votes"])==line["votes"],
            (row["elected"]=="True")==line["elected_official"],
            bool(row["recommended_party_printed"]) and row["recommended_party_printed"]==line["party_name_official"]]
    for field, match in zip(counts, same):
        counts[field] += int(match)
    if not row["recommended_party_printed"]:
        party_blanks.append({"district":k[0], "number":k[1],"name":row["name_printed"],
                             "originalRecommendation":None, "baselineParty":line["party_name_official"]})
    if row["remark_printed"]:
        marks.append([*k,row["name_printed"],row["remark_printed"]])
    if k[0]==6 and row["elected"]=="True":
        actual.append(row["name_printed"])

assert keys == set(ref) and len(keys)==69 and len({d for d,_ in keys})==12
assert counts == {"name":69,"gender":69,"votes":69,"elected":69,"explicit_recommendation":51}
assert len(party_blanks)==18 and all(x["baselineParty"]=="無" for x in party_blanks)
assert sum(r["elected"]=="True" for r in rows)==34
chronicle_winners = "劉添梧 林傳泉 賴翰霆 林姿妙 魏炎輝".split()
assert set(chronicle_winners)==set(actual)

print(json.dumps({
  "date":"1998-01-24","county":"宜蘭縣","office":"council","status":"official_register_crosscheck_research_only",
  "baseline":base,
  "source":{"title":"宜蘭縣第14屆縣議員選舉結果清冊","url":source,"pdfPages":[1,2,3],
   "sha256":"58b415a8887b7e538718679d6df2648e0c8154e8aacfe679c1e9f7f40a6dd88c"},
  "counts":counts,"districts":12,"elected":34,"partyBlanks":party_blanks,
  "specialRemarks":marks,
  "chronicleChecks":[{"year":1994,"district":5,"chroniclePage":193,
    "omits":"賴翰霆","registerVotes":3990,"registerElected": True,
    "officialRegisterPage":2,"officialRegisterURL":"https://web.cec.gov.tw/api/file/8c0c7bea-1128-43b9-aec7-4e18-bc46-c499271fae92.pdf",
    "officialRegisterSHA256":"d8a2e62683e0bcdd32ac07d2fdadd6783155868294401bf75f0740f87638b77b"},
    {"year":1998,"district":6,"chroniclePage":193,"winners":chronicle_winners,"registerWinners":actual,"same":True}],
  "limits":["空白是原印空白，不当作原件明确印無，不认定私人党籍。","一项妇女保障为当选备注，不替代各区法定妇保名额。","未包括乡镇投票四项和现任；没有变更任何正式数据。"]
},ensure_ascii=False,indent=2))
