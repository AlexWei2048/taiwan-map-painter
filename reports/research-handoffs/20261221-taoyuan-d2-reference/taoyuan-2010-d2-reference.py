import math,re,json
from hashlib import sha256
from pathlib import Path
from collections import Counter
from osgeo import ogr
ogr.UseExceptions()
J=lambda p:json.loads(Path(p).read_bytes())
H=lambda p:sha256(Path(p).read_bytes()).hexdigest()
expected={'atlas.json':'c652a60688c4a31959966678bbd4f637d97d2b583248eccb255724a77ff928c7','towns.json':'47401a0d6a2c9e3a9de62328950ebeefd0f3e762cdb94031ba51dd875a1e52a4','moi.pdf':'8d6462b2349bd50e8e69125b6dc697010e5f9c4e9208fd27bdd52ee660cedcc1','cec.pdf':'c5e1550eb18d6682a5ebfc2bbab2aece42719d075f31744b33069e6e16d0661e','votes.json':'724d5d3e626dfc6df05e2d72b0322d45e6e6c47664b326ae76db1959ea4464aa'}
assert all(H(p)==h for p,h in expected.items())
from subprocess import run
run(['pdftotext','-layout','moi.pdf','moi.txt'],check=True)
maps={}
for line in Path('moi.txt').read_text().splitlines():
 m=re.match(r'^\s*(680\d{5})\s+(\d{3})\s+(\S+)\s+(\S+)\s+(10003\d{3})\s+(\d{3})\s+(\S+)\s+(\S+)',line)
 if m:
  n,a,v,nm,o,b,ot,oz=m.groups()
  maps.setdefault(o+b,[]).append((n+a,v,nm,ot,oz))
towns={x['properties']['id']:x['properties']['name'] for v in J('towns.json')['objects'].values() for x in v['geometries']}
d=J('votes.json');assert d['contestId']=='by:legislative:2010-01-09:桃園县:2'
U={x['villageOfficialCode']:x for x in d['units']}
scope={'大園鄉':18,'觀音鄉':23,'新屋鄉':23,'楊梅鎮':29}
assert len(U)==93 and Counter(x['townNameAsPrinted'] for x in U.values())==scope
K=('electorate','ballots','valid','invalid')
assert all(sum(v['ballotVotes'])==v['turnout']['valid'] and v['turnout']['valid']+v['turnout']['invalid']==v['turnout']['ballots']<=v['turnout']['electorate'] for v in U.values())
tot={k:sum(v['turnout'][k] for v in U.values()) for k in K}
vs=[sum(v['ballotVotes'][j] for v in U.values()) for j in range(3)]
assert vs==[32915,1652,49696] and list(tot.values())==[215593,84691,84263,428]
def pr(lon,lat):
 l,p,d=map(math.radians,(lon-120.97,lat,-23.60))
 x,y,z=math.cos(l)*math.cos(p),math.cos(l)*math.sin(p),math.sin(l)
 return 275+10000*math.atan2(y,x*math.cos(d)-z*math.sin(d)),300-10000*math.atanh(z*math.cos(d)+x*math.sin(d))
def polys(g):
 n=g.GetGeometryName()
 if n=='POLYGON': return [g]
 return [p for i in range(g.GetGeometryCount()) for p in polys(g.GetGeometryRef(i))] if n=='MULTIPOLYGON' else []
rd=lambda a:round(a,2)
modern={}
for key,u in U.items():
 a,=[x for x in maps[key]]
 ident,_,_,later,n=a
 town=u['townNameAsPrinted'];name=u['villageNameAsPrinted']
 assert later=='桃園縣'+('楊梅市' if town=='楊梅鎮' else town) and n==name
 assert ident not in modern
 modern[ident]=(key,town,name,later)
ds=ogr.Open('atlas.json'); out=[]; proven=[]
for f in ds.GetLayer():
 p=f.items(); raw=p['id']
 if raw not in modern:continue
 old,town,name,later=modern[raw]
 assert (p['county'],p['town'],p['name'])==('68000',raw[:8],name)
 assert towns[p['town']]==later[3:]
 src=f.GetGeometryRef();assert src.IsValid() and src.GetArea()>0
 a=ogr.Geometry(ogr.wkbMultiPolygon)
 for poly in polys(src):
  b=ogr.Geometry(ogr.wkbPolygon)
  for j in range(poly.GetGeometryCount()):
   ring=poly.GetGeometryRef(j); pts=[]
   for i in range(ring.GetPointCount()):
    lon,lat,*_=ring.GetPoint(i);assert 120<lon<122 and 24<lat<26
    v=tuple(map(rd,pr(lon,lat)))
    if not pts or pts[-1]!=v:pts.append(v)
   assert len(set(pts))>=3
   r=ogr.Geometry(ogr.wkbLinearRing)
   for point in pts:r.AddPoint_2D(*point)
   r.CloseRings();b.AddGeometry(r)
  assert b.IsValid()
  a.AddGeometry(b)
 assert a.IsValid() and a.GetArea()>0
 box=a.GetEnvelope(); anchor=a.PointOnSurface().GetPoint()
 assert a.Contains(ogr.CreateGeometryFromWkt(f'POINT ({anchor[0]} {anchor[1]})'))
 paths=[]
 for b in polys(a):
  for i in range(b.GetGeometryCount()):
   r=b.GetGeometryRef(i)
   paths.append('M'+'L'.join(','.join(map(str,map(rd,r.GetPoint(j)[:2]))) for j in range(r.GetPointCount()-1))+'Z')
 out.append(dict(id=old,county='桃园县',name=name,nameOfficial=name,town=town,townId=old[:8],scope=town+name,d=''.join(paths),box=[box[0],box[2],box[1],box[3]],center=list(map(rd,a.Centroid().GetPoint()[:2])),labelAnchor=list(map(rd,anchor[:2]))))
 proven.append([old,raw,town,name,later])
assert len(out)==len({x['id'] for x in out})==93
assert Counter(x['town'] for x in out)==scope
f='taoyuan-d2-2010-reference.json'
Path(f).write_text(json.dumps(sorted(out,key=lambda x:x['id']),ensure_ascii=False,separators=(',',':'))+'\n')
proof=dict(contestId=d['contestId'],excluded=False,nature='by-election',electionDate=d['date'],referenceVersion='2011-12',electionDayLegalBoundary=False,rawRepairs=0,displayRepairs=0,geometrySHA256=H(f),inputs=expected,towns=scope,lists=sorted(proven),votes=vs,turnout=tot,
 scopeSource='https://web.cec.gov.tw/api/file/bf2ad3fb-c7b3-4f00-bba5-6d6019a6910b.pdf#page=37',
 townChronology='https://www.yangmei.tycg.gov.tw/cp.aspx?n=6741',codeCrosswalk='https://ws.moi.gov.tw/001/Upload/OldFile/site_node_file/4462/',
 note='Election day used 楊梅鎮. Six local splits date to 2010-01-01 and city redesignation to 2010-08-01; reference uses 2011 geometry and does not certify election-day lines.')
Path('taoyuan-d2-2010-reference-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
print(len(out),H(f),scope)
