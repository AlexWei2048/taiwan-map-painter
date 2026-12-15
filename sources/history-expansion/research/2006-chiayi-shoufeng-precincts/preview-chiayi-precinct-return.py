"""Research-only preview of source-sidecar and runtime evidence metadata; no production writes."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile

repo, out = (Path(x).resolve() for x in sys.argv[1:])
assert not out.is_relative_to(repo), "Use a scratch output directory outside the supplied repository."
here = Path(__file__).resolve().parent
load = lambda p: json.loads(p.read_text())
cid = "by:legislative:2006-03-11:嘉义市:all"
task = "village:" + cid
current, = [x for x in load(repo/"assets/history-by-elections.json")["contests"] if x["id"] == cid]
mirr = load(repo/"sources/history-by-election-gazette-returns.json")[cid]
assert (current["date"], current["nature"], current["office"], current["electorate"]) == ("2006-03-11", "by-election", "legislative", "regional")
assert "precinctReturnEvidence" not in current and "precinctReturnEvidence" not in mirr, "Check existing adoption first."
assert all(current[k] == mirr[k] for k in ("candidates","turnout","town_results"))
old, = [x for x in load(repo/"reports/village-by-election-queue.json")["tasks"] if x["id"] == task]
assert old["state"] == "missing"
assert not any(cid in str(x) for x in load(repo/"assets/village-elections/manifest.json")["datasets"])
source = load(here/"evidence.json")["contests"][0]
assert source["id"] == cid and hashlib.sha256((here/"chiayi-original.pdf").read_bytes()).hexdigest() == source["sha256"]
with tempfile.TemporaryDirectory() as p:
    subprocess.run([sys.executable, str(here/"replay-precinct-intake.py"), str(repo), p], check=True)
    fresh = Path(p)/"precinct-intake.json"
    reference = here/"precinct-intake.json"
    assert fresh.read_bytes() == reference.read_bytes()
    intake = load(fresh)["chiayi"]
assert intake["id"] == cid and intake["candidateOrderByBallotNumber"] == [x["name"] for x in current["candidates"]]
assert [x["number"] for x in current["candidates"]] == [1,2]
cols = intake["precinctColumns"]
raw = [dict(zip(cols, r, strict=True)) for r in intake["precincts"]]
assert [r["station"] for r in raw] == list(range(1,190))
assert [(r["station"],r["villageSource"]) for r in raw if r["villageSource"]=="磚"] == [(126,"磚"),(127,"磚"),(128,"磚")]
assert set(r["pdfPage"] for r in raw) == set(source["pages"])
keys=("votes1","votes2","valid","invalid","ballots","issuedNotCast","issued","unused","electorate")
for r in raw:
    assert all(type(r[k]) is int and r[k]>=0 for k in keys)
    assert r["votes1"]+r["votes2"]==r["valid"]
    assert r["valid"]+r["invalid"]==r["ballots"]
    assert r["ballots"]+r["issuedNotCast"]==r["issued"]
    assert r["issued"]+r["unused"]==r["electorate"]
parents=[(current,raw),*((x,[r for r in raw if r["districtSource"]==x["name"]]) for x in current["town_results"])]
parent_receipt=[]
for record,rr in parents:
    name=record.get("name","全市合計")
    total={k:sum(r[k] for r in rr) for k in keys}
    assert list(total.values())==source["subtotals"][name]
    assert [total[f"votes{x['number']}"] for x in record["candidates"]]==[x["votes"] for x in record["candidates"]]
    assert all(total[k]==record["turnout"][k] for k in ("electorate","ballots","valid","invalid"))
    parent_receipt.append({"area":name,"stations":len(rr),"totals":total})
assert [r["stations"] for r in parent_receipt]==[189,90,99]
evidence_ref = "sources/history-expansion/research/2006-chiayi-shoufeng-precincts/precinct-intake.json"
ev={"source":source["source"],"sourceSha256":source["sha256"],"precinctCount":189,
    "totals":{**current["turnout"],"candidateVotes":[x["votes"] for x in current["candidates"]]},
    "evidenceLevel":"official-text-total-checked-research-transcription-reconciled",
    "evidenceReport":evidence_ref,"researchPR":338,"review":"同届五页开票表重放189所；按东、西区及全市对账。原列里名仅保留原字，不建立村里映射；寿丰另案不含。"}
rows=[{"precinct":r["station"],"pdfPage":r["pdfPage"],**{k:r[k] for k in keys},
       "districtAsPrinted":r["districtSource"],"villageLabelAsPrinted":r["villageSource"],"villageCode":None,
       "labelHeld":r["villageSource"]=="磚"} for r in raw]
pack={"schemaVersion":1,"status":"research-preview-not-production","contestId":cid,
      "nature":"by-election","electionDate":current["date"],"ballot":"regional",
      "proposal":{"key":"precinctReturnEvidence","expected":"missing-key-not-null",
                  "targets":["assets/history-by-elections.json","sources/history-by-election-gazette-returns.json"],"value":ev},
      "precinctRows":rows,"parentReconciliation":parent_receipt,
      "geometryOrVillageMappingProposed":False,"shoufengIncluded":False}
out.mkdir(parents=True, exist_ok=True)
with (out/"chiayi-2006-precinct-return-preview.json").open("x") as f:
    f.write(json.dumps(pack, ensure_ascii=False, indent=2)+"\n")
print("189 precincts, 378 votes, 756 turnout cells, 3 parent controls; runtime/source-sidecar evidence preview only.")
