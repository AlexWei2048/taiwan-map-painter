import json
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

p = Path(__file__).parent
e = json.loads((p/"evidence.json").read_text())
records = json.loads(Path("sources/history-expansion/national-assembly-by-elections-staging.json").read_text())["records"]
r93 = next(r for r in records if r["date"]=="1993-10-02" and r["county"]=="臺中縣")
r99 = next(r for r in records if r["date"]=="1999-03-27" and r["county"]=="臺南市")
assert r93["towns"] == e["taichung_1993"]["preceding_regular_election"]["towns"]
assert r93["seats"] == 2 and e["taichung_1993"]["preceding_regular_election"]["locator"].startswith("1991")
assert e["tainan_1999"]["towns"] == ["東區","南區","中區","安平區"]
assert len(e["tainan_1999"]["identity_evidence"]) == len(r99["candidates"])
assert {x["name"] for x in e["tainan_1999"]["identity_evidence"] if x["gender"] is None} == {"蔡啟新"}
assert {x["name"] for x in e["tainan_1999"]["identity_evidence"]} == {x["name"] for x in r99["candidates"]}
t = r99["statistics"]
assert t["valid_votes"]+t["invalid_votes"] == t["ballots_cast"]
round_pct = (Decimal(t["ballots_cast"])*100/t["registered_voters"]).quantize(Decimal(".01"),rounding=ROUND_HALF_UP)
assert round_pct == Decimal(str(e["tainan_1999"]["turnout_pct_reported"])) == Decimal("17.65")
print("PASS: 1993 same-term six-unit scope, 1999 historical four-unit scope and official rounded turnout, three explicit identity markers")
