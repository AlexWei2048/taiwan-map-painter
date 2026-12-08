#!/usr/bin/env python3
"""Verify staged 2004 Kaohsiung incumbency against council HTML and two main shards."""
import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument("regular", type=Path)
p.add_argument("supplemental", type=Path)
p.add_argument("evidence", type=Path)
p.add_argument("council_html", type=Path)
a = p.parse_args()
load = lambda f: json.loads(f.read_text(encoding="utf-8"))
evidence = load(a.evidence)
source = a.council_html.read_bytes()
assert hashlib.sha256(source).hexdigest() == evidence["sources"]["councilRoster"]["sha256"]
section = source.decode("utf-8").split("直轄市高雄市議會第六屆議員<br>", 1)[1]
body = section.split("議員：<br>", 1)[1].split("<br><br>", 1)[0]
tokens = [s.strip() for s in body.replace("<br>", "").split("、")]
names = lambda rows: {re.sub("（.*）$", "", x) for x in rows}
new_members = names([x for x in tokens if x.endswith("（補選）")])
officers = set(re.search(r"議　長：([^<]+)<br>\s*副議長：([^<]+)", section).group(1).split("、"))
officers.add(re.search(r"副議長：([^<]+)", section).group(1))
before = names([x for x in tokens if not x.endswith("（補選）")]) | officers
assert len(tokens) == 60 and len(new_members) == 18 and len(before) == 44
assert set(evidence["rosterCheck"]["beforeByElection"]) == before
regular = {
    row["candidate_name_official"] for row in load(a.regular)["candidacies"]
    if row["contest_id"].startswith("2002-council:高雄市:") and row["elected_official"]
}
assert regular == before
staged = {(r["contestId"], r["name"]):r for r in evidence["candidateFieldUpdates"]}
assert len(staged) == len(evidence["candidateFieldUpdates"]) == 47
historical, winners, counts = set(), set(), Counter()
for c in load(a.supplemental)["contests"]:
    cid = c["id"]
    if not cid.startswith("by:council:2004-07-17:高雄市:"):
        continue
    for row in c["partial_candidate_returns"]["rows"]:
        key = (cid, row["name"])
        assert key in staged and key not in historical and key[1] not in before
        assert staged[key]["incumbent"] is False and "votes" not in staged[key]
        assert row.get("incumbent") in (None, False)
        historical.add(key)
        counts[cid] += 1
        if row["elected"]:
            winners.add(row["name"])
assert set(staged) == historical and new_members == winners
assert counts == {c["contestId"]:c["n"] for c in evidence["districtSummary"]}
print(f"PASS: {len(regular)} same-term elected names matched; {len(staged)} incumbent gaps checked over {len(counts)} contests; {len(winners)} by-election winners; no vote values staged.")
