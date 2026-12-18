import copy, hashlib, json, sys
from pathlib import Path
p=Path(sys.argv[1]); raw=p.read_bytes(); d=json.loads(Path(sys.argv[2]).read_text()); c=d["candidate"]
assert hashlib.sha256(raw).hexdigest()==c["originalFileSha256"]
j=json.loads(raw); z=copy.deepcopy(j); a=z["districts"][171]; assert a["county"]=="嘉義市" and a["number"]==1 and a["candidates"][4]==[5,"馮日舒",1776,"中國國民黨","男",False] and "5" not in a["incumbent_sources"]
v=d["reconciliation"]; ds=sorted([r for r in j["districts"] if r["county"]=="嘉義市"],key=lambda t:t["number"]); mismatches=[]
for i,b in enumerate(ds):
 assert [x[0] for x in b["candidates"]]==list(range(1,len(v["ballotVoteVectors"][i])+1))
 assert [x[0] for x in b["candidates"] if x[5]]==v["winners"][i]
 for x,y in zip(b["candidates"],v["ballotVoteVectors"][i]):
  if x[2]!=y:mismatches.append((b["number"],x[0],x[1],x[2],y))
assert mismatches==[(2,17,"吳榮安",5129,5119)]
a["candidates"][4][1]=c["changes"][0]["candidate"];a["incumbent_sources"]["5"]=c["changes"][1]["candidate"]
assert a["candidates"][4][1]=="馮百舒" and a["incumbent_sources"]["5"]["value"] is True
assert [x[2:] for x in a["candidates"]]==[x[2:] for x in ds[0]["candidates"]]
a["candidates"][4][1]="馮日舒"; del a["incumbent_sources"]["5"];assert z==j
print("PASS: 35/35 elected statuses, 34/35 vote values, 1 held discrepancy; 1 name and 1 incumbency proposed, no production write.")
