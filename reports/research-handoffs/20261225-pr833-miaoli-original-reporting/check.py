import sys,base64,gzip,xlrd,hashlib,json
from pathlib import Path
from collections import Counter
root=Path(sys.argv[1] if len(sys.argv)>1 else ".")
def gh(x):return hashlib.sha1(("blob "+str(len(x))+"\0").encode()+x).hexdigest()
def sha(x):return hashlib.sha256(x).hexdigest()
wb,c0,c1,p0,p1=[(root/path).read_bytes() for path in ["sources/history-expansion/research/2026-miaoli-indigenous-original-village-statistics/cec-miaoli-table-3-2.xls.gz","sources/history-expansion/research/2026-miaoli-indigenous-original-village-statistics/candidate-miaoli-reporting-plains.json.gz","sources/history-expansion/research/2026-miaoli-indigenous-original-village-statistics/candidate-miaoli-reporting-mountain.json.gz","assets/village-precincts/2026-council-reporting-10005-plains.json","assets/village-precincts/2026-council-reporting-10005-mountain.json"]]
raw=gzip.decompress(wb); assert sha(raw)=="4c414e649bdab676be6db02239af8981d29e27a28e5cc9999d19571f05632858"
w=xlrd.open_workbook(file_contents=raw)
def integer(x):
 if isinstance(x,float):assert x==int(x);return int(x)
 return int(str(x).strip().replace(",",""))
def station(v):return str(integer(v)).zfill(4)
results={}
for ballot,c,p,n in [("plains",c0,p0,"第7選舉區"),("mountain",c1,p1,"第8選舉區")]:
 cj=json.loads(gzip.decompress(c));pj=json.loads(p)
 rows=cj["units"];prods=pj["units"]
 cm={r["reportingKey"]:r for r in rows};pm={r["reportingKey"]:r for r in prods}
 assert len(cm)==len(rows) and len(pm)==len(prods)
 held=set(cm)-set(pm);extra=set(pm)-set(cm)
 assert not extra
 assert held==({"5823087abb3181dd595a259e"} if ballot=="plains" else set())
 assert all({**cm[k],"researchPR":833,"researchHead":"5e86dcff9758c7c81b2f3499c3416b0a8aec8ea2"}==v for k,v in pm.items())
 sh=w.sheet_by_name(n);stationRows={}
 for i in range(5,sh.nrows):
  r=sh.row_values(i);v=r[2]
  if not str(v).strip():continue
  try:k=station(v)
  except ValueError:continue
  assert k not in stationRows
  stationRows[k]=(i+1,r)
 assert len(stationRows)==508
 votes=[sum(integer(r[c]) for i,r in stationRows.values()) for c in [3,4]]
 stats={k:sum(integer(r[c]) for i,r in stationRows.values()) for k,c in [("valid_votes",5),("invalid_votes",6),("ballots_cast",7),("registered_voters",11)]}
 evidence=[]
 for u in rows:
  observed={k:0 for k in ["valid_votes","invalid_votes","ballots_cast","registered_voters"]};cv={k:0 for k in u["candidateVotesControlOnly"]}
  assert u["unitId"] is None and u["mappingNotProposed"] and u["boundaryNotProposed"]
  for e in u["stationEvidence"]:
   assert e["sheet"]==n
   idx,r=stationRows[e["station"]]
   assert idx==e["rows"][0]
   ll=[str(sh.cell_value(i-1,1)).strip() for i in e["rows"]]
   assert ll==e["originalLabelLines"],(e,ll)
   for k,cx in [("valid_votes",5),("invalid_votes",6),("ballots_cast",7),("registered_voters",11)]:observed[k]+=integer(r[cx])
   for k in cv:cv[k]+=integer(r[3 if k.endswith("002") else 4])
   evidence.append([u["reportingKey"],e["station"],e["rows"],ll])
  assert observed==u["statisticsAfter"] and cv==u["candidateVotesControlOnly"],u["reportingKey"]
  assert all(x==0 for x in observed.values()) and all(x==0 for x in cv.values())
 results[ballot]={"candidateBlob":gh(c),"productionBlob":gh(p),"candidateGroups":len(cm),"productionGroups":len(pm),"held":sorted(held),"stationEvidenceRows":len(evidence),"allStationRows":len(stationRows),"allStationCandidateVotes":votes,"allStationStatistics":stats,"matchedKeys":sorted(pm),"evidence":evidence}
hold=w.sheet_by_name("第7選舉區")
assert station(hold.cell_value(177,2))=="0156" and hold.cell_value(177,1)=="三湖村"
assert station(hold.cell_value(180,2))=="0159"
holdzero=hold.row_values(177);heldmap=hold.row_values(180)
print("RESULT "+json.dumps({"workbookBlob":gh(wb),"workbookBytes":len(raw),"workbookSha":sha(raw),"results":results,"held0156":holdzero,"official0159":heldmap,"official0159Labels":[hold.cell_value(i,1) for i in range(180,183)]},ensure_ascii=False))

# Re-read archived scope disposition and current formal village shards.
scope=json.loads(gzip.decompress((root/"sources/history-expansion/research/2026-miaoli-indigenous-original-village-statistics/miaoli-scope-disposition.json.gz").read_bytes()))
c=Counter(x["decision"] for x in scope)
assert c=={"same_label_different_station_set_hold":153,"same_scope_same_fields_do_not_reoffer":243,"unmatched_original_reporting_scope":88,"same_station_set_with_different_label_or_values_hold":5,"positive_statistics_already_in_mapped_subset_hold":1}
matched=[]
for ballot in ("plains","mountain"):
 data=json.loads((root/f"assets/village-elections/2026-council-{ballot}/10005.json").read_bytes())
 mapped={r["id"]:r for r in data["units"]}
 for x in scope:
  if x["decision"]!="same_scope_same_fields_do_not_reoffer" or f"-{ballot}:" not in x["taskId"]:continue
  assert len(x["comparison"])==1
  y=mapped[x["comparison"][0]["id"]]
  assert y["stationIds"]==x["stationIds"]
  assert y["statistics"]==x["statisticsAfter"]
  assert dict(y["votes"])==x["candidateVotesControlOnly"]
  assert sorted(y["printedVillageLabels"])==sorted(x["originalMembers"])
  matched.append([x["reportingKey"],y["id"]])
assert len(matched)==243
print("DUPLICATE_GROUPS",len(matched),dict(c))
