"""Build guarded historical reference candidates. No legal boundary claim."""
import sys,json,hashlib,collections
from pathlib import Path
base,p=map(Path,sys.argv[1:3])
read=lambda x: json.loads(x.read_bytes())
sha=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
roster=read(p/'proof.json'); registry=read(base/'assets/village-geography.json')
v=next(x for x in registry['versions'] if x['version']=='atlas-108-local-2020')
assert v['date']=='2019-11-21' and v['exactElectionDayBoundary'] is False
out={}
for key,q in roster.items():
 county='10'+key; f=p/f'shape{county}.json'; rf=base/v['countyFiles'][county]
 assert sha(f)==v['sourceHashes'][county] and sha(rf)==v['renderSHA256ByCounty'][county]
 rendered=read(rf); shape=read(f)['objects'][county]['geometries']
 vlookup={x['properties']['id']:x['properties'] for x in shape}
 assert len(vlookup)==len(shape)==len(rendered)==len({x['id'] for x in rendered})
 idx=collections.defaultdict(list)
 for x in rendered:
  if x.get('d') and x.get('nameOfficial'):idx[(x['townId'],x['nameOfficial'])].append(x['id'])
 good={}; held=[]
 for d,t,n,c,_,__ in q['strictRows']:
  k=f'{d}:{t}:{c}'; ids=idx[t,n]
  if c.startswith('A'):
   assert len(n.split('、'))>1 and not ids
   held.append([k,n,'combined_never_split']);continue
  assert len(ids)==1,(k,n,ids)
  g=ids[0]
  assert g==t+c[1:] and vlookup[g]['name']==n and vlookup[g]['town']==t,(k,n,g)
  if t in ('10014090','10014140'):
   held.append([k,n,'2020-March-FY109-official-town-rectification-hold']);continue
  if g in ('10014150003','10018010036'):
   held.append([k,n,'2019-11-21-topology-invalid-hold']);continue
  good[k]=g
 assert len(good)+len(held)==q['villageRows']
 out[county]=dict(version=v['version'],sourceDate=v['date'],exactElectionDayBoundary=False,geometrySHA256=sha(f),renderSHA256=sha(rf),scopedMatches=good,unreleasedMatches=len(good),holds=held)
print({k:(len(v['scopedMatches']),dict(collections.Counter(t[2] for t in v['holds']))) for k,v in out.items()})
(p/'map-proof.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
