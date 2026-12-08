#!/usr/bin/env python3
"""Apply only the independently matched 1992 Lienchiang roster evidence.

This does NOT resolve the geographic source conflict or change any vote.
Run from repository root; --check verifies the exact patch without writing.
"""
import argparse
import json
from pathlib import Path

p = argparse.ArgumentParser()
p.add_argument("--check", action="store_true")
args = p.parse_args()
path = Path("reports/coverage-evidence-v2.json")
report = Path("reports/legislative-original-register-verification-20261202.json")
raw = path.read_text(encoding="utf-8")
data = json.loads(raw)
rows = [x for x in json.loads(report.read_text(encoding="utf-8"))["results"]
        if x["year"] == 1992 and x["county"] == "连江县"]
assert len(rows) == 1
q = rows[0]
assert q["complete"] is True and q["sourceConflict"] is True
assert not q["incompatible"] and not q["conflictingIds"]
assert all(not q[k] for k in ("unmatched", "electedDifferences", "voteDifferences", "extras"))
assert q["expectedCandidates"] == q["actualCandidates"] == 2
assert q["expectedContests"] == q["actualContests"] == 1
assert q["candidateIds"] == [
    "legislative:1992:regional:连江县:连江县:01:曹原彰",
    "legislative:1992:regional:连江县:连江县:02:曹尔忠",
]
assert q["contestIds"] == ["legislative:1992:regional:连江县:连江县"]
indices = [i for i,x in enumerate(data["entries"]) if
           (x["year"], x["office"], x["county"]) == (1992, "legislative", "连江县")]
assert len(indices) == 1
idx = indices[0]
old = data["entries"][idx]
assert old["sourceConflict"] is True and old.get("conflictNote") and old.get("knownGap")
patch = dict(expectedCandidates=2, expectedContests=1,
             candidateIds=q["candidateIds"], contestIds=q["contestIds"],
             rosterVerified=True, referenceOnly=False,
             source="https://vote.nccu.edu.tw/cec/vote3.asp?pass1=J9AA%3AI8888888888iii%28%28",
             rosterVerificationReport=str(report),
             note="政大原始区域民代逐人查询表按县市、选区、号次、姓名、县级票数及当选标记核对一致。名录核验与乡镇票表冲突分属不同证据维度；保留 sourceConflict 及原始冲突说明，不认证乡镇票数、分票种选举人数或历史边界。")
for k,v in patch.items():
    assert k not in old or old[k] == v, f"Existing evidence differs: {k}; review manually"
new = dict(old, **patch)
def format_entry(obj):
    lines = json.dumps(obj, ensure_ascii=False, indent=2).splitlines()
    return "\n".join([lines[0]] + ["    "+x for x in lines[1:]])
assert raw.count(format_entry(old)) == 1
out = raw.replace(format_entry(old), format_entry(new), 1)
result = json.loads(out)
assert result["entries"][idx] == new
assert new["sourceConflict"] is True
result["entries"][idx] = old
assert result == data
if not args.check and raw != out:
    path.write_text(out, encoding="utf-8")
print("Verified: only the 1992 Lienchiang roster evidence entry changes; geographic conflict retained.")
