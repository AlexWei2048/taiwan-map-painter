import hashlib
import json
import re
import sys
from pathlib import Path

# Run from an evidence directory populated with originals and baseline snapshots.
root = Path(__file__).parent
e = json.loads((root / "evidence.json").read_text())
by = {x["id"]: x for x in json.loads(Path(sys.argv[1]).read_text())["contests"]}
tasks = {x["taskId"]: x for x in json.loads(Path(sys.argv[2]).read_text())["records"]}
for r in e["records"]:
    b = by[r["contestId"]]
    assert b["districtNumber"] == r["district"] and b["date"] == r["date"]
    assert b["nature"] == r["nature"] and b["term"] == 14 and b["candidates"] is None
    assert r["taskId"] in tasks and all(v is None for v in r["formalFields"].values())
h = next(c for c in by[e["records"][0]["contestId"]]["partial_candidate_returns"]["rows"] if c["name"] == "胡振英")
assert h["elected"] is None and h["votes"] is None and e["records"][0]["observations"]["councilArchiveReportsElected"]
assert e["records"][1]["leadOnly"] and not by[e["records"][1]["contestId"]].get("partial_candidate_returns")
for key, f in {"timeline": "chronology.pdf", "minutes258": "258.pdf", "minutes260": "260.pdf", "nccu2002": "nccu2002.html", "council": "20240723032542.html"}.items():
    assert hashlib.sha256((root / f).read_bytes()).hexdigest() == e["sources"][key]["sha256"], key
for f in ("20240217080040.html", "20240723032542.html"):
    raw = (root / f).read_text()
    comment = [c for c in re.findall(r"<!--(.*?)-->", raw, re.S) if "胡振英" in c]
    assert len(comment) == 1
    assert "第十選區邱勝英議員89年1月19日因病逝，同年補選由胡振英當選。" in comment[0]
    assert "胡振英" not in re.sub(r"<!--.*?-->", "", raw, flags=re.S)
assert hashlib.sha256((root / "20240217080040.html").read_bytes()).hexdigest() == e["sources"]["council"]["replica"]["sha256"]
print("PASS: 2 baseline cases and open tasks; 6 source fingerprints; archived winner and formal fields remain separate")
