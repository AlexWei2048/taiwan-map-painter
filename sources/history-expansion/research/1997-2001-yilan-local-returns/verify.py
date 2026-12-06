"""Extract Yilan archival tables, then compare them with the current local-election shards."""
import argparse
from collections import Counter, defaultdict
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess

cli = argparse.ArgumentParser()
cli.add_argument("pdf_dir", type=Path)
cli.add_argument("--repo", type=Path, default=Path.cwd())
cli.add_argument("--write", action="store_true")
args = cli.parse_args()
here = Path(__file__).resolve().parent
TOWNS = dict(zip(
    "宜蘭市 羅東鎮 蘇澳鎮 頭城鎮 礁溪鄉 壯圍鄉 員山鄉 冬山鄉 五結鄉 三星鄉 大同鄉 南澳鄉".split(),
    "宜兰市 罗东镇 苏澳镇 头城镇 礁溪乡 壮围乡 员山乡 冬山乡 五结乡 三星乡 大同乡 南澳乡".split(),
))
DISTRICTS = dict(zip(
    ("第" + n for n in "一 二 三 四 五 六 七 八 九 十 十一 十二".split()), range(1, 13),
))
LABEL = "|".join(TOWNS) + r"|第[一二三四五六七八九十]+選(?:舉)?區"
CAND = re.compile(
    rf"^\s*(?:({LABEL})\s+)?(\d+)\s+([\u3400-\u9fff ]+?)\s+([男女])"
    r"\s+(?:([\u3400-\u9fff ]+?)\s+)?([\d,]+)\s+([是否])(?:\s+(婦女保障))?\s*$"
)
VOTE = re.compile(rf"^\s*(?:({LABEL})\s+)?(\d+)\s+(\S+)\s+([\d,]+)\s*$")
F = [
    ("m97", 1997, "mayor", "1997-11-29", "d095c700d23ab00e6b737edc72b70bd8dbb9c6b702115e0c8906c6925c6984dd"),
    ("m01", 2001, "mayor", "2001-12-01", "2787b93bce242a48033c963f29e30723356798ed97859a21eb1372e377930d3b"),
    ("t98", 1998, "township", "1998-01-24", "ab9f8680446cacd8faba8befa5edf1b3a0794005d29d99a4d282df5bc05bab34"),
    ("c98", 1998, "council", "1998-01-24", "58b415a8887b7e538718679d6df2648e0c8154e8aacfe679c1e9f7f40a6dd88c"),
]
archive_candidates, archive_lower, archive_scope, discrepancies, stats = [], [], [], [], []
fields = ("candidate_name_official", "gender", "party_name_official", "votes", "elected_official")
for tag, year, office, date, fingerprint in F:
    src = args.pdf_dir / (tag + ".pdf")
    assert hashlib.sha256(src.read_bytes()).hexdigest() == fingerprint
    data = subprocess.check_output(["pdftotext", "-layout", str(src), "-"], text=True)
    sections = data.split("\f")
    asset = json.loads((args.repo / f"assets/history-local-{year}.json").read_text())
    specs = {r["contest_id"]: r for r in asset["contests"]
             if r["election_id"] == f"{year}-{office}" and r["county_name"] == "宜兰县"}
    assert all(r["election_date"] == date for r in specs.values())
    if office == "council":
        group_keys = {r["district_number"]: r["contest_id"] for r in specs.values()}
    else:
        group_keys = {r["district_name_official"]: r["contest_id"] for r in specs.values()}
    stored = {(r["contest_id"], int(r["ballot_number"])): r
              for r in asset["candidacies"] if r["contest_id"] in specs}
    groups, groups_low, scope = [], [], {}
    in_scopes = False
    scope_num = None
    for page, block in enumerate(sections, 1):
        for line in block.splitlines():
            line = line.strip()
            if line == "各選舉區範圍如下:":
                in_scopes = True
                continue
            if in_scopes:
                if ":" in line:
                    label, value = line.split(":", 1)
                    scope_num = DISTRICTS[label.split("選")[0]]
                    scope[scope_num] = (page, value.strip())
                elif scope_num and line:
                    pg, value = scope[scope_num]
                    scope[scope_num] = (pg, value + line)
                continue
            h = CAND.fullmatch(line)
            if h:
                lab, n, name, gender, party, total, elected, note = h.groups()
                if office == "mayor":
                    if not groups:
                        groups.append(({"宜蘭縣"}, []))
                elif n == "1":
                    groups.append((set(), []))
                if lab:
                    groups[-1][0].add(lab)
                groups[-1][1].append((int(n), name, gender, party or "",
                                      int(total.replace(",", "")), elected == "是", page, note or ""))
            elif office == "mayor":
                h = VOTE.fullmatch(line)
                if h:
                    lab, n, name, total = h.groups()
                    if n == "1":
                        groups_low.append((set(), []))
                    if lab:
                        groups_low[-1][0].add(lab)
                    groups_low[-1][1].append((int(n), name, int(total.replace(",", "")), page))
                elif line in TOWNS:
                    groups_low[-1][0].add(line)
            elif re.fullmatch(LABEL, line):
                groups[-1][0].add(line)
    assert len(groups) == len(group_keys)
    captured, exact_groups, low, lower_names, vote_sum, winners = set(), 0, {}, {}, Counter(), 0
    for labels, rows in groups:
        if office == "council":
            index, = {DISTRICTS[label.split("選")[0]] for label in labels}
            label = "第" + str(index) + "選舉區"
        else:
            label, = labels
            index = label
        cid = group_keys[index]
        assert [row[0] for row in rows] == list(range(1, len(rows)+1)), (tag, label, rows)
        for n, name, gender, party, total, elected, page, note in rows:
            key = cid, n
            assert key not in captured and key in stored
            captured.add(key)
            actual = stored[key]
            original = (re.sub(r"\s+", "", name), gender, re.sub(r"\s+", "", party) or "無",
                        total, elected)
            current = tuple(actual[k] for k in fields)
            if current == original:
                exact_groups += 1
            else:
                for k, ov, cv in zip(fields, original, current):
                    if ov != cv:
                        discrepancies.append(dict(year=year, office=office, contest=cid, ballot=n,
                                                  candidate_original=name, field=k, original=ov,
                                                  production=cv, pdf_page=page))
            if office == "mayor":
                lower_names[n] = original[0]
                vote_sum[n] = total
            archive_candidates.append((year, office, date, label, n, name, gender, party, total, elected, page, note))
            winners += elected
        assert sum(row[4] for row in rows) == specs[cid]["valid_votes"], (cid, "valid votes")
        assert sum(row[5] for row in rows) == specs[cid]["seats"], (cid, "seats")
    assert captured == set(stored), (tag, len(captured), len(stored))
    if office == "mayor":
        assert len(groups_low) == 12
        for labels, rows in groups_low:
            t, = labels
            for n, name, total, page in rows:
                assert lower_names[n] == name and (TOWNS[t], n) not in low
                low[TOWNS[t], n] = total
                archive_lower.append((year, date, t, n, name, total, page))
        production_low = {(r["town"], int(r["number"])): r["votes"] for r in asset["rows"]
                          if r["type"] == "mayor" and r["level"] == "town" and r["county"] == "宜兰县"}
        assert low == production_low, tag
        s_n, s_t = Counter(), Counter()
        for (t, n), total in low.items():
            s_n[n] += total
            s_t[t] += total
        assert s_n == vote_sum
        assert s_t == {r["town"]: r["valid_votes"] for r in asset["townProfiles"]
                       if r["office"] == "mayor" and r["county"] == "宜兰县"}
    if office == "council":
        assert len(scope) == 12
        for n, (pg, raw) in scope.items():
            assert sorted(v for k, v in TOWNS.items() if k in raw) == sorted(specs[group_keys[n]]["scope_names"])
            if n >= 9:
                assert "山地原住民" in raw
            archive_scope.append((year, date, n, raw, pg))
    stats.append((year, office, len(captured), exact_groups, winners, len(low), len(scope)))
for filename, header, rows in [
    ("candidate-returns.csv", "year,office,election_date,district_original,ballot_number,candidate_name_original,gender,party_recommendation_raw,votes,elected,pdf_page,remark_raw", archive_candidates),
    ("mayor-town-votes.csv", "year,election_date,town_original,ballot_number,candidate_name_original,votes,pdf_page", archive_lower),
    ("1998-council-scope.csv", "year,election_date,district,scope_original,pdf_page", archive_scope),
]:
    if args.write:
        with (here / filename).open("w", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(header.split(","))
            w.writerows(rows)
    else:
        with (here / filename).open(newline="") as f:
            assert list(csv.reader(f))[1:] == [list(map(str, r)) for r in rows]
if args.write:
    (here / "differences.json").write_text(json.dumps(discrepancies, ensure_ascii=False, indent=2) + "\n")
else:
    assert json.loads((here / "differences.json").read_text()) == discrepancies
print("year, office, candidates, fully-matched, winners, town-vote cells, district scope rows")
for stat in stats:
    print(*stat, sep=", ")
for x in discrepancies:
    print(x)
