import re,json,os
from osgeo import ogr
ogr.UseExceptions()
def shape(d):
    out=[]
    for raw in d.split('M')[1:]:
        coords=[tuple(map(float,z.split(','))) for z in raw.rstrip('Z').split('L')]
        ring=ogr.Geometry(ogr.wkbLinearRing)
        for x,y in coords:ring.AddPoint_2D(x,y)
        ring.CloseRings()
        p=ogr.Geometry(ogr.wkbPolygon)
        p.AddGeometry(ring)
        out.append(p)
    if len(out)==1:return out[0]
    m=ogr.Geometry(ogr.wkbMultiPolygon)
    for x in out:m.AddGeometry(x)
    return m
proof=json.load(open('reconcile-result.json'))
need={r['refCode'] for r in proof['matched'] if r['refCode']}
raw=[r for r in json.load(open('geometry.json'))]
if os.path.isfile('neighbors.json'):
    raw+=json.load(open('neighbors.json'))
values={r['id']:(r['box'],r['d']) for r in raw}
new={k:shape(d) for k,(_,d) in values.items() if k in need}
bad={k for k,g in new.items() if not g.IsValid() or g.IsEmpty() or g.GetArea()<=0}
pairs=set(); untested=set(); loaded={}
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
safe=sorted(need-held)
result={'registeredMatches':len(need),'allShapesCheckedAgainst':len(values),'invalid':sorted(bad),'overlapPairs':sorted(pairs),'untestedAgainstInvalidNeighbor':sorted(untested),'safeMapIds':safe,'safeMapCount':len(safe)}
print({k:v if k!='safeMapIds' else '…' for k,v in result.items()})
open('geometry-result.json','w').write(json.dumps(result,separators=(',',':'))+'\n')
