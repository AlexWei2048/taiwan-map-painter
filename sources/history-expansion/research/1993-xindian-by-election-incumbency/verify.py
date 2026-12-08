"""Usage: python verify.py BY_DATA BACKFILL_QUEUE DISTRICT_OFFICE_HTML"""
import hashlib, json, re, sys
from pathlib import Path
from datetime import date

e = json.loads(Path(__file__).with_name("evidence.json").read_text())
b, q = (json.loads(Path(p).read_text()) for p in sys.argv[1:3])
raw = Path(sys.argv[3]).read_bytes()
assert hashlib.sha256(raw).hexdigest() == e["sources"]["office"]["sha256"]
s = raw.decode()
for name, dates in [("盧慶忠", "82.01.14-82.03.31"), ("鄭三元", "82.04.01-87.02.28"), ("鄭貞德", "75.03.01-82.01.13")]:
    rows = [r for r in re.findall(r"<tr\b[^>]*>.*?</tr>", s, re.S) if name in r]
    assert len(rows) == 1 and dates in rows[0]
    if name == "盧慶忠":
        assert "代理市長" in rows[0]
x = next(x for x in b["contests"] if x["id"] == e["contestId"])
assert any(x["taskId"] == e["taskId"] and x["field"] == "tickets" for x in q["records"])
f = e["facts"]
assert date.fromisoformat(f["acting"]["start"]) <= date.fromisoformat(x["date"]) <= date.fromisoformat(f["acting"]["end"])
assert x["date"] == f["date"] < f["winnerOfficeStart"]
assert f["captionPublicationDate"] != x["date"]
c = {r["name"]: r for r in x["partial_candidate_returns"]["rows"]}
assert set(c) == {r["name"] for r in e["deltas"]}
for delta in e["deltas"]:
    assert delta["field"] == "incumbent" and c[delta["name"]].get("incumbent") is delta["current"]
    assert delta["proposed"] is False
    assert c[delta["name"]]["votes"] is None
print("PASS: official HTML checksum, all three terms, 2 previously blank incumbency fields")
