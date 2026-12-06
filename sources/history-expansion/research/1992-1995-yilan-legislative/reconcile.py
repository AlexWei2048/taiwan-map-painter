"""From repo root, run python this_file.py PDF_DIR [--write]."""
import csv
import hashlib
import io
import json
import pathlib
import re
import subprocess
import sys
from urllib.parse import quote
from collections import Counter

HERE = pathlib.Path(__file__).resolve().parent
DOCS = {
    1992: ("a2aaa05f-8376-4085-8c15-41e08f259b61", "273dc46c0c4bc7a7828fc2d4ce29b724a3ba2f1773b41f0b1b0934c68e3fd6b9", "81.12.19", [5, 9, 9]),
    1995: ("7c0b227e-af7f-4cd4-9a4c-cf65718f3097", "0f87dfc21896296f8b8695b724b657a842fd72313d17a2dc4e49d87ab2506c33", "84.12.02", [3, 9, 9]),
}
BALLOTS = {"區域": "regional", "平地原住民": "plains", "山地原住民": "mountain"}
TOWNS = dict(zip("宜蘭市 羅東鎮 蘇澳鎮 頭城鎮 礁溪鄉 壯圍鄉 員山鄉 冬山鄉 五結鄉 三星鄉 大同鄉 南澳鄉".split(),
                 "宜兰市 罗东镇 苏澳镇 头城镇 礁溪乡 壮围乡 员山乡 冬山乡 五结乡 三星乡 大同乡 南澳乡".split()))
CAND = re.compile(r"^\s*(\d+)\s+(\S+)\s+([男女])\s+(?:(\D+?)\s+)?([\d,]+)(?:\s+([是否]))?\s*$")

def load(file):
    return json.loads(pathlib.Path(f"assets/{file}.json").read_text())

def write(name, header, data):
    s = io.StringIO()
    w = csv.writer(s, lineterminator="\n")
    w.writerow(header.split())
    w.writerows(data)
    path = HERE / name
    if "--write" in sys.argv:
        path.write_text(s.getvalue())
    else:
        assert path.read_text() == s.getvalue(), path

base92 = load("history-legislative-1992-local")["ballots"]
rows, towns = [], []
for year, (uuid, digest, date, counts) in DOCS.items():
    path = pathlib.Path(sys.argv[1]) / (uuid + ".pdf")
    assert hashlib.sha256(path.read_bytes()).hexdigest() == digest
    pdf = subprocess.check_output(["pdftotext", "-layout", str(path), "-"], text=True)
    assert pdf.count(date) == 3
    base = load(f"history-legislative-{year}")
    candidates = {}
    for c in base["candidacies"]:
        _, _, kind, county, *_ = c["contest_id"].split(":")
        if kind in ("plains", "mountain") or (kind == "regional" and county == "宜兰县"):
            key = (kind, int(c["ballot_number"]))
            assert key not in candidates
            candidates[key] = c
    by_town = {(r["town"], int(r["number"])): r["votes"] for r in base["rows"]
               if r["electorate"] == "regional" and r["level"] == "town" and r["county"] == "宜兰县"}
    by_county = {(r["electorate"], int(r["number"])): r["votes"] for r in base["rows"]
                 if r["electorate"] in BALLOTS.values() and r["level"] == "county" and r["county"] == "宜兰县"}
    if year == 1992:
        reg = next(x for x in base92["regional"]["districts"] if x["county"] == "宜兰县")
        by_town = {(name, i): v for name, vs, _ in reg["towns"] for i, v in enumerate(vs, 1)}
        for kind in ("plains", "mountain"):
            local = next(x for x in base92[kind]["counties"]["宜兰县"]["towns"] if x[0] == "宜兰市")
            for i, value in enumerate(local[1], 1):
                by_county[kind, i] = value
    found, found_t = set(), set()
    names = {}
    total, subtotals = Counter(), Counter()
    geo = iter(TOWNS)
    kind = town = None
    for page, body in enumerate(pdf.split("\f"), 1):
        for line in body.splitlines():
            if "鄉鎮市得" in line and "候選人" in line:
                kind = "town"
            elif "結果清冊" in line and (m := re.search(r"\((區域|平地原住民|山地原住民)\)", line)):
                kind = BALLOTS[m[1]]
            if kind == "town":
                fields = line.split()
                explicit = fields.pop(0) if fields and fields[0] in TOWNS else None
                if fields and fields[0].isdigit():
                    num, name, raw = fields
                    i, v = int(num), int(raw.replace(",", ""))
                    if i == 1:
                        town = next(geo)
                    k = (TOWNS[town], i)
                    assert k not in found_t and (name == names["regional", i] or (year, i, name) == (1992, 2, "柯恆東"))
                    found_t.add(k)
                    subtotals[i] += v
                    towns.append([year, town, i, name, page, v, by_town[k]])
                if explicit:
                    assert explicit == town
            elif kind and (m := CAND.fullmatch(line)):
                num, name, sex, party, raw, won = m.groups()
                i, v = int(num), int(raw.replace(",", ""))
                k = kind, i
                assert k not in found and (won is None) == (kind != "regional")
                found.add(k)
                names[k] = name
                c = candidates[k]
                if kind == "regional":
                    assert c["elected_official"] == (won == "是")
                    total[i] = v
                level = "county" if year != 1992 or kind == "regional" else "yilan_city_despite_county_heading"
                rows.append([year, kind, i, name, c["candidate_name"], sex, c["gender"], party or "",
                             c["party_name"], page, level, v, by_county[k], won, c["candidacy_id"]])
    assert sorted(found) == sorted(candidates) == sorted(by_county) and found_t == set(by_town)
    assert [sum(k[0] == kind for k in found) for kind in BALLOTS.values()] == counts
    print(year, "scope-matched differences", [(r[1:3], r[11:13]) for r in rows if r[0] == year and r[11] != r[12]],
          "town differences", [(r[1:3], r[5:]) for r in towns if r[0] == year and r[5] != r[6]],
          "printed town-aggregate differences", [(k, v, subtotals[k]) for k, v in total.items() if v != subtotals[k]])
