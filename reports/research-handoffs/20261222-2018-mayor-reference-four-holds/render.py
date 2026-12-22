"""Render reviewed 2018 mayor references only, from the fixed proof and source."""
import hashlib, json, math, sys
from pathlib import Path
from osgeo import ogr

root, atlas = map(Path, sys.argv[1:3])
proof = json.loads(Path(__file__).with_name('map18-proof.json').read_text())
read = lambda f: json.loads(f.read_text())
write = lambda f, obj: f.write_text(json.dumps(obj, ensure_ascii=False, separators=(',', ':'))+'\n')
digest = lambda f: hashlib.sha256(f.read_bytes()).hexdigest()
extent_towns = read(root/'assets/map-base.json')['towns']
extent = [min(t['box'][0] for t in extent_towns)-5,min(t['box'][1] for t in extent_towns)-5,max(t['box'][2] for t in extent_towns)+5,max(t['box'][3] for t in extent_towns)+5]

def project(lon, lat, county, town):
    l0,p0,x,y={'09007':(120.22,26.16,80,80),'09020':(118.38,24.44,80,190)}.get(county,(120.97,23.60,275,300))
    if town=='09020060': l0,p0,x,y=(119.45,24.98,125,175)
    l,p,q=map(math.radians,(lon-l0,lat,-p0))
    a,b,c=math.cos(l)*math.cos(p),math.sin(l)*math.cos(p),math.sin(p)
    return round(x+10000*math.atan2(b,a*math.cos(q)-c*math.sin(q)),2),round(y-10000*math.atanh(c*math.cos(q)+a*math.sin(q)),2)

date,version='2018-11-30','atlas-10711-four-held-corroborated'
registry_file=root/'assets/village-geography.json'
registry=read(registry_file)
r0=next(v for v in registry['versions'] if v['version']=='atlas-10711-yilan-corroborated')
reg={**r0,'version':version,'displayDate':'2018-11-30（历史参考；当期异动涉及地区已隔离，并非当届法定界）','electionScope':{'2018-11-24':{'mayor':['regional']}},'countyFiles':{},'renderSHA256ByCounty':{},'corroboration':str(Path(__file__).resolve().relative_to(root.resolve()).with_name('map18-proof.json'))}
for county, scope in proof['counties'].items():
    source=atlas/(county+'.json')
    assert digest(source)==scope['sourceSHA256'], county
    path=root/f'assets/village-elections/2018-mayor-regional/{county}.json'
    s=read(path)
    assert (s['electionDate'],s['office'],s['ballot'],s['mapRenderable'])==('2018-11-24','mayor','regional',False)
    units={u['id']:u for u in s['units']}; by_code={v:units[k] for k,v in scope['matches'].items()}
    rows=[]
    ds=ogr.Open('TopoJSON:'+str(source))
    for f in ds.GetLayer():
        code,town,name=f.GetField('id'),f.GetField('town'),f.GetField('name')
        u=by_code.get(code)
        if u is None: continue
        assert (town,name,u['unitType'])==(u['townCode'],u['nameOfficial'],'village') and code.startswith(town)
        g=f.GetGeometryRef()
        assert g.IsValid() and not g.IsEmpty()
        out=ogr.Geometry(ogr.wkbMultiPolygon);paths=[]
        for poly in ([g] if g.GetGeometryName()=='POLYGON' else list(g)):
            xs,ys=zip(*(project(x,y,county,town) for x,y,*_ in poly.GetGeometryRef(0).GetPoints()))
            if max(xs)<extent[0] or min(xs)>extent[2] or max(ys)<extent[1] or min(ys)>extent[3]:continue
            shape=ogr.Geometry(ogr.wkbPolygon); ps=[]
            for rr in poly:
                pts=[project(x,y,county,town) for x,y,*_ in rr.GetPoints()]
                if len(set(pts))<3:
                    if not ps:break
                    continue
                ring=ogr.Geometry(ogr.wkbLinearRing)
                for x,y in pts:ring.AddPoint_2D(x,y)
                shape.AddGeometry(ring)
                pairs=[p for i,p in enumerate(pts) if not i or p!=pts[i-1]]
                ps.append('M'+'L'.join(f'{x},{y}' for x,y in pairs)+'Z')
            if ps:out.AddGeometry(shape); paths.extend(ps)
        assert paths and out.IsValid(), (county,code)
        x0,x1,y0,y1=out.GetEnvelope()
        point=lambda h: [round(v,2) for v in h.GetPoint()[:2]]
        rows.append(dict(id=code,county=u['county'],name=u['name'],nameOfficial=name,town=u['town'],townId=town,scope=u['town']+u['name'],d=''.join(paths),box=[x0,y0,x1,y1],center=point(out.Centroid()),labelAnchor=point(out.PointOnSurface())))
    assert len(rows)==len(by_code) and {r['id'] for r in rows}==set(by_code)
    rel=f'assets/village-history/{date}/{county}.json'
    write(root/rel,sorted(rows,key=lambda v:v['id']))
    reg['countyFiles'][county]=rel
    reg['renderSHA256ByCounty'][county]=digest(root/rel)
    s['historicalReferenceScope']={'version':version,'date':date,'unitCodes':scope['matches']}
    write(path,s)
reg['sha256']=hashlib.sha256(''.join(reg['renderSHA256ByCounty'][c] for c in sorted(reg['countyFiles'])).encode()).hexdigest()
registry['versions']=[v for v in registry['versions'] if v['version']!=version]+[reg]
registry_file.write_text(json.dumps(registry,ensure_ascii=False,indent=2)+'\n')
print(reg['sha256'],sum(len(v['matches']) for v in proof['counties'].values()))
