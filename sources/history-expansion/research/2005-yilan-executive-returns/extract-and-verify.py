"""Extract two county election commission PDFs and verify keyed candidate and town records."""
import argparse
import collections
import csv
import hashlib
import json
import re
import subprocess
from pathlib import Path

P = argparse.ArgumentParser()
P.add_argument("mayor_pdf", type=Path)
P.add_argument("township_pdf", type=Path)
P.add_argument("--repo", type=Path, default=Path.cwd())
P.add_argument("--write", action="store_true")
P.add_argument("--council-pdf", type=Path, help="Optional original already transcribed in PR #253")
opts = P.parse_args()
here = Path(__file__).resolve().parent

TOWNS = dict(zip(
    "宜蘭市 羅東鎮 蘇澳鎮 頭城鎮 礁溪鄉 壯圍鄉 員山鄉 冬山鄉 五結鄉 三星鄉 大同鄉 南澳鄉".split(),
    "宜兰市 罗东镇 苏澳镇 头城镇 礁溪乡 壮围乡 员山乡 冬山乡 五结乡 三星乡 大同乡 南澳乡".split(),
))
TOWN_PATTERN = "|".join(TOWNS)
CAND = re.compile(
    rf"^\s*(?:(?P<town>{TOWN_PATTERN})\s+)?(?P<number>[1-9])\s+(?P<name>\S+)"
    r"\s+(?P<gender>[男女])\s+(?:(?P<party>[\u4e00-\u9fff ]+?)\s+)?"
    r"(?P<votes>[\d,]+)\s+(?P<elected>[是否])\s*$"
)
VOTE = re.compile(rf"^\s*(?:({TOWN_PATTERN})\s+)?([1-3])\s+(\S+)\s+([\d,]+)\s*$")
INPUTS = [
    ("mayor", opts.mayor_pdf, "b42b13b94bd09441c939544b946c1f150b8ab2f66108286daa6b5a2a5a083937"),
    ("township", opts.township_pdf, "5c5e136f0a38f608824a3a743cb7dbe130893ddfd627532424e8195297a9583e"),
]

def candidates():
    for office, file, digest in INPUTS:
        assert hashlib.sha256(file.read_bytes()).hexdigest() == digest
        pages = subprocess.check_output(["pdftotext", "-layout", str(file), "-"], text=True).split("\f")
        groups = []
        for page, detail in enumerate(pages, 1):
            for line in detail.splitlines():
                hit = CAND.fullmatch(line)
                if not hit:
                    if office == "township" and line.strip() in TOWNS:
                        groups[-1][0].add(line.strip())
                    continue
                town, number, name, gender, party, votes, elected = hit.groups()
                if office == "mayor":
                    groups = groups or [(set(), [])]
                elif number == "1":
                    groups.append((set(), []))
                if town:
                    groups[-1][0].add(town)
                groups[-1][1].append((int(number), name, gender, party or "",
                                      int(votes.replace(",", "")), elected == "是", page))
        assert len(groups) == (1 if office == "mayor" else 12)
        for labels, lineup in groups:
            if office == "township":
                raw, = labels
            else:
                raw = "宜蘭縣"
            assert [x[0] for x in lineup] == list(range(1, len(lineup) + 1))
            for row in lineup:
                yield office, raw, *row

def township_votes():
    data = subprocess.check_output(["pdftotext", "-layout", str(opts.mayor_pdf), "-"], text=True)
    groups = []
    for page, detail in enumerate(data.split("\f"), 1):
        for line in detail.splitlines():
            hit = VOTE.fullmatch(line)
            if not hit:
                continue
            town, number, name, votes = hit.groups()
            if number == "1":
                groups.append((set(), []))
            if town:
                groups[-1][0].add(town)
            groups[-1][1].append((int(number), name, int(votes.replace(",", "")), page))
    assert len(groups) == 12
    for labels, rows in groups:
        town, = labels
        assert [r[0] for r in rows] == [1, 2, 3]
        for row in rows:
            yield town, *row

cand, votes = list(candidates()), list(township_votes())
asset = json.loads((opts.repo / "assets/history-local-2005.json").read_text())
district = {t["contest_id"]: t for t in asset["contests"] if
            t["county_name"] == "宜兰县" and t["election_id"] in ("2005-mayor", "2005-township")}
production_candidates = {(r["contest_id"], int(r["ballot_number"])): r for r in asset["candidacies"]
                         if r["contest_id"] in district}
names = {("2005-" + office, raw): cid for cid, t in district.items()
         for office in ("mayor", "township") if t["election_id"] == "2005-" + office
         for raw in [t["district_name_official"]]}
seen = set()
district_sum = collections.Counter()
winners = collections.Counter()
mayor_names = {}
mayor_votes = {}
for office, town, number, name, gender, party, v, elected, page in cand:
    cid = names["2005-" + office, town]
    key = (cid, number)
    assert key not in seen
    seen.add(key)
    p = production_candidates[key]
    expected = (name, gender, re.sub(r"\s", "", party) or "無", v, elected)
    actual = tuple(p[k] for k in ("candidate_name_official", "gender", "party_name_official",
                                  "votes", "elected_official"))
    assert actual == expected, (cid, number, expected, actual)
    district_sum[cid] += v
    winners[cid] += elected
    if office == "mayor":
        mayor_names[number] = name
        mayor_votes[number] = v
