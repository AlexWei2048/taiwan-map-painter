#!/usr/bin/env python3
"""Match a visual transcription of official registration scans, not election returns."""
import argparse
import csv
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument("--repo", type=Path, default=Path.cwd())
ap.add_argument("--pdf-dir", type=Path)
ap.add_argument("--write", action="store_true")
args = ap.parse_args()
here = Path(__file__).resolve().parent
source = json.loads((here / "source.json").read_text())
base = json.loads((args.repo / "assets/history-local-2005.json").read_text())
if args.pdf_dir:
    for f, s in source["files"].items():
        assert hashlib.sha256((args.pdf_dir / f).read_bytes()).hexdigest() == s["sha256"]
assert source["files"]["d2.pdf"]["sha256"] == source["files"]["d8.pdf"]["sha256"]

def lookup(r):
    cid = r["contest_id"]
    m = re.fullmatch(r"2005-council:屏东县:[^:]+:第(\d+)选举区", cid)
    if m:
        return "council", m[1], int(r["ballot_number"])
    if cid == "2005-township:屏东县:regional:琉球乡":
        return "township", "琉球乡", int(r["ballot_number"])
    return None

existing = {lookup(row): row for row in base["candidacies"] if lookup(row)}
party = dict(T="台灣團結聯盟", K="中國國民黨", D="民主進步黨", P="親民黨", **{"-": ""})
evidence, differences, counts, seen = [], [], Counter(), set()
with (here / "printed-registration.tsv").open(newline="") as f:
    for row in csv.DictReader(f, delimiter="\t"):
        names, sex, codes = row["names"].split(), row["sex"], row["party_codes"]
        assert len(names) == len(sex) == len(codes), row
        for i,(n,s,c) in enumerate(zip(names,sex,codes), int(row["first_ballot"])):
            key = (row["office"],row["district_or_town"],i)
            assert key not in seen
            seen.add(key)
            b = existing[key]
            counts[key[0]] += 1
            party_as_printed = party[c]
            assert s == b["gender"], (key,s,b["gender"])
            details = [*key,row["pdf"],row["page"]]
            if n != b["candidate_name_official"]:
                differences.append([*details, "candidate_name_official",n,b["candidate_name_official"]])
            # The election bulletin predates the result: 黨籍 is membership,
            # not the formal recommendation field. Blank remains blank.
            if party_as_printed:
                curr = b["party_name_official"]
                if party_as_printed.replace("臺","台") != curr.replace("臺","台"):
                    differences.append([*details, "membership_vs_recommendation",party_as_printed,curr])
            evidence.append([*details,n,s,party_as_printed,"現任議員" if key == ("council","16",1) else ""])
assert seen == set(existing)
assert counts == {"council":93,"township":2}, counts
assert existing[("council","16",1)]["incumbent_at_election"] is True

def export(name, headers, rows):
    with (here/name).open("w" if args.write else "r", newline="", encoding="utf-8") as f:
        if args.write:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(headers.split())
            w.writerows(rows)
        else:
            assert list(csv.reader(f)) == [headers.split(),*[[str(x) for x in row] for row in rows]], name

header = "office district_or_town ballot_number pdf page"
export("registration.csv",header+" printed_name printed_sex printed_party_membership printed_incumbency_explicit",evidence)
export("comparison-differences.csv",header+" field printed existing",differences)
print(counts, len(differences),differences,"explicit party membership",sum(bool(r[-2]) for r in evidence))
