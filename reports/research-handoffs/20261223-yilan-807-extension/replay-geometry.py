import re,json,os,glob,collections as C
from osgeo import ogr
ogr.UseExceptions()
def shape(d):
 out=[]
 for raw in d.split('M')[1:]:
  coords=[tuple(map(float,z.split(','))) for z in raw.rstrip('Z').split('L')]
  ring=ogr.Geometry(ogr.wkbLinearRing)
  for x,y in coords:ring.AddPoint_2D(x,y)
  ring.CloseRings();p=ogr.Geometry(ogr.wkbPolygon);p.AddGeometry(ring);out.append(p)
 if len(out)==1:return out[0]
 m=ogr.Geometry(ogr.wkbMultiPolygon)
 for x in out:m.AddGeometry(x)
 return m
a=json.load(open('807-remaining-proof.json'));c=[x for x in a['candidate']if not x['reportingOverlaps']]
r=json.load(open('candidate-input/regional.json'))['units'];by={(x['townOfficial'],x['nameOfficial']):x for x in r}
raw=json.load(open('candidate-input/geometry.json'));o={v['id']:v for v in raw};need={}
for x in c:
 t=by.get((x['town'],x['name']));assert t,(x['town'],x['name'])
 codes=set('10002'+z['dept']+z['code'] for v in x['scopeEvidence'].values()for z in v if z['name']==x['name']);assert len(codes)==1,(x,codes)
 code=next(iter(codes));v=o.get(code);assert v and t['townCode']==v['townId'] and t['name']==v['name'] and t['town']==v['town'],(x['name'],code)
 x['refCode']=code;x['formalTownCode']=t['townCode'];x['displayName']=t['name'];x['displayTown']=t['town'];need[code]=v
neighbors=[x for p in glob.glob('candidate-input/map-villages-current-*.json')for x in json.load(open(p)) if x['county']!='宜兰县' and x['county'] in ('新北市','桃园市','新竹县','台中市','花莲县')]
values={v['id']:(v['box'],v['d'])for v in raw+neighbors}
new={k:shape(v['d'])for k,v in need.items()};bad={k for k,g in new.items() if not g.IsValid() or g.IsEmpty() or g.GetArea()<=0}
pairs=set();untested=set();loaded={}
for k,p in new.items():
 if k in bad:continue
 a=values[k][0]
 for z,(b,d) in values.items():
  if z==k or b[2]<=a[0] or b[0]>=a[2] or b[3]<=a[1] or b[1]>=a[3]:continue
  if z not in loaded:
   q=shape(d);loaded[z]=q if q.IsValid() else None
  q=loaded[z]
  if q is None:untested.add((k,z));continue
  overlap=p.Intersection(q)
  if overlap and overlap.GetArea()>1e-7:pairs.add(tuple(sorted((k,z))))
held=bad|{x for t in pairs for x in t if x in need}|{k for k,z in untested}
for x in c:x['mapSafe']=x['refCode'] not in held
res={'candidate':c,'uniqueMapIds':len(need),'allShapesCheckedAgainst':len(values),'invalid':sorted(bad),'overlapPairs':sorted(pairs),'untestedAgainstInvalidNeighbor':sorted(untested),'safeMapIds':sorted(set(need)-held)}
json.dump(res,open('807-candidate-geometry-proof.json','w'),ensure_ascii=False,indent=1)
print({k:v if k not in ('candidate','safeMapIds')else len(v)for k,v in res.items()});print('references',sum(x['mapSafe']for x in c))
