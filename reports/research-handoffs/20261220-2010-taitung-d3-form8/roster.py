import json,zipfile,collections,unicodedata,re
from pathlib import Path
form=json.loads(Path("formal.json").read_text()); raw=json.loads(Path("rows.json").read_text())
def n(s):return unicodedata.normalize("NFKC",s).replace("台","臺")
towncodes={t["name"]:"10014"+t["code"] for t in form["town_results"]}
versions=[]
for file in ("ris200912.zip","ris201003.zip"):
 z=zipfile.ZipFile(file);m=collections.defaultdict(dict)
 for i,line in enumerate(z.read(z.namelist()[0]).splitlines(),1):
  code,sep,rest=line.partition(b",")
  if not code.isdigit() or not code.startswith(b"10014"):continue
  try:name=n(rest.split(b",")[0].decode("cp950").strip())
  except UnicodeError:continue
  m[code[:8].decode()][name]=(code.decode(),i)
 versions.append(m)
groups=collections.defaultdict(list);shared=set()
for r in raw:
 for key in r.get("combined",[]): shared.add((r["town"],key))
 if r.get("combined"):continue
 groups[r["town"],r["label"]].append(r)
units=[];held=[];included=set()
keysets=["electorate","ballots","valid","invalid"]
for (town,v),rs in groups.items():
 code=towncodes[town]; maps=[m[code].get(v) for m in versions]
 reason= "township_only_source" if not v.endswith(("里","村")) else "some_returns_cross_village" if (town,v) in shared else "historic_code_not_exact" if None in maps or maps[0][0]!=maps[1][0] else None
 if reason:
  held.append([town,v,reason,[r["station"] for r in rs]]);continue
 units.append(dict(townNameAsPrinted=town,villageNameAsPrinted=v,historicalVillageCode=maps[0][0],risLines=[m[1] for m in maps],ballotVotes=[sum(r["votes"][j] for r in rs) for j in range(3)],turnout={k:sum(r["stats"][i] for r in rs) for i,k in enumerate(keysets)},originalRowReferences=[dict(id=r["station"],pdfPage=r["page"]) for r in rs]))
 included.update(r["station"] for r in rs)
assert len(set(u["historicalVillageCode"] for u in units))==len(units)
h=[r for r in raw if r["station"] not in included]
print("units",len(units),"stations",len(included),"hold",len(h),"held labels",held,flush=True)
for k,rs in [("included",[r for r in raw if r["station"] in included]),("held",h)]:print(k,[sum(r["votes"][i] for r in rs) for i in range(3)],[sum(r["stats"][i] for r in rs) for i in range(4)])
data=dict(counts=dict(units=len(units),voteCells=len(units)*3,statisticsFields=len(units)*4,acceptedSourceRows=len(included),heldSourceRows=len(h)),units=units,combined=[r for r in h if r.get("combined")],heldLabels=held,heldStations=[dict(station=r["station"],town=r["town"],label=r["label"],page=r["page"],votes=r["votes"],stats=r["stats"]) for r in h])
Path("partial-candidate.json").write_text(json.dumps(data,ensure_ascii=False))
