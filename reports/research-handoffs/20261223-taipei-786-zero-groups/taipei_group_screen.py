import json,collections as C,glob
from osgeo import ogr
ogr.UseExceptions();d=ogr.Open('/tmp/review1930/nlsc/VILLAGE_NLSC_1151126.shp');l=d.GetLayer();idx=C.defaultdict(list)
for f in l:idx[(f['COUNTYCODE'],f['TOWNNAME'],f['VILLNAME'])].append(f['VILLCODE'])
out=[];zeros=json.load(open('786-eight-zero-proof.json'))
for b in ('plains','mountain'):
 s=json.load(open('63000-'+b+'.json'));formal={};claims=C.defaultdict(set);a={}
 for u in s['units']:
  names=tuple(sorted(u['nameOfficial'].split('、')));k=(u['contestId'],u['townOfficial'],names);formal[k]=u
  for n in names:claims[u['townOfficial'],n].add(u['id'])
 for p in glob.glob('2026-council-reporting-63000-'+b+'*.json'):
  for x in json.load(open(p))['units']:a[x['reportingKey']]=x
 for k,x in a.items():
  f=formal.get((x['contestId'],x['townOfficial'],tuple(sorted(x['originalMembers']))))
  if f and dict(f['votes'])==x['candidateVotesControlOnly'] and f['statistics']==x['statisticsAfter']:continue
  if x['statisticsAfter'].get('registered_voters',0)>0:
   for n in x['originalMembers']:claims[x['townOfficial'],n].add('reporting:'+k)
 for u in s['units']:
  if u['unitType']!='combined':continue
  names=u['nameOfficial'].split('、');codes=[idx['63000',u['townOfficial'],n]for n in names];overlap=[(n,sorted(claims[u['townOfficial'],n]-{u['id']}))for n in names if claims[u['townOfficial'],n]-{u['id']}]
  ok=all(len(x)==1 for x in codes)and not overlap and {x[0]for x in codes}==set(u['referenceMapIds'])
  out.append({'county':'63000','ballot':b,'id':u['id'],'town':u['townOfficial'],'members':names,'codes':codes,'scopeConflicts':overlap,'eligible':ok,'votes':u['votes'],'stats':u['statistics']})
 for z in [x for x in zeros if x['ballot']==b]:
  assert not claims[z['town'],z['name']]
  codes=idx['63000',z['town'],z['name']];assert codes==[z['refCode']]
print('Taipei groups safe',sum(x['eligible']for x in out),'of',len(out),'members',sum(len(x['members'])for x in out),'zero cases exact',len(zeros))
for x in out:
 if not x['eligible']:print('held',x)
json.dump(out,open('taipei-combined-screen.json','w'),ensure_ascii=False,indent=1)
