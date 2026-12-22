# Reproject the fixed, independently corroborated 2018 Yilan TopoJSON only.
import hashlib,json,math,re,sys
from pathlib import Path
from osgeo import ogr
root,src,out=map(Path,sys.argv[1:4])
assert hashlib.sha256(src.read_bytes()).hexdigest()=='92d4b7adf16cde316c378d878a1baab42f2194adb6f4d38f981ecd8ed3e72b39'
load=lambda f:json.loads((root/f).read_text())
towns={r['id']:r for r in load('assets/map-base.json')['towns']}
formal=load('assets/village-elections/2018-mayor-regional/10002.json')
extent=(min(r['box'][0] for r in towns.values())-5,min(r['box'][1] for r in towns.values())-5,max(r['box'][2] for r in towns.values())+5,max(r['box'][3] for r in towns.values())+5)
offmap=[]
units={r['sourceCode'][:8]+r['sourceCode'][-3:]:r for r in formal['units']}
src_d=ogr.Open('TopoJSON:'+str(src));rows=[]
def project(lon,lat):
    lam,phi,dp=map(math.radians,(lon-120.97,lat,-23.60))
    x,y,z=math.cos(lam)*math.cos(phi),math.sin(lam)*math.cos(phi),math.sin(phi)
    return 275+10000*math.atan2(y,x*math.cos(dp)-z*math.sin(dp)),300-10000*math.atanh(z*math.cos(dp)+x*math.sin(dp))
def pt(x,y):return [round(x,2),round(y,2)]
for f in src_d.GetLayer():
    p={k:f.GetField(k) for k in ('id','name','town','county')}
    id=p['id']; u=units[id];t=towns[p['town']]
    assert p['county']=='10002' and re.fullmatch(r'10002[0-9]{6}',id)
    assert p['name']==u['nameOfficial'] and p['town']==u['townCode'] and u['unitType']=='village'
    g=f.GetGeometryRef();assert g.IsValid() and not g.IsEmpty()
    p0=ogr.Geometry(ogr.wkbMultiPolygon);paths=[]
    for poly in ([g] if g.GetGeometryName()=='POLYGON' else list(g)):
        xs,ys=zip(*(project(x,y) for x,y,*_ in poly.GetGeometryRef(0).GetPoints()))
        b0=(min(xs),min(ys),max(xs),max(ys))
        if b0[2]<extent[0] or b0[0]>extent[2] or b0[3]<extent[1] or b0[1]>extent[3]:
            assert id=='10002040003',(id,b0)
            offmap.append((id,b0));continue
        poly2=ogr.Geometry(ogr.wkbPolygon)
        for rr in poly:
            rr2=ogr.Geometry(ogr.wkbLinearRing)
            for lon,lat,*_ in rr.GetPoints():
                a,b=project(lon,lat)
                rr2.AddPoint_2D(a,b)
            assert rr2.GetPointCount()>3
            poly2.AddGeometry(rr2)
            pairs=[pt(x,y) for x,y,*_ in rr2.GetPoints()]
            pairs=[p for i,p in enumerate(pairs) if i==0 or p!=pairs[i-1]]
            assert len(set(map(tuple,pairs)))>=3
            paths.append('M'+'L'.join(','.join(map(str,p)) for p in pairs)+'Z')
        p0.AddGeometry(poly2)
    assert p0.IsValid() and paths,(id,p0.GetGeometryName())
    x0,x1,y0,y1=p0.GetEnvelope()
    cx,cy,_=p0.Centroid().GetPoint()
    px,py,_=p0.PointOnSurface().GetPoint()
    rows.append(dict(id=id,county=t['county'],name=u['name'],nameOfficial=p['name'],town=t['name'],townId=t['id'],scope=t['name']+u['name'],d=''.join(paths),box=pt(x0,y0)+pt(x1,y1),center=pt(cx,cy),labelAnchor=pt(px,py)))
assert set(r['id'] for r in rows)==set(units) and len(rows)==233
out.write_text(json.dumps(sorted(rows,key=lambda a:a['id']),ensure_ascii=False,separators=(',',':'))+'\n')
assert len(offmap)==6,len(offmap)
print(len(rows),hashlib.sha256(out.read_bytes()).hexdigest(),len(offmap))
