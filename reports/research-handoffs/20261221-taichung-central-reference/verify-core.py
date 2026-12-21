import hashlib,json,pathlib,re,sys,itertools
from osgeo import ogr
ogr.UseExceptions()
P=pathlib.Path
repo,work=map(P,sys.argv[1:3])
load=lambda p:json.loads(p.read_text())
reg=repo/'assets/village-history/2019-11-21'
national=load(work/'national-proof.json')
old=load(work/'eight-seats.json')
paths={c['code']:c for c in national['counties']}
neighbors=['10005','10008','10007','10002','10015']
county='66000'
selection={'66000-04':['66000060','66000070'],'66000-05':['66000050','66000080'],'66000-06':['66000010','66000020','66000030','66000040']}
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def loadcounty(k):
    p=reg/(k+'.json')
    assert sha(p)==paths[k]['inputSha256']
    rows=load(p)
    assert len(rows)==paths[k]['matchedUnique']==len({r['id'] for r in rows})
    return rows
own={r['id']:r for r in loadcounty(county)}
def shape(d):
    rings=[]
    assert re.fullmatch(r'[MLZ0-9.,-]+',d)
    for raw in d.split('M')[1:]:
        assert raw[-1]=='Z'
        points=[tuple(map(float,p.split(','))) for p in raw[:-1].split('L')]
        assert points[0]==points[-1]
        r=ogr.Geometry(ogr.wkbLinearRing)
        for x,y in points:r.AddPoint_2D(x,y)
        p=ogr.Geometry(ogr.wkbPolygon);p.AddGeometry(r)
        assert p.IsValid() and p.GetArea()>0
        rings.append(p)
    p=rings[0]
    for q in rings[1:]:p=p.SymmetricDifference(q)
    assert p.IsValid() and p.GetArea()>0
    return p
def nearby(a,b):return not (a[1]>b[0] or b[1]>a[0] or a[3]>b[2] or b[3]>a[2])
# Envelope order from OGR: minX,maxX,minY,maxY.
def surf(g):
    n=g.GetGeometryName()
    if n in ('POLYGON','MULTIPOLYGON'):return g.GetArea()
    if n=='GEOMETRYCOLLECTION':return sum(surf(g.GetGeometryRef(i)) for i in range(g.GetGeometryCount()))
    return 0
m={}
for x in [x for x in national['details'] if x['districtId'] in selection]:
    k=x['districtId']; keys=set(x['ids']); towns=set(selection[k])
    assert {r['id'] for r in own.values() if r['townId'] in towns}==keys and len(keys)==x['count']
    w=ogr.Geometry(ogr.wkbMultiPolygon)
    for i in sorted(keys):
        p=shape(own[i]['d'])
        for a in [p] if p.GetGeometryName()=='POLYGON' else (p.GetGeometryRef(i) for i in range(p.GetGeometryCount())):w.AddGeometry(a)
    u=w.UnionCascaded()
    assert u.IsValid() and u.GetGeometryName()=='POLYGON'
    prior=next(r for r in old['districts'] if r['id']==k)
    assert len(keys)==prior['sourceCount'] and len(towns)==prior['townCount']
    d=shape(prior['d']); assert surf(u.SymmetricDifference(d))<1e-8
    m[k]=u
assert set(selection)==set(m)
for k,u in m.items():
    for j,v in m.items():
        if k<j:assert surf(u.Intersection(v))<1e-8
    for d in old['districts']:
        if d['id'] in selection:continue
        assert surf(u.Intersection(shape(d['d'])))<1e-8
check={};districts=[]
for k in neighbors:
    seen=0
    for v in loadcounty(k):
        box=v['box']; b=(box[0],box[2],box[1],box[3])
        for dk,x in m.items():
            if not nearby(x.GetEnvelope(),b):continue
            seen+=1
            g=shape(v['d']);assert surf(x.Intersection(g))<1e-8,(dk,k,v['id'])
    check[k]=seen
for d in old['districts']:
    k=d['id']
    if k not in selection:continue
    b=d['box'];districts.append({**d,'county':'台中市','number':int(k[-2:]),'center':[(b[0]+b[2])/2,(b[1]+b[3])/2]})
result={'schemaVersion':1,'kind':'historical-reference-partial','electionDate':'2020-01-11','referenceDate':'2019-11-21','scopeEvidence':'CEC 1083150480','verifiedElectionDayLegalGeometry':False,'excludedDistrictNumbers':[1,2,3,7,8],'sourceVillageFileSha256':paths[county]['inputSha256'],'districts':districts}
(work/'safe-central.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
print(json.dumps({'districts':[(d['id'],d['sourceCount']) for d in districts],'countyAdjacentBboxPairs':check,'exactBoundary':False},ensure_ascii=False))
