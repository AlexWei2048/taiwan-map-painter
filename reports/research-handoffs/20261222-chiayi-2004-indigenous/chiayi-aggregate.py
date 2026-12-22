import json,re,collections as C,hashlib
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
s=json.load(open('/tmp/islnext/main/assets/village-elections/2004-legislative-regional/10010.json'));ref=s['historicalReferenceScope']['unitCodes'];by=C.defaultdict(dict)
for u in s['units']:
 if u['unitType']=='village':
  assert u['nameOfficial'] not in by[norm(u['townOfficial'])]
  by[norm(u['townOfficial'])][u['nameOfficial']]=u
out={}
for b in ['plains','mountain']:
 d=json.load(open('chiayi-'+b+'-replay.json'));units=[];maps={};held=[]
 for t,rs in d['good'].items():
  town=norm(t);orig=by[town];tc=next(iter(orig.values()))['townCode'];groups=C.defaultdict(list)
  for r in rs:
   label=r['label']; names=[n for n in orig if label.startswith(n) and re.fullmatch(r'[0-9０-９、,，.．\-－鄰全村里部及至（）() ]*',label[len(n):])]
   # Never infer an alternate village from a variant or split an original reporting row.
   name=names[0] if len(names)==1 else label
   groups[name].append((r,len(names)==1))
  for n,rr in groups.items():
   rows=[r for r,_ in rr];single=all(ok for _,ok in rr)
   rid=ref.get(orig[n]['id']) if single else None
   uid='cy2004:'+b+':'+tc+':'+hashlib.sha256(n.encode()).hexdigest()[:12]
   if rid:maps[uid]=rid
   if not single:held.append([t,n])
   units.append(dict(id=uid,town=town,townOfficial=rows[0]['town'],townCode=tc,nameOfficial=n,name=norm(n),unitType='village' if single else 'unresolved',voteCells=[sum(r['votes'][i] for r in rows) for i in range(9)],stats=[sum(r['stats'][i] for r in rows) for i in range(4)],sourceRows=[[r['station'],r['label'],r['page']] for r in rows],referenceCode=rid,regionalOriginalUnit=orig[n]['id'] if single else None))
 out[b]=dict(units=units,maps=maps,heldUnits=held,remainingTowns=[])
 print(b,len(units),len(maps),len(held),held)
Path('chiayi-aggregated.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
