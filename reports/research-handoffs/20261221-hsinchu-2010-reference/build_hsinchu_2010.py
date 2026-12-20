import json,math,hashlib,sys
from pathlib import Path
from collections import Counter
from osgeo import ogr
ogr.UseExceptions()
read=lambda p:json.loads(Path(p).read_text())
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('ref.json')=='66fa32feef5f7307b724c82bc971eccc5e02b82f22b947b171475f54b7b3e607'
assert sha('towns.json')=='47401a0d6a2c9e3a9de62328950ebeefd0f3e762cdb94031ba51dd875a1e52a4'
root=Path(sys.argv[1])
original=root/'archive.json'
formal=root/'formal.json'
d=read(formal);o=read(original)
assert sha(original)=='426a9bea55ec7679f201e593ac6fe356bba476fb648b939416ec99ea50a729e6'
assert sha(formal)=='88ab7d8079563aec3fcbf600c55e906d1c03e602e3ae43265370195b6bc9accd'
assert sha(root/'official-form8.pdf')==d['source']['sha256']
expected={'竹北市':26,'新埔鎮':19,'關西鎮':21,'湖口鄉':20,'新豐鄉':17,'芎林鄉':12,'橫山鄉':11,'寶山鄉':10,'峨眉鄉':6,'尖石鄉':7,'五峰鄉':4,'竹東鎮':23,'北埔鄉':8}
hold={'10004020006':('竹東鎮','上舘里'),'10004020012':('竹東鎮','鷄林里'),'10004090004':('北埔鄉','水磜村')}
towns={g['properties']['id']:g['properties']['name'] for x in read('towns.json')['objects'].values() for g in x['geometries']}
wanted={(x['townNameAsPrinted'],x['villageNameAsPrinted']):x for x in d['units']}
assert len(d['units'])==len(wanted)==184 and Counter(k[0] for k in wanted)==expected
used={r['id'] for x in d['units'] for r in x['originalRowReferences']}
left=[x for x in o['rows'] if x['station'] not in used]
assert len(left)==10 and {x['station'] for x in left}==set(d['groupEvidence']['stationIds'])
official=next(x for x in read(root/'history-by-elections.json')['contests'] if x['id']==d['contestId'])
fields=['valid','invalid','ballots','electorate']
values=lambda r:r['ballotVotes']+[r['turnout'][k] for k in fields]
vals_o=lambda r:r['ballotVotes']+[r[k] for k in fields]
def sums(z):
 a=[0]*6
 for r in z:
  assert len(r)==6 and sum(r[:2])==r[2] and r[2]+r[3]==r[4]<=r[5]
  a=[x+y for x,y in zip(a,r)]
 return a
og=lambda r:[c['votes'] for c in r['candidates']]+[r['turnout'][x] for x in fields]
assert set(t['name'] for t in official['town_results'])==set(expected)
for t in official['town_results']:
 name=t['name']; rr=[values(r) for r in d['units'] if r['townNameAsPrinted']==name]+[vals_o(r) for r in left if r['townAsPrinted']==name]
 assert sums(rr)==og(t),(name,sums(rr),og(t))
no_map=set()
def pr(lon,lat):
 l,p,d=map(math.radians,(lon-121.12,lat,-24.68))
 x,y,z=math.cos(l)*math.cos(p),math.sin(l)*math.cos(p),math.sin(p)
 return 275+10000*math.atan2(y,x*math.cos(d)-z*math.sin(d)),300-10000*math.atanh(z*math.cos(d)+x*math.sin(d))
def polys(g):
 typ=g.GetGeometryName()
 if typ=='POLYGON':return [g]
 return [p for i in range(g.GetGeometryCount()) for p in polys(g.GetGeometryRef(i))] if typ in ('MULTIPOLYGON','GEOMETRYCOLLECTION') else []
rd=lambda x:round(x,4)
seen=set();ids=set();out=[];raw_repair=[];render_repair=[];loss=[]
dr=ogr.Open('ref.json')
for f in dr.GetLayer(0):
 p=f.items(); url_id=p['id']; town=towns[url_id[:8]]
 if town not in expected:continue
 nm=p['name']
 if url_id in hold:
  assert (town,nm)==hold[url_id] and (town,nm) not in wanted
  no_map.add(url_id);continue
 k=town,nm
 assert k in wanted and k not in seen and url_id not in ids and url_id.startswith('10004'),(k,url_id)
 src=f.GetGeometryRef()
 if not src.IsValid():
  raw_repair.append(url_id);src=src.MakeValid()
 result=ogr.Geometry(ogr.wkbMultiPolygon)
 for p in polys(src):
  part=ogr.Geometry(ogr.wkbPolygon)
  for ri in range(p.GetGeometryCount()):
   s=p.GetGeometryRef(ri);r=ogr.Geometry(ogr.wkbLinearRing);pts=[]
   for j in range(s.GetPointCount()):
    lon,lat,*_=s.GetPoint(j)
    assert 120<lon<122 and 22<lat<26
    pt=tuple(map(rd,pr(lon,lat)))
    if not pts or pts[-1]!=pt:pts.append(pt)
   if len(set(pts))<3:
    loss.append((url_id,ri))
    if ri==0:part=None;break
    continue
   for pt in pts:r.AddPoint_2D(*pt)
   r.CloseRings();part.AddGeometry(r)
  if part is None:continue
  if not part.IsValid():
   render_repair.append(url_id);part=part.MakeValid()
  for q in polys(part):result.AddGeometry(q)
 assert result.GetArea()>0 and result.IsValid(),url_id
 box=result.GetEnvelope();spl=result.PointOnSurface().GetPoint()
 assert result.Contains(ogr.CreateGeometryFromWkt(f'POINT ({spl[0]} {spl[1]})')),url_id
 lines=[]
 for part in polys(result):
  for i in range(part.GetGeometryCount()):
   s=part.GetGeometryRef(i)
   lines.append('M'+'L'.join(','.join(map(str,map(rd,s.GetPoint(j)[:2]))) for j in range(s.GetPointCount()-1))+'Z')
 out.append({'id':url_id,'county':'新竹县','name':nm,'nameOfficial':nm,'town':town,'townId':url_id[:8],'scope':town+nm,'d':''.join(lines),'box':[box[0],box[2],box[1],box[3]],'center':list(map(rd,result.Centroid().GetPoint()[:2])),'labelAnchor':list(map(rd,spl[:2]))})
 seen.add(k);ids.add(url_id)
assert len(out)==184 and seen==set(wanted) and no_map==set(hold)
render=Path('hsinchu-2010-reference-184.json')
render.write_text(json.dumps(sorted(out,key=lambda x:x['id']),ensure_ascii=False,separators=(',',':'))+'\n')
proof={'contestId':d['contestId'],'historicalReference':'2011-12','officialSource':d['source'],'geometrySource':'https://github.com/Kaz9487/tw-election-atlas/blob/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012/villages/10004.json','exactElectionDayBoundary':False,'formalVotesSha256':sha(formal),'referenceSha256':sha('ref.json'),'outputSha256':sha(render),'referenceUnits':184,'heldUnits':hold,'heldStations':[r['station'] for r in left],'townReconciliation':'matched existing formal upper results with all ten unallocated original rows only for arithmetic proof','mappedTotals':sums(values(r) for r in d['units']),'heldTotals':sums(vals_o(r) for r in left),'officialDistrict':og(official),'geometryRepairs':raw_repair,'roundedRepairs':render_repair,'partsDropped':loss}
Path('hsinchu-2010-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(proof,ensure_ascii=False))
