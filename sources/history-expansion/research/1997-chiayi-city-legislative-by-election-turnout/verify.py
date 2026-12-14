#!/usr/bin/env python3
"""Recheck 1997 Chiayi turnout; use the three downloaded originals + main JSON."""
from decimal import Decimal, ROUND_HALF_UP
import hashlib, html, json, re, subprocess, sys
from pathlib import Path
originals, main_file = map(Path, sys.argv[1:3])
e=json.loads(Path(__file__).with_name("evidence.json").read_text(encoding="utf-8"))
for s in e["sources"].values():
    assert hashlib.sha256((originals/s["file"]).read_bytes()).hexdigest()==s["sha256"]
s=(originals/"cna97.html").read_text(encoding="utf-8")
start=s.index("88.  嘉義市立委補選投開票結果")
end=s.index("89.",start)
news=re.sub(r"\s+","",html.unescape(re.sub(r"<[^>]+>","",s[start:end])))
def ptext(f,p,q):
    return re.sub(r"\s+","",subprocess.check_output(["pdftotext","-layout","-f",str(p),"-l",str(q),str(originals/f),"-"],text=True))
official=ptext("cec97.pdf",2,2)
notice=ptext("cec232.pdf",18,19)
assert all(x in news for x in ("中央社記者馮昭嘉義市二十九日電","選舉人數為十七萬七千一百七十一人","六十六點七四","有效票數十一萬四千四百一十七票","廢票則高達三千八百二十六票","六萬三千八百零一票","五萬六百一十六票"))
assert all(x in official for x in ("第二十選舉區嘉義市","蔡同榮六三、八Ｏ一票","黃敏惠五Ｏ、六一六票"))
assert "蕭萬長於86年9月1日辭去立法委員職務" in notice
main=next(c for c in json.loads(main_file.read_text(encoding="utf-8"))["contests"] if c["id"]==e["contestId"])
assert main["date"]==e["electionDate"] and main["turnout"] is None and main["partial_turnout"]["electorate"] is None
expected={d["name"]:(d["votes"],d["elected"],d["party"]) for d in e["candidatesCrosscheck"]}
assert {r["name"]:(r["votes"],r["elected"],r["party"]) for r in main["candidates"]} == expected
t=e["turnout"]
assert [t[x] for x in ("electorate","valid","invalid")]==[177171,114417,3826]
assert sum(i[0] for i in expected.values()) == t["valid"] == main["partial_turnout"]["valid"]
assert t["electorate"] >= t["ballots"] == t["valid"]+t["invalid"] == 118243
assert (Decimal(t["ballots"])*100/Decimal(t["electorate"])).quantize(Decimal(".01"), rounding=ROUND_HALF_UP)==Decimal(str(t["reportedTurnoutPercent"]))
print("PASS: same contest and 2 candidate totals match; 4 turnout fields reconcile and reported 66.74% reproduces.")
