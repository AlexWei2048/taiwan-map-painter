import json,glob,collections as C
from osgeo import ogr
ogr.UseExceptions()
D=ogr.Open('nlsc/VILLAGE_NLSC_1151126.shp'); L=D.GetLayer(); index=C.defaultdict(list)
for f in L:index[(f['COUNTYCODE'],f['TOWNNAME'],f['VILLNAME'])].append(f['VILLCODE'])
out=[]
for county,ballot in [('64000','plains'),('64000','mountain'),('67000','plains'),('67000','mountain'),('68000','mountain')]:
 d=json.load(open(county+'-'+ballot+'.json')); r={}
 for path in glob.glob('2026-council-reporting-'+county+'-'+ballot+'*.json'):
  for x in json.load(open(path))['units']:
   r[x.get('reportingKey') or (x['contestId'],x['townOfficial'],tuple(x['originalMembers']))]=x
 claims=C.defaultdict(set)
 for u in d['units']:
  for n in u.get('printedVillageLabels',[u['nameOfficial']]):claims[(u['townOfficial'],n)].add(u['id'])
 for k,x in r.items():
  # zero explicit records do not add votes; still guard positively registered groups to avoid incomplete geography.
  if (x.get('statisticsAfter') or {}).get('registered_voters',0)>0:
   for n in x['originalMembers']:claims[(x['townOfficial'],n)].add('reporting:'+str(k))
 for u in d['units']:
  if u['unitType']!='combined':continue
  names=u['printedVillageLabels']; ids=[index[(county,u['townOfficial'],n)] for n in names]
  overlap=[(n,sorted(claims[(u['townOfficial'],n)]-{u['id']}))for n in names if claims[(u['townOfficial'],n)]-{u['id']}]
  eligible=all(len(z)==1 for z in ids) and not overlap
  out.append({'county':county,'ballot':ballot,'id':u['id'],'town':u['townOfficial'],'members':names,'codes':ids,'scopeConflicts':overlap,'eligible':eligible,'votes':u['votes'],'stats':u['statistics']})
 print(county,ballot,'groups',sum(x['county']==county and x['ballot']==ballot for x in out),'safe disjoint',sum(x['county']==county and x['ballot']==ballot and x['eligible'] for x in out))
json.dump(out,open('2026-combined-screen.json','w'),ensure_ascii=False,indent=1)
