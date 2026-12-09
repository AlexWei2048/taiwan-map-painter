"""Verify against the checked-out main data and downloaded source files."""
import hashlib
import html
import json
import pathlib
import re
import sys

p = pathlib.Path
e = json.loads(p(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
db = json.loads(p(sys.argv[1]).read_text(encoding="utf-8"))
records = [r for r in db["contests"] if r["id"] == e["contestId"]]
assert len(records) == 1 and records[0]["date"] == "2008-01-19"
rows = [r for r in records[0]["partial_candidate_returns"]["rows"] if r["name"] == e["candidateName"]]
assert len(rows) == 1 and all(rows[0][k] is None for k in ["party", "number", "votes"])
assert records[0]["partial_candidate_returns"]["expectedCandidates"] == 3
matches = [
    ("nomination.html", "utf-8", ["民進黨彰化縣黨部推徵林連堂參選", "2007.11.23", "溪州鄉長進行補選"]),
    ("meeting252.html", "cp950", ["林連堂等 3 人", "12 月 25 日", "政見稿"]),
    ("meeting253.html", "cp950", ["溪州鄉第 15 屆鄉長", "1 月 17 日、 18 日印製選票"]),
]
for source, (file, encoding, expected) in zip(e["evidence"], matches, strict=True):
    b = (p(sys.argv[2]) / file).read_bytes()
    assert hashlib.sha256(b).hexdigest() == source["sha256"], file
    raw = html.unescape(re.sub(r"<[^>]+>", " ", b.decode(encoding)))
    norm = re.sub(r"\s+", " ", raw)
    for token in expected:
        assert token in norm, (file, token)
assert e["decisions"]["party_name"] is None and e["decisions"]["votes"] is None
print("PASS: one missing official party field, three source hashes and event-specific locators; no formal value inferred")
