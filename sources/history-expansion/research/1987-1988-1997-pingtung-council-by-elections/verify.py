#!/usr/bin/env python3
"""Run in a directory with evidence, four linked originals, and project assets below."""
import hashlib, json, re, subprocess
from pathlib import Path

e=json.loads(Path("evidence.json").read_text())
for s in e["sources"].values():
    assert hashlib.sha256(Path(s["file"]).read_bytes()).hexdigest()==s["sha256"]
p11=Path("pt11.html").read_text()
p13=Path("pt13.html").read_text()
text=lambda pdf: re.sub(r"\s+","",subprocess.check_output(["pdftotext","-layout",pdf,"-"],text=True))
chron=text("chronology.pdf")
cec=text("cec227.pdf")
main={r["id"]:r for r in json.loads(Path("history-by-elections.json").read_text())["contests"]}
r94={d["number"]:d for d in json.loads(Path("reg94.json").read_text())["districts"] if d["county"] in ("屏东县","屏東縣")}
r05=[r for r in json.loads(Path("reg05.json").read_text())["candidacies"] if r["contest_id"]=="2005-council:屏东县:regional:第5选举区"]
assert all(x in chron for x in ["76.08.15屏東縣議會第11屆議員第5選舉區補選投票","77.08.06屏東縣議會第11屆議員第13選舉區補選投票","86.01.19屏東縣議會第13屆議員第16選舉區補選投票"])
assert all(x in cec for x in ["86年1月19日","86年1月26日公告當選人名單"])
assert all(x in p11 for x in ["76.09.01：補選議員王啟敏、陳長源宣誓","第十三選區：翁玉華、柯柄炎","77.05.10：翁議員玉華解職","77.08.27～77.09.02：補選議員柯炳炎宣誓"])
assert all(x in p13 for x in ["第十六選區：沙本賞／杜靜男","85.11.20杜議員靜男去世","86.02.03沙議員本賞宣誓","85.02.10梅議員文龍解職","85.04.29吳議員天福宣誓"])
assert {r["candidate_name_official"] for r in r05 if r["gender"]=="男"} >= {"王啟敏","陳長源"}
assert any(row[1]=="柯炳炎" and row[4]=="男" for row in r94[13]["candidates"])
assert [[row[1],row[4],row[5]] for row in r94[16]["candidates"]]==[["杜靜男","男",True],["沙本賞","男",False]]
assert r94[16]["seats"] == 1 and r94[16]["scope_names"] == ["霧臺鄉"]
w=[]
for c in e["contests"]:
    assert main[c["contestId"]]["status"]=="catalog-only"
    assert c["date"] == main[c["contestId"]]["date"] and c["date"] >= "1987-07-15"
    assert c["taskId"]==c["contestId"]+"#tickets"
    assert c["observedElectedCount"]==len(c["winners"]) and c["seatCountOfficial"] is None
    for x in c["winners"]:
        assert x["votes"] is x["party"] is x["number"] is None and x["elected"]
        w.append(x["name"])
assert w==["王啟敏","陳長源","柯炳炎","沙本賞"]
assert e["pendingLead"]["electionDate"] is None and e["pendingLead"]["electionMechanism"] is None
print("PASS: 3 known contests, 4 named winners and identity/gender checks, 1 separate tenure lead; no votes assigned.")
