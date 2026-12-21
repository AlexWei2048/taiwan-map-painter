from check import sh, bbox, out, D
from osgeo import ogr
import json,math,pathlib,collections,hashlib,os
ROOT=pathlib.Path(__file__).resolve().parents[3]
towns={t['id']:t for t in json.loads((ROOT/'assets/map-base.json').read_bytes())['towns']}
old={f['id']:f for part in range(1,6) for f in json.loads((ROOT/f'assets/map-villages-current-{part}.json').read_bytes())}
def project(x,y):
    lam,phi,dp=map(math.radians,(x-120.97,y,-23.60))
    a,b,c=math.cos(lam)*math.cos(phi),math.sin(lam)*math.cos(phi),math.sin(phi)
    k=c*math.cos(dp)+a*math.sin(dp)
    return round(275+10000*math.atan2(b,a*math.cos(dp)-c*math.sin(dp)),6),round(300-10000*math.atanh(k),6)
extent=(min(t['box'][0] for t in towns.values())-5,max(t['box'][2] for t in towns.values())+5, min(t['box'][1] for t in towns.values())-5,max(t['box'][3] for t in towns.values())+5)

def render(g):
    if g.GetGeometryName()=='POLYGON':
        p=ogr.Geometry(ogr.wkbPolygon)
        paths=[]
        for i in range(g.GetGeometryCount()):
            ring=g.GetGeometryRef(i)
            rr=ogr.Geometry(ogr.wkbLinearRing)
            pts=[project(*xy[:2]) for xy in ring.GetPoints()]
            pts=[p for j,p in enumerate(pts) if j==0 or pts[j-1]!=p]
            if len(set(pts))<3: raise ValueError('degenerate rounded ring')
            for xy in pts:rr.AddPoint_2D(*xy)
            rr.CloseRings()
            p.AddGeometry(rr)
            paths.append('M'+'L'.join(f'{x:.6f},{y:.6f}' for x,y in pts)+'Z')
        return p,''.join(paths)
    if g.GetGeometryName()=='MULTIPOLYGON':
        polys=[render(g.GetGeometryRef(j)) for j in range(g.GetGeometryCount())]
        polys=[(p,d) for p,d in polys if bbox(extent,p.GetEnvelope())]
        if not polys: raise ValueError('no in-map component')
        m=ogr.Geometry(ogr.wkbMultiPolygon)
        for p,_ in polys:m.AddGeometry(p)
        return m,''.join(d for _,d in polys)
    raise ValueError(g.GetGeometryName())
sel=[x for x in out if x['name'] not in ['美農村','北源村']]
allids={c for c in old if c.startswith(('10002','10014'))}
assert len(allids)==sum(k.startswith(('10002','10014')) and len(k)==11 for k in sh)
memo={}
def path(c):
    if c not in memo:memo[c]=render(sh[c][1])
    return memo[c]
outputs=collections.defaultdict(list)
valid={}; counts=collections.Counter(); bad=[]; discrepancy=[]
for c in sorted(allids):
    g,d=path(c)
    if not g.IsValid() or g.IsEmpty():bad.append(c)
    t=old[c].copy(); oldEnv=t['box']; env=g.GetEnvelope(); ctd=g.Centroid().GetPoint_2D()
    box=[env[0],env[2],env[1],env[3]]
    t.update(d=d,box=box,center=list(ctd),canonicalSource='nlsc-2026-11-26-unsimplified')
    if max(abs(i-j) for i,j in zip(oldEnv,box))>.25:discrepancy.append([c,max(abs(i-j) for i,j in zip(oldEnv,box))])
    # Preserve existing safe in-polygon label anchors; otherwise use the full largest polygon's surface point.
    anchor=ogr.Geometry(ogr.wkbPoint)
    anchor.AddPoint_2D(*t['labelAnchor'])
    if not g.Contains(anchor):
        p=g
        if g.GetGeometryName()=='MULTIPOLYGON':p=max((g.GetGeometryRef(i) for i in range(g.GetGeometryCount())),key=lambda q:q.GetArea())
        t['labelAnchor']=list(p.PointOnSurface().GetPoint_2D())
    outputs[c[:5]].append(t)
    counts[c[:5]]+=len(d)
for t in sel:
    c=t['matched'][0]; g,_=path(c)
    assert c in allids
    collisions=[]
    for other,(en,_,nm) in sh.items():
        if other==c or not bbox(sh[c][0],en):continue
        try:q,_=path(other)
        except ValueError as e:
            if str(e)=='no in-map component': continue
            raise
        i=g.Intersection(q)
        area=i.GetArea() if i.GetDimension()==2 else 0
        if area>1e-9:collisions.append([other,area])
    if collisions:valid[c]=collisions
print('all',len(allids),'invalid',bad,'collisions',valid,'size',counts,'bounds changed >.25',discrepancy[:30],len(discrepancy))
for key,value in outputs.items():
    (D/f'proposed-{key}.json').write_text(json.dumps(value,ensure_ascii=False,separators=(',',':'))+'\n')
(D/'render-path-screen.json').write_text(json.dumps({'invalid':bad,'collisions':valid,'boundsMoved':discrepancy,'rawResultsSupported':sum(len(x['ballots']) for x in sel),'counties':{c:{'features':len(outputs[c]),'bytes':(D/f'proposed-{c}.json').stat().st_size} for c in outputs}},ensure_ascii=False,indent=2)+'\n')
