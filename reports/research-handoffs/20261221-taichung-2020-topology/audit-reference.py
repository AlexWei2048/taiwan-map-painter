import hashlib,itertools,json,pathlib,re,sys
from shapely import unary_union
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient

def parse_svg(d):
    rs = re.findall(r'M([^MZ]+)Z',d)
    assert rs and len(rs)==d.count('M')==d.count('Z') and re.fullmatch(r'[MLZ0-9.,-]+',d)
    g=None
    for ring in rs:
        p=Polygon([tuple(map(float,point.split(','))) for point in ring.split('L')])
        assert p.is_valid and p.area>0, 'invalid input ring'
        g=p if g is None else g.symmetric_difference(p)
    assert g.is_valid and g.area>0
    return g

def encode(g):
    def coord(p):
        return ','.join(format(x,'.15g') for x in p)
    return ''.join('M'+'L'.join(map(coord,ring.coords))+'Z' for p in (g.geoms if g.geom_type=='MultiPolygon' else [g]) for a in [orient(p,1.0)] for ring in [a.exterior,*a.interiors])

src,screen,county,dest=sys.argv[1:]
v=pathlib.Path(src).read_bytes()
s=json.load(open(screen)); meta=next(c for c in s['counties'] if c['code']==county)
assert hashlib.sha256(v).hexdigest()==meta['inputSha256']
records=json.loads(v); byid={r['id']:r for r in records}
assert len(records)==len(byid)==meta['shapes']==meta['matchedUnique']
groups={d['districtId']:d['ids'] for d in s['details'] if d['districtId'].startswith(county+'-')}
ids=list(itertools.chain.from_iterable(groups.values()))
assert len(ids)==len(set(ids))==len(byid) and set(ids)==set(byid)
bad=[]; geoms={}
for k,r in byid.items():
    try: geoms[k]=parse_svg(r['d'])
    except AssertionError as e:
        if k!='66000230013':bad.append([k,r['nameOfficial'],str(e)]);continue
        from shapely import make_valid
        from shapely.geometry import LineString
        d=r['d']; noise='218.04,212.8L218.04,212.23L218.04,212.24'
        assert d.count(noise)==1 and d.count('M')==d.count('Z')==1
        old=Polygon([tuple(map(float,p.split(','))) for p in d[1:-1].split('L')])
        q=make_valid(old); newd=d.replace(noise,'218.04,212.8L218.04,212.24')
        clean=parse_svg(newd)
        assert q.geom_type=='GeometryCollection'
        areas=[p for p in q.geoms if p.geom_type=='Polygon']
        lines=[p for p in q.geoms if p.geom_type=='LineString']
        assert len(q.geoms)==2 and len(areas)==len(lines)==1
        assert lines[0].equals(LineString([(218.04,212.24),(218.04,212.23)]))
        assert areas[0].equals(clean) and abs(old.area-clean.area)<1e-10
        geoms[k]=clean
assert not bad, bad
town_groups={}
for k,rows in groups.items():
    for v in rows: town_groups.setdefault(byid[v]['townId'],set()).add(k)
geo={k:unary_union([geoms[v] for v in vs]) for k,vs in groups.items()}
for k,g in geo.items():
    assert g.geom_type in ('Polygon','MultiPolygon') and g.is_valid and g.area>0,k
overlaps=[[a,b,geo[a].intersection(geo[b]).area] for a,b in itertools.combinations(geo,2)]
assert all(x[2]<1e-8 for x in overlaps), overlaps
districts=[]
for k,g in sorted(geo.items()):
    d=encode(g); got=parse_svg(d); delta=g.symmetric_difference(got).area
    assert delta<1e-8 and got.is_valid
    rep=got.representative_point()
    districts.append(dict(id=k,sourceCount=len(groups[k]),townCount=sum(v=={k} for v in town_groups.values()),partCount=len(g.geoms) if g.geom_type=='MultiPolygon' else 1,areaDelta=delta,d=d,box=list(got.bounds),labelAnchor=[rep.x,rep.y]))
out=dict(inputRepair={'key':'66000230013','operation':'remove precisely one 0.01 SVG-unit retraced line from a dated reference, no polygon area added or removed','sourcePreserved':True} if county=='66000' else None,electionDate=s['electionDate'],referenceDate=s['referenceDate'],verifiedElectionDayLegalGeometry=False,sourceSha256=meta['inputSha256'],sourceVillages=len(ids),multiDistrictTowns=sorted(k for k,v in town_groups.items() if len(v)>1),districts=districts,maxPairOverlap=max((a[2] for a in overlaps),default=0))
pathlib.Path(dest).write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
print(county,len(ids),[(d['id'],d['sourceCount'],d['townCount'],d['partCount']) for d in districts],out['maxPairOverlap'],out['multiDistrictTowns'])
