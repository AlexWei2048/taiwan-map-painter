import json,csv,gzip,re,collections,hashlib
from pathlib import Path
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
sources=json.load(open('sources.json'))
for k in ('scope02.json','722-station-voting-statistics.csv.gz','727-station-candidate-votes.csv.gz','山地.csv','deptLi.json'):assert sha(k)==sources[k]['sha256'],k
by=collections.defaultdict(set);detail=collections.defaultdict(list)
for d in json.load(open('scope02.json'))['depts']:
 for li in d['lis']:
  for t in li['tboxs']:
   if '不含' in re.sub('<[^>]*>','',t['ScopeLiName']) and '原住民議員' in t['ScopeLiName']:continue
   by[t['tboxNo']].add((d['deptCode'],li['liName']));detail[t['tboxNo']].append([d['deptCode'],li['liCode'],li['liName'],t['ScopeLiName'],t['neighbor']])
ar={x['station']:x for x in csv.DictReader(gzip.open('722-station-voting-statistics.csv.gz','rt')) if x['office']=='council' and x['ballot']=='mountain'};assert len(ar)==344
vr=collections.defaultdict(list)
for r in csv.DictReader(gzip.open('727-station-candidate-votes.csv.gz','rt')):
 if r['office']=='council' and r['ballot']=='mountain':vr[r['station']].append(r)
assert len(vr)==344 and sum(len(x) for x in vr.values())==921
s=json.load(open('hualien-mountain.json'));tv=list(csv.DictReader(open('山地.csv',encoding='utf-8-sig')));accepted=[]
for u in s['units']:
 if u['unitType']!='combined':continue
 mem=set(u['printedVillageLabels']);town=u['townOfficial'];code=u['townCode'][-3:];stations=set(u['stationIds']);target={(code,x) for x in mem}
 observed=set().union(*(by[k] for k in stations));assert observed==target,(u['id'],observed,target)
 assert len(stations)==1
 k=next(iter(stations));z=ar[k];assert z['town_name']==town and z['district_id']==u['contestId'] and {x:int(z[x]) for x in u['statistics']}==u['statistics']
 assert {r['candidate_id']:int(r['votes']) for r in vr[k]}==dict(u['votes'])
 rows=[r for r in tv if r['鄉鎮市區']==town and r['村里']==u['nameOfficial']];assert {r['號次']:int(r['得票數']) for r in rows}=={r['candidate_number']:int(r['votes']) for r in vr[k]}
 assert not [a for a,r in ar.items() if a not in stations and int(r['registered_voters'])>0 and by[a]&target]
 assert not [r['id'] for r in s['units'] if r['id']!=u['id'] and r['townOfficial']==town and mem&set(r.get('printedVillageLabels') or [r['nameOfficial']])]
 accepted.append({'id':u['id'],'town':town,'townCode':code,'members':u['printedVillageLabels'],'stations':u['stationIds'],'statistics':u['statistics'],'votes':u['votes'],'officialScope':{k:detail[k]},'referenceMemberMapIds':u['referenceMemberMapIds']})
assert len(accepted)==2
Path('hualien-scope-proof.json').write_text(json.dumps({'sourceSHA256':{k:sha(k) for k in ('scope02.json','722-station-voting-statistics.csv.gz','727-station-candidate-votes.csv.gz','山地.csv','deptLi.json')},'accepted':{'mountain':accepted},'held':{'mountain':[]}},ensure_ascii=False,separators=(',',':'))+'\n')
print(accepted)
