import json,re,collections as C,hashlib
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(x).replace('臺','台').strip()
s=json.load(open('/tmp/islnext/main/assets/village-elections/2004-legislative-regional/10013.json'));ref=s['historicalReferenceScope']['unitCodes'];by=C.defaultdict(dict)
for u in s['units']:
 if u['unitType']=='village':
  assert u['nameOfficial'] not in by[norm(u['townOfficial'])]
  by[norm(u['townOfficial'])][u['nameOfficial']]=u
x=json.load(open('pingtung-replay.json'));out={}
for b,d in x.items():
 units=[];maps={};held=[]
 for t,o in d['good'].items():
  town=norm(t);orig=by[town];tc=next(iter(orig.values()))['townCode'];groups=C.defaultdict(list)
  # Remove only explicitly printed subdistrict enumeration (一)/(二)..., not arbitrary text.
  for r in o['rows']:
   cleaned=re.sub(r'\([一二三四五六七八九十]+\)','',r['name']).strip('.、 ')
   groups[cleaned].append(r)
  # A single named source must not claim the whole village if another printed group shares its name.
  for n,rs in groups.items():
   same=[z for z in groups if z!=n and (n in re.split('[、.．，,]+',z) or (n in orig and n in z))]
   members=[k for k in re.split('[、.．，,]+',n) if k];isSingle=n in orig and not same
   unitType='village' if isSingle else 'combined' if len(members)>1 and all(v in orig for v in members) else 'unresolved'
   if not isSingle:held.append([t,n,same,unitType])
   uid='pt2004:'+b+':'+tc+':'+hashlib.sha256(n.encode()).hexdigest()[:12];tot=[sum(r['raw'][i] for r in rs) for i in range(16)]
   stats=[tot[15],tot[11],tot[9],tot[10]];assert sum(tot[:9])==stats[2] and stats[2]+stats[3]==stats[1] and stats[1]<=stats[0]
   rid=ref.get(orig[n]['id']) if isSingle else None
   if rid:maps[uid]=rid
   units.append({'id':uid,'town':town,'townOfficial':t,'townCode':tc,'nameOfficial':n,'name':norm(n),'unitType':unitType,'voteCells':tot[:9],'stats':stats,'sourceRows':[[r['station'],r['name'],r['page']] for r in rs],'referenceCode':rid,'regionalOriginalUnit':orig[n]['id'] if isSingle else None})
  # All statistics and votes remain closed per township, never reallocate.
  for i in range(9):assert sum(u['voteCells'][i] for u in units if u['town']==town)==d['townTotals'][t][i]
 out[b]={'units':units,'maps':maps,'heldUnits':held,'remainingTowns':[v['town'] for v in d['held']]}
 print(b,len(units),len(maps),C.Counter(u['unitType'] for u in units),'held',held[:12],'towns',len(d['good']))
Path('pingtung-aggregated.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