assert len(rows) == 44 and all(r[6] is None for r in rows)
assert len(towns) == 96
write("candidate-evidence.csv", "year electorate ballot_number name_original name_main gender_original gender_main recommendation_original recommendation_main pdf_page matched_vote_scope votes_printed votes_main_same_scope regional_elected_original candidacy_id", rows)
write("regional-town-votes.csv", "year town_original ballot_number name_original pdf_page votes_printed votes_main", towns)
assert [(r[0], r[1], r[2], r[5], r[6]) for r in towns if r[5] != r[6]] == [(1995, "礁溪鄉", 3, 1106, 1776)]
assert all(r[11] == r[12] for r in rows)
townstats = load("history-legislative-turnout-1995")["ballots"]["regional"]["town"]["宜兰县"]["礁溪乡"]
j = [r for r in towns if r[0] == 1995 and r[1] == "礁溪鄉"]
assert townstats == [25877, 14642, 14444, 198]
assert (sum(r[5] for r in j), sum(r[6] for r in j)) == (13774, 14444)
bulletin = "https://bulletin.cec.gov.tw/" + quote(
    "01選舉公報/02立法委員/081年第2屆/01區域/15彰化縣/彰化縣立委選舉.pdf"
) + "#page=2"
# Gender override was read visually from the sex field in the registration-era bulletin,
# not from the portrait. Keep the contradictory Yilan result-table value in candidate-evidence.csv.
scan = pathlib.Path(sys.argv[1]) / "1992-changhua.pdf"
assert hashlib.sha256(scan.read_bytes()).hexdigest() == "f1b7183157f20a8d12c8f246ed80cc3848adadc240de83a1f0ef51b63c465f57"
patch = []
for r in rows:
    year, kind, number, _, name, gender, *_ = r
    url = f"https://web.cec.gov.tw/api/file/{DOCS[year][0]}.pdf#page={r[9]}"
    if (year, kind, number, name) == (1992, "mountain", 3, "林天生"):
        assert gender == "女"
        patch.append({"candidacy_id": r[-1], "gender": "男", "source": bulletin,
                      "conflicting_source": url, "conflicting_gender": gender})
    else:
        patch.append({"candidacy_id": r[-1], "gender": gender, "source": url})
assert len(patch) == len({r["candidacy_id"] for r in patch}) == 44
assert sum("conflicting_source" in r for r in patch) == 1
body = json.dumps(patch, ensure_ascii=False, indent=2) + "\n"
path = HERE / "gender-suggestions.json"
if "--write" in sys.argv:
    path.write_text(body)
else:
    assert path.read_text() == body
