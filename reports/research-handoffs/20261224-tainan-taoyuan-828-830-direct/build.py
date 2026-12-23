import json,re,sys,hashlib,gzip
from pathlib import Path
c=sys.argv[1];b=sys.argv[2];q=json.load(open(c+'-proof-'+b+'.json'));s=json.load(open(c+'-formal-'+b+'.json'));orig=s['units'][:];raw={(x['contestId'],x['station']):x for x in json.load(open('precinct-'+b+'.json'))['stations'] if x['countyCode']==c};mayor=json.load(open(c+'-mayor.json'))['units'];archive=[x for x in json.load(gzip.open(c+'-archive.json.gz')) if x['ballot']==b]
seen={u['id'] for u in orig};used={(u['contestId'],i) for u in orig for i in u.get('stationIds',[])}
names={(u['contestId'],u['townOfficial'],n) for u in orig for n in u.get('printedVillageLabels',[u['nameOfficial']])}
maps={v[0] for v in s['scopedReference']['unitCodes'].values()}|{v[0] for vs in s.get('wholeGroupReference2026',{}).get('unitCodes',{}).values() for v in vs}
def valid_ring(a):
 if len(a)<4:return False
 if a[0]!=a[-1]:a=a+[a[0]]
 if len(set(a[:-1]))!=len(a)-1:return False
 def orient(p,q,r):return (q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
 def on(p,q,r):return min(p[0],q[0])-1e-9<=r[0]<=max(p[0],q[0])+1e-9 and min(p[1],q[1])-1e-9<=r[1]<=max(p[1],q[1])+1e-9
 def cross(a,b,c,d):
  x,y,z,w=orient(a,b,c),orient(a,b,d),orient(c,d,a),orient(c,d,b)
  return x*y<0 and z*w<0 or abs(x)<1e-9 and on(a,b,c) or abs(y)<1e-9 and on(a,b,d) or abs(z)<1e-9 and on(c,d,a) or abs(w)<1e-9 and on(c,d,b)
 e=list(zip(a,a[1:]));area=abs(sum(p[0]*q[1]-q[0]*p[1] for p,q in e))/2
 return area>1e-8 and not any(cross(p,q,r,s) for i,(p,q) in enumerate(e) for j,(r,s) in enumerate(e) if j>i+1 and not(i==0 and j==len(e)-1))

add=[];proof=[];blocked=[]
for x in q:
 path=x.pop('mapPath')
 rings=[valid_ring([tuple(map(float,p.split(','))) for p in ring.split('L') if p]) for ring in re.findall(r'M([^M]+)Z',path)]
 x['geometryValid']=bool(rings and all(rings));x['mapPathSha256']=hashlib.sha256(path.encode()).hexdigest()
 if not x['geometryValid']:blocked.append(x);continue
 m=next(z for z in mayor if z['townOfficial']==x['town'] and z['nameOfficial']==x['name'])
 cid=x['contestId'];uid='2026-11-28:'+cid+':'+x['town']+':'+x['name'];assert uid not in seen and (cid,x['town'],x['name']) not in names and x['mapId'] not in maps
 ss=[raw[cid,i] for i in x['stationIds']];assert all((cid,z['station']) not in used and z['unitId'] is None for z in ss)
 old=[a for a in archive if a['contestId']==cid and a['townOfficial']==x['town'] and a['originalMembers']==[x['name']] and sorted(z['station'] for z in a['stationEvidence'])==x['stationIds']]
 assert len(old)==1;old=old[0]
 for r,e in zip(ss,sorted(old['stationEvidence'],key=lambda e:e['station'])):
  assert r['station']==e['station'] and r['sourceSheet']==e['sheet'] and [r['sourceRow'],*r['continuationRows']]==e['rows'] and e['originalLabelLines']==[x['name']]
 assert x['stats']==old['statisticsAfter'] and x['votes']==old['candidateVotesControlOnly']
 u={k:m[k] for k in ['county','countyOfficial','countyCode','town','townOfficial','townCode','townCodeStatus','name','nameOfficial','sourceCode','sourceCodeStatus','cecTownId','cecVillageId','referenceMapId','unitType','boundaryStatus','comparability']}
 u.update(id=uid,contestId=cid,districtCode=cid.rsplit(':',1)[-1],statistics=x['stats'],votes=[[k,v] for k,v in x['votes'].items()],stationIds=x['stationIds'],sourceRows=[r['sourceRow'] for r in ss],sourceId='828-830-direct-20261224',sourceGrain='explicit_station_village_mapping',verification='source_and_parent_reconciled',printedVillageLabels=[x['name']],stationEvidence=[{'id':r['station'],'sourcePR':828 if c=='67000' else 830,'originalWorkbookSha256':{'67000':'e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047','68000':'953d8d9d2ea1746d47caccff0176093d87a5f7fd26b8231a564dd35d3cc98e54'}[c],'worksheet':r['sourceSheet'],'workbookRows':[r['sourceRow'],*r['continuationRows']],'scopeFile':'reports/research-handoffs/20261224-tainan-taoyuan-828-830-direct/'+c+'-scope-'+b+'.json'} for r in ss])
 assert u['sourceCode'] is None and u['referenceMapId']==x['mapId'];add.append(u);proof.append(x);seen.add(uid);names.add((cid,x['town'],x['name']));maps.add(x['mapId']);used.update((cid,z['station']) for z in ss);s['scopedReference']['unitCodes'][uid]=[x['mapId'],x['displayName']]
s['units']+=add;s['acceptance']['directExtensionUnits']=len(add);s['acceptance']['directExtensionEvidence']='reports/research-handoffs/20261224-tainan-taoyuan-828-830-direct/'+c+'-proof-'+b+'.json';s['verification']['decision']+=' 新增当届独立票种辖里原件与原印完整所号严格闭合的单村，旧合报整组保留，不声称当届准确边界。'
assert s['units'][:len(orig)]==orig
Path(c+'-candidate-'+b+'.json').write_text(json.dumps(s,ensure_ascii=False,separators=(',',':'))+'\n')
Path(c+'-proof-'+b+'-accepted.json').write_text(json.dumps({'ballot':b,'groups':proof,'geometryHeld':blocked},ensure_ascii=False,separators=(',',':'))+'\n')
print(b,len(orig),len(add),len(s['units']),len(s['scopedReference']['unitCodes']),len(blocked),'votes',sum(len(x['votes']) for x in proof),'stats',4*len(proof),'zero',sum(x['zero'] for x in proof))