assert seen == set(production_candidates)
assert {k: v["valid_votes"] for k, v in district.items()} == district_sum
assert set(winners.values()) == {1}
base = {(r["town"], int(r["number"])): r["votes"] for r in asset["rows"]
        if r["type"] == "mayor" and r["county"] == "宜兰县" and r["level"] == "town"}
roll = {r["town"]: r["valid_votes"] for r in asset["townProfiles"]
        if r["office"] == "mayor" and r["county"] == "宜兰县"}
by_n, by_t, compare = collections.Counter(), collections.Counter(), {}
for town, n, name, v, page in votes:
    assert mayor_names[n] == name
    t = TOWNS[town]
    assert (t, n) not in compare
    by_n[n] += v
    by_t[t] += v
    compare[t, n] = v
assert base == compare and by_n == mayor_votes and by_t == roll
if opts.write:
    for filename, header, rows in [
        ("candidate-returns.csv", "office,town_or_county_original,ballot_number,candidate_name_original,gender,party_recommendation_raw,votes,official_elected,pdf_page", cand),
        ("mayor-town-votes.csv", "town_original,ballot_number,candidate_name_original,votes,pdf_page", votes),
    ]:
        with (here / filename).open("w", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(header.split(","))
            w.writerows(rows)
else:
    for filename, rows in [("candidate-returns.csv", cand), ("mayor-town-votes.csv", votes)]:
        with (here / filename).open(newline="") as f:
            archived = list(csv.reader(f))[1:]
        assert archived == [list(map(str, r)) for r in rows]
print(f"{len(cand)} candidate rows, {len(winners)} winners; {len(votes)} mayor town vote cells, all match")

if opts.council_pdf:
    fp = "d4349370fcd54f012ccb43cf23196766c4b6e12c1f3fbd3f487a1d6b8700fbca"
    assert hashlib.sha256(opts.council_pdf.read_bytes()).hexdigest() == fp
    txt = subprocess.check_output(["pdftotext", "-layout", str(opts.council_pdf), "-"], text=True)
    pages = txt.split("\f")
    assert len(pages) == 4 and not pages[-1].strip()
    dividers = dict(zip(
        ("第" + n + "選舉區" for n in "一 二 三 四 五 六 七 八 九 十 十一 十二".split()),
        range(1, 13),
    ))
    r_re = re.compile(r"^\s*(?:(第\S+選舉區)\s+)?(\d+)\s+(\S+)\s+([男女])"
                      r"\s+(?:([\u4e00-\u9fff ]+?)\s+)?([\d,]+)\s+([是否])\s*$")
    cgroups = []
    for line in (pages[0] + "\n" + pages[1]).splitlines():
        hit = r_re.fullmatch(line)
        if not hit:
            if line.strip() in dividers:
                cgroups[-1][0].add(dividers[line.strip()])
            continue
        scope, n, name, gender, party, total, elected = hit.groups()
        if n == "1":
            cgroups.append((set(), {}))
        if scope:
            cgroups[-1][0].add(dividers[scope])
        assert int(n) not in cgroups[-1][1]
        cgroups[-1][1][int(n)] = (name, gender, re.sub(r"\s+", "", party or "") or "無",
                                  int(total.replace(",", "")), elected == "是")
    assert len(cgroups) == 12 and sum(len(g) for _, g in cgroups) == 57
    specs = {r["contest_id"]: r for r in asset["contests"]
             if r["election_id"] == "2005-council" and r["county_name"] == "宜兰县"}
    actual_groups = collections.defaultdict(dict)
    for x in asset["candidacies"]:
        if x["contest_id"] in specs:
            d = specs[x["contest_id"]]["district_number"]
            actual_groups[d][int(x["ballot_number"])] = tuple(
                x[k] for k in ("candidate_name_official", "gender", "party_name_official",
                               "votes", "elected_official"))
    for i, (label, group) in enumerate(cgroups, 1):
        assert label == {i} and group == actual_groups[i], i
    assert sum(x[4] for g in actual_groups.values() for x in g.values()) == 34
    raw_scopes = {}
    scope_no = None
    for line in (pages[1].split("各選舉區範圍如下:")[1] + "\n" + pages[2]).splitlines():
        if ":" in line:
            label, contents = line.strip().split(":", 1)
            scope_no = dividers[label.strip()]
            raw_scopes[scope_no] = contents.strip()
        elif line.strip():
            raw_scopes[scope_no] += line.strip()
    assert len(raw_scopes) == 12
    for spec in specs.values():
        raw = raw_scopes[spec["district_number"]]
        assert sorted(v for k, v in TOWNS.items() if k in raw) == sorted(spec["scope_names"])
        if spec["district_number"] >= 9:
            assert "山地原住民" in raw
    print("Verified direct council PDF: 57 candidates on pp.1–2 and 12 district scopes on pp.2–3")
