import json,re,unicodedata,collections,zipfile
from pathlib import Path
p=json.loads(Path("formal.json").read_text()); towns={q["name"]:q for q in p["town_results"]}
def n(s):return unicodedata.normalize("NFKC",s).replace("台","臺")
pat=re.compile(r'^\s*(\S.*?)\s+((?:[0-9,]+\s+){10})[0-9.]+%\s*$')
rowpat=re.compile(r'^(.+?)\s+([0-9]{3})$')
raw=[]; parents={}; town=None
for page,txt in enumerate(Path("form8.txt").read_text().split("\f"),1):
 for line in txt.splitlines():
  m=pat.match(line)
  if not m: continue
  s,ns=m.groups(); vals=[int(v.replace(",","")) for v in ns.split()]; s=n(s.strip())
  if s in towns or s=="總計": parents[s]=vals; town=s if s!="總計" else None;continue
  rr=rowpat.match(s)
  if not rr:print("other",page,s);continue
  label,k=rr.groups(); label=n(label.strip()).split()[-1];k=int(k)
  assert town in towns and k not in [r["station"] for r in raw],(town,k)
  assert sum(vals[:3])==vals[3] and vals[3]+vals[4]==vals[5] and vals[5]+vals[6]==vals[7] and vals[7]+vals[8]==vals[9]
  raw.append(dict(town=town,label=label,station=k,page=page,votes=vals[:3],stats=[vals[9],vals[5],vals[3],vals[4]],controls=vals))
mixed={
69:("成功鎮",["和平里","忠仁里"],4,[2,39,31,72,0,72,0,72,155,227]),
71:("成功鎮",["忠仁里","忠智里"],4,[15,163,424,602,4,606,0,606,749,1355]),
122:("池上鄉",["慶豐村","大坡村"],6,[15,85,111,211,1,212,0,212,471,683]),
125:("池上鄉",["錦園村","萬安村"],6,[4,139,94,237,0,237,0,237,429,666]),
144:("長濱鄉",["三間村","樟原村"],7,[2,26,93,121,1,122,0,122,201,323]),
159:("大武鄉",["大鳥村","大竹村"],8,[0,5,22,27,0,27,0,27,121,148])
}
for station,(town,labels,page,vals) in mixed.items():
 txt=Path("form8.txt").read_text().split("\f")[page-1]
 assert all(v in txt for v in labels) and f"{station:03d}" in txt
 raw.append(dict(town=town,label="|".join(labels),combined=labels,station=station,page=page,votes=vals[:3],stats=[vals[9],vals[5],vals[3],vals[4]],controls=vals))
assert sorted(r["station"] for r in raw)==list(range(1,169)),len(raw)
sk=["electorate","ballots","valid","invalid"]
def reduce(rs):return [sum(r["controls"][i] for r in rs) for i in range(10)]
def check(q,rr):return q["votes"]==rr[:3] and all(q["turnout"][k]==rr[i] for k,i in zip(sk,[9,5,3,4]))
assert reduce(raw)==parents["總計"] and check(p,parents["總計"])
for t,q in towns.items():
 rr=[r for r in raw if r["town"]==t]
 assert reduce(rr)==parents[t] and check(q,parents[t]),t
 print(t,len(rr),'labels',len(set(r['label'] for r in rr)),[r['label'] for r in rr if not r['label'].endswith(('村','里'))])
Path('rows.json').write_text(json.dumps(raw,ensure_ascii=False))
