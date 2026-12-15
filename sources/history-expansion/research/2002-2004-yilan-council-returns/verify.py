"""Check the three Yilan CEC PDFs and compare regular returns with main."""
import argparse
from collections import Counter, defaultdict
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess

P = argparse.ArgumentParser()
P.add_argument("pdf_dir", type=Path)
P.add_argument("--repo", type=Path, default=Path.cwd())
P.add_argument("--write", action="store_true")
args = P.parse_args()
here = Path(__file__).resolve().parent
meta = json.loads((here / "sources.json").read_text())
TOWNS = dict(zip(
    "宜蘭市 羅東鎮 蘇澳鎮 頭城鎮 礁溪鄉 壯圍鄉 員山鄉 冬山鄉 五結鄉 三星鄉 大同鄉 南澳鄉".split(),
    "宜兰市 罗东镇 苏澳镇 头城镇 礁溪乡 壮围乡 员山乡 冬山乡 五结乡 三星乡 大同乡 南澳乡".split(),
))
DIST = dict(zip(("第" + n for n in "一 二 三 四 五 六 七 八 九 十 十一 十二".split()), range(1, 13)))
FULL = {label + "選舉區": n for label, n in DIST.items()}
TRUNC = {"第十一選舉": 11, "第十二選舉": 12}
LABELS = "|".join([*TOWNS, *FULL, *TRUNC, r"區\(山地原", r"住民\)", "區"])
ROW = re.compile(
    rf"^\s*(?:({LABELS})\s+)?(?:(\d+)\.?\s+)?([\u3400-\u9fff ]+?)\s+([男女])"
    r"\s+(?:([\u3400-\u9fff ]+?)\s+)?([\d,]+)\s+([是否])(?:\s+(婦女保障))?\s*$"
)
asset = json.loads((args.repo / "assets/history-local-2002.json").read_text())
elections = json.loads((args.repo / "assets/history-by-elections.json").read_text())
candidate_csv, scope_csv, diffs, counts = [], [], [], []
for source in meta["sources"]:
    file = args.pdf_dir / source["file"]
    assert hashlib.sha256(file.read_bytes()).hexdigest() == source["sha256"]
    data = subprocess.check_output(["pdftotext", "-layout", str(file), "-"], text=True)
    if source["file"] == "cb.pdf":
        staging = json.loads((here / "by-election-staging.json").read_text())
        assert "93.02.21" in data and "第二選區" in data and "(頭城鎮)" in data and "缺額補選" in data
        rows = [r.groups()[1:] for l in data.splitlines() if (r := ROW.fullmatch(l))]
        original = [(int(n), name, gender, party, int(v.replace(",", "")), yes == "是")
                    for n, name, gender, party, v, yes, _ in rows]
        staged = [(r["number"], r["name"], r["gender"], r["party"], r["votes"], r["elected"])
                  for r in staging["candidates"]]
        assert original == staged and len(staged) == 3
        assert sum(r[4] for r in staged) == staging["derived_valid_votes"] == 12660
        assert sum(r[5] for r in staged) == staging["seats"] == 1
        assert all(r["incumbent"] is None for r in staging["candidates"])
        assert all(v is None for v in staging["turnout"].values())
        existing = [r.get("id") for r in elections["contests"]
                    if r.get("county") in {"宜兰县", "宜蘭縣"} and r.get("date") == staging["date"]]
        assert not existing, ("already present; do not duplicate", existing)
        print("2004-02-21 Toucheng by-election: missing from production, three official returns; 12,660 derived valid votes")
        continue
    office = source["office"]
    specs = {r["contest_id"]: r for r in asset["contests"]
             if r["election_id"] == "2002-" + office and r["county_name"] == "宜兰县"}
    indexed = {(r["district_number"] if office == "council" else r["district_name_official"]): r["contest_id"]
               for r in specs.values()}
    by_key = {(r["contest_id"], int(r["ballot_number"])): r for r in asset["candidacies"]
              if r["contest_id"] in specs}
    assert all(r["election_date"] == "2002-01-26" for r in specs.values())
    groups, raw_scopes = [], {}
    in_scope = False
    for page, section in enumerate(data.split("\f"), 1):
        for line in section.splitlines():
            line = line.strip()
            if line == "各選舉區範圍如下:":
                in_scope = True
                continue
            if in_scope:
                if ":" in line:
                    label, raw = line.split(":", 1)
                    dn = FULL[label.strip()]
                    raw_scopes[dn] = (page, raw.strip())
                elif line:
                    sp, raw = raw_scopes[dn]
                    raw_scopes[dn] = (sp, raw + line)
                continue
            hit = ROW.fullmatch(line)
            if not hit:
                if line in TOWNS or line in FULL:
                    groups[-1][0].add(line)
                continue
            label, n, name, gender, party, total, yes, remark = hit.groups()
            if n == "1":
                groups.append((set(), []))
            if label and label not in {"區(山地原", "住民)", "區"}:
                groups[-1][0].add(label)
            groups[-1][1].append((n, name, gender, party or "", int(total.replace(",", "")),
                                  yes == "是", remark or "", page))
    assert len(groups) == len(indexed)
    seen, winners = set(), 0
    for pos, (labels, rows) in enumerate(groups, 1):
        label, = labels
        index = (FULL | TRUNC)[label] if office == "council" else label
        if office == "council":
            assert index == pos
        cid = indexed[index]
        stored = {n: v for (i, n), v in by_key.items() if i == cid}
        for n, name, gender, party, votes, elected, remark, page in rows:
            if n:
                number = int(n)
            else:
                assert (office, label, name) == ("township", "羅東鎮", "陳淑暖")
                number, = [number for number, x in stored.items() if x["candidate_name_official"] == name]
                diffs.append({"contest": cid, "candidate": name, "field": "ballot_number",
                              "source": None, "existing": number, "reason": "印刷原表空白，按姓名核其余字段；不覆盖现号次。"})
            key = (cid, number)
            x = by_key[key]
            assert key not in seen
            seen.add(key)
            for field, expected in [
                ("candidate_name_official", re.sub(r"\s+", "", name)),
                ("gender", gender), ("party_name_official", re.sub(r"\s+", "", party) or "無"),
                ("votes", votes), ("elected_official", elected),
            ]:
                if x[field] != expected:
                    diffs.append({"contest": cid, "candidate": name, "field": field, "source": expected,
                                  "existing": x[field], "pdf_page": page})
            candidate_csv.append((office, cid, n or "", number, name, gender, party, votes, elected, remark, page))
            winners += elected
        assert sum(x[5] for x in rows) == specs[cid]["seats"], (cid, "seats")
        assert sum(x[4] for x in rows) == specs[cid]["valid_votes"], (cid, "votes")
    assert seen == set(by_key)
    for number, (pg, raw) in raw_scopes.items():
        assert sorted(TOWNS[k] for k in TOWNS if k in raw) == sorted(specs[indexed[number]]["scope_names"])
        if number >= 9:
            assert "山地原住民" in raw
        scope_csv.append((number, raw, pg))
    counts.append((office, len(seen), winners, len(raw_scopes)))
for filename, header, rows in [
    ("regular-candidate-returns.csv", "office,contest_id,ballot_number_raw,ballot_number_existing,candidate_name_original,gender,party_recommendation_raw,votes,elected,remark_raw,pdf_page", candidate_csv),
    ("regular-council-scope.csv", "district,scope_original,pdf_page", scope_csv),
]:
    if args.write:
        with (here / filename).open("w", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(header.split(","))
            w.writerows(rows)
    else:
        with (here / filename).open(newline="") as f:
            assert list(csv.reader(f))[1:] == [list(map(str, x)) for x in rows]
if args.write:
    (here / "regular-differences.json").write_text(json.dumps(diffs, ensure_ascii=False, indent=2) + "\n")
else:
    assert json.loads((here / "regular-differences.json").read_text()) == diffs
print(counts)
for x in diffs:
    print(x)
