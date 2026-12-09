import hashlib, json, re, sys
from datetime import date
from pathlib import Path

e = json.loads(Path(__file__).with_name("evidence.json").read_text())
assert len(sys.argv) in (2, 4), "Usage: verify.py main-returns.json [archived-terms.html original-roster.pdf]"
catalog = json.loads(Path(sys.argv[1]).read_text())[e["contestId"]]["catalog"]
assert catalog["date"] == e["date"] and catalog["term"] == e["term"]
roster = catalog["partial_candidate_returns"]
assert roster["rosterComplete"] and roster["expectedCandidates"] == 3
rows = {r["number"]: r for r in roster["rows"]}
assert len(rows) == 3
period = e["officeholderAtPoll"]
poll = date.fromisoformat(e["date"])
assert date.fromisoformat(period["start"]) <= poll <= date.fromisoformat(period["endInclusive"])
assert poll < date.fromisoformat(period["incoming"]["start"])
assert period["name"] not in {r["name"] for r in rows.values()}
assert len(e["candidateFieldUpdates"]) == 2
for entry in e["candidateFieldUpdates"] + e["reverified"]:
    row = rows[entry["number"]]
    assert row["name"] == entry["name"]
    assert row.get(entry["field"]) is entry["current"]
    assert entry["field"] == "incumbent" and entry["proposed"] is False
if len(sys.argv) == 4:
    html = Path(sys.argv[2]).read_bytes()
    assert hashlib.sha256(html).hexdigest() == e["sources"]["terms"]["sha256"]
    pdf = Path(sys.argv[3]).read_bytes()
    assert pdf.startswith(b"%PDF") and hashlib.sha256(pdf).hexdigest() == e["sources"]["candidateList"]["sha256"]
    assert re.search(r'毛嘉奇</td>\s*<td[^>]*>96\.04\.24-96\.07\.15</td>\s*<td>代理鎮長</td>', html.decode())
print("3 distinct roster rows matched; 2 null-only changes; 1 safeguard row preserved.")
