import hashlib, json, pathlib, sys
p = pathlib.Path(__file__).with_name("evidence.json")
d = json.loads(p.read_text(encoding="utf-8"))
assert d["contestId"] == "by:township:1993-03-13:台北县:新店市"
rows = d["candidateReturns"]["rows"]
assert [(r["name"], r["votes"]) for r in rows] == [("鄭三元",49888),("許曹德",23218),("顏固傳",6413),("高正義",1348),("孫德紀",877)]
assert len({r["name"] for r in rows}) == 5 and sum(r["elected"] for r in rows) == d["election"]["seats"]
assert all(r["number"] is None and r["recommendedParty"] is None for r in rows)
t=d["partialTurnout"]
assert sum(r["votes"] for r in rows) == 81744 <= t["ballots"] <= t["electorate"]
assert round(100*t["ballots"]/t["electorate"],2) == t["reportedTurnoutPercent"] == 50.58
assert t["ballots"] - 81744 == 947 and t["valid"] is t["invalid"] is None
if len(sys.argv) > 1:
    assert hashlib.sha256(pathlib.Path(sys.argv[1]).read_bytes()).hexdigest() == d["sources"]["cna"]["sha256"]
print("5 reported candidate returns; count, turnout, null fields and optional original SHA-256 verified")
