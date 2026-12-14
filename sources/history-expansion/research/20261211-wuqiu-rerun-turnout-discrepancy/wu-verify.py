"""Run in source directory: python wu-verify.py wu-evidence.json wbase.json history-by-elections.json"""
import hashlib
import json
import re
import subprocess
import sys
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
e, base, prod = [json.loads(Path(x).read_text()) for x in sys.argv[1:4]]
assert all(not (x["date"] == "2006-12-23" and "烏坵" in x.get("district","")) for x in prod["contests"])
assert base["contest"]["nature"] == "re-election" and base["contest"]["date"] == "2006-12-23"
assert base["contest"]["excludeFromByElectionDenominator"]
txt = {}
for doc in e["sources"]:
    p = doc["fixture"]
    assert hashlib.sha256(Path(p).read_bytes()).hexdigest() == doc["sha256"]
    page = str(doc["pdfPage"])
    txt[doc["id"]] = subprocess.check_output(["pdftotext","-f",page,"-l",page,"-layout",p,"-"],text=True)
row = next(l for l in txt["overview"].splitlines() if l.lstrip().startswith("烏坵鄉"))
numbers = [Decimal(x) for x in re.findall(r"\d+(?:\.\d+)?",row)]
o = e["observations"]["overview"]
assert (numbers[0],numbers[1],*numbers[8:11],numbers[-2]) == tuple(Decimal(str(o[k])) for k in ["population","registered","cast","valid","invalid","printedElectorateBasedTurnout"])
row = next(l for l in txt["detailed-count"].splitlines() if l.lstrip().startswith("烏坵鄉"))
nums = [Decimal(x) for x in re.findall(r"\d+(?:\.\d+)?",row)]
d = e["observations"]["detailedCount"]
assert (nums[-2],nums[4],nums[2],nums[3],nums[-1]) == tuple(Decimal(str(d[k])) for k in ["registered","cast","valid","invalid","printedTurnout"])
assert [o[k] for k in ["registered","cast","valid","invalid"]] == [d[k] for k in ["registered","cast","valid","invalid"]] == [base["statistics"][0][k] for k in ["registeredVoters","ballotsCast","validVotes","invalidVotes"]]
def pct(den):
    return (Decimal(o["cast"]) * 100 / den).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
assert pct(o["registered"]) == Decimal("25.92")
assert pct(o["population"]) == Decimal("19.41")
assert base["statistics"][0]["turnoutPrinted"] == "25.92%"
notice = "".join(txt["election-notice"].split())
for s in ("金選一字第0952650250號","95年11月15日","95年度選上字第1號","該鄉行政區域為選舉區","重行選舉","名額：1人"):
    assert s in notice, s
print("PASS: 3 PDF fingerprints, 4 identical vote totals, both rate denominators, notice text and no by-election duplication")
