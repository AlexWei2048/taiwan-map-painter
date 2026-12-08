#!/usr/bin/env python3
"""Verify Pingtung's 1999 council evidence against source bytes and repo assets."""
import argparse, hashlib, json, re, subprocess
from pathlib import Path

p = argparse.ArgumentParser()
for k in ("evidence", "council_html", "cec_minutes", "by_elections", "regular98", "regular02"):
    p.add_argument(k, type=Path)
a = p.parse_args()
load = lambda path: json.loads(path.read_text(encoding="utf-8"))
e = load(a.evidence)
assert hashlib.sha256(a.council_html.read_bytes()).hexdigest() == e["sources"]["council"]["sha256"]
assert hashlib.sha256(a.cec_minutes.read_bytes()).hexdigest() == e["sources"]["cec264"]["sha256"]
s = a.council_html.read_text(encoding="utf-8")
minutes = subprocess.check_output(["pdftotext", "-f", "1", "-l", "1", str(a.cec_minutes), "-"], text=True)
assert "第五、第七、第八、第九選舉區缺額補選當選人名單公告" in re.sub(r"\s+", "", minutes)
winners = re.search(r"88\.09\.26補選五、八、九、七選區議員，([^。]+?)於88\.10\.03公告當選", s)[1].split("、")
departed = re.search(r"十一名議員解職（([^）]+)等十一名議員）", s)[1].split("、")
assert len(winners) == len(set(winners)) == 5 and len(departed) == len(set(departed)) == 11
assert "88.10.07第十四屆補選議員宣誓就職" in s
b = {row["id"]:row for row in load(a.by_elections)["contests"]}
histograms = []
identity_checks = {}
all_winners = set()
for d, cp in zip(e["contests"], "五七八九"):
    raw = re.search(cp+r"選區：([^<]+)<br", s)[1].replace("/", "、").split("、")
    actual = {x["name"] for x in d["knownCandidates"]}
    assert actual == (set(raw) & set(winners))
    assert set(d["previousSeatHolders"]) == (set(raw) & set(departed))
    assert d["observedElectedCount"] == d["documentedVacancyCount"] == len(actual)
    assert d["contestId"] in b and d["taskId"] == d["contestId"]+"#tickets"
    assert b[d["contestId"]]["date"] == e["electionDate"]
    assert b[d["contestId"]]["status"] == "catalog-only"
    for x in d["knownCandidates"]:
        assert x["elected"] is True and x["incumbent"] is False
        assert x["number"] is x["party"] is x["votes"] is None
        identity_checks[x["name"]] = (x["gender"], x["genderEvidence"]["year"], x["genderEvidence"]["contestId"])
    all_winners |= actual
    histograms.append(len(actual))
assert all_winners == set(winners) and histograms == [2, 1, 1, 1]
for year, fname in [(1998, a.regular98), (2002, a.regular02)]:
    rows = load(fname)["candidacies"]
    for name,(gender,y,cid) in identity_checks.items():
        if y == year:
            assert [r["gender"] for r in rows if r["contest_id"] == cid and r["candidate_name_official"] == name] == [gender]
    if year == 1998:
        for d in e["contests"]:
            same = [r for r in rows if r["contest_id"] == d["sameTermScopeReference"]["contestId"]]
            elected = {r["candidate_name_official"] for r in same if r["elected_official"]}
            assert set(d["previousSeatHolders"]) <= elected
            assert all_winners.isdisjoint(elected)
print("PASS: 4 existing contests, 5 newly identified winners, 5 documented vacancies, 5 gender matches; no invented vote fields.")
