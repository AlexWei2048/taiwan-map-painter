import json, math, hashlib, sys
from pathlib import Path
from collections import Counter
from osgeo import ogr
ogr.UseExceptions()
read=lambda p:json.loads(Path(p).read_text())
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('ref.json')=='d5761bf552d34f23c279da82e72b54d2c0a156ed89cd87369dc1f769e6844cfc'
assert sha('towns.json')=='8a2bdc18bf0a177c7d017becdf1bd91b97ead702aae00675a5bc9fae4f933c25'
assert sha('scope.pdf')=='063183d326abbb671a1a8294d59b356fca224645fc43792fbd54bb50b34698d2'
assert sha('totals.pdf')=='9893bbe9354b95964b233a8ca728a9d0075e7418d2bb89cde39e6ab8634c2b23'
towns={g['properties']['id']:g['properties']['name'] for o in read('towns.json')['objects'].values() for g in o['geometries']}
root=Path(sys.argv[1]);name='2015-miaoli-d2-village-results.json';file=root/'assets/historical-by-election-returns'/name
d=read(file);assert len(d['units'])==140
expected={'頭份鎮':32,'三灣鄉':8,'南庄鄉':9,'苗栗市':28,'頭屋鄉':8,'獅潭鄉':7,'公館鄉':19,'大湖鄉':12,'泰安鄉':8,'卓蘭鎮':9}
wanted={(x['townNameAsPrinted'],x['villageNameAsPrinted']):x for x in d['units']}
assert len(wanted)==140 and Counter(k[0] for k in wanted)==expected
hold={'10005070011':'坪林里','10005070005':'西坪里'}
g=read(root/'assets/by-election-combined-village-returns.json')['cases'][d['contestId']]['groups']
assert len(g)==1 and g[0]['town']=='卓蘭鎮' and set(g[0]['printedGroup'].split())==set(hold.values()) and g[0]['stations']==['243']
archive=root/'assets/historical-by-election-returns/2015-miaoli-d2-legislative.json'
assert sha(archive)=='b6fd700364a049be38dc8badd26c863e0f2ce7be880b2367d2f36e94e72d02d9'
reserved=[]
for r in read(archive)['rows']:
 if r['station'] in {'234','242'}:
  assert r['townAsPrinted']=='卓蘭鎮' and r['villageLabelAsPrinted']=={'234':'西坪里','242':'坪林里'}[r['station']]
  reserved.append(dict(town=r['townAsPrinted'],ballotVotes=r['ballotVotes'],turnout={k:r[k] for k in ('electorate','ballots','valid','invalid')}))
assert len(reserved)==2
assert not {'234','242','243'} & {r['id'] for x in d['units'] for r in x['originalRowReferences']}

no_map=set(); fields=('electorate','ballots','valid','invalid')
def agg(rows):
 return [sum(x['ballotVotes'][i] for x in rows) for i in range(3)],{k:sum(x['turnout'][k] for x in rows) for k in fields}
assert all(sum(x['ballotVotes'])==x['turnout']['valid'] and x['turnout']['valid']+x['turnout']['invalid']==x['turnout']['ballots']<=x['turnout']['electorate'] for x in wanted.values())
official={}
for line in Path('totals.txt').read_text().splitlines():
 cols=line.split()
 if cols and cols[0] in expected:
  x=[int(a.replace(',','')) for a in cols[1:11]]
  official[cols[0]]=(x[:3],dict(zip(fields,[x[9],x[5],x[3],x[4]])))
assert set(official)==set(expected)
for town in expected:
 rows=[x for (t,_),x in wanted.items() if t==town]+[x for x in [*g,*reserved] if x['town']==town]
 assert agg(rows)==official[town],town
def pr(lon,lat):
 l,p,d=map(math.radians,(lon-120.97,lat,-23.60))
 x,y,z=math.cos(l)*math.cos(p),math.sin(l)*math.cos(p),math.sin(p)
 return 275+10000*math.atan2(y,x*math.cos(d)-z*math.sin(d)),300-10000*math.atanh(z*math.cos(d)+x*math.sin(d))
def polys(g):
 typ=g.GetGeometryName()
 if typ=='POLYGON':return [g]
 return [p for i in range(g.GetGeometryCount()) for p in polys(g.GetGeometryRef(i))] if typ in ('MULTIPOLYGON','GEOMETRYCOLLECTION') else []
rd=lambda x:round(x,2)
seen=set();ids=set();out=[];raw_repair=[];render_repair=[];loss=[]
dr=ogr.Open('ref.json')
for f in dr.GetLayer(0):
 p=f.items(); url_id=p['id']; town=towns[url_id[:8]]
 if town not in expected:continue
 nm=p['name']
 if url_id in hold:
  assert nm==hold[url_id] and town=='卓蘭鎮' and (town,nm) not in wanted
  no_map.add(url_id);continue
 k=town,nm
 assert k in wanted and k not in seen and url_id not in ids and url_id.startswith('10005'),(k,url_id)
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
    assert 120<lon<122 and 23<lat<26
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
 out.append({'id':url_id,'county':'苗栗县','name':nm,'nameOfficial':nm,'town':town,'townId':url_id[:8],'scope':town+nm,'d':''.join(lines),'box':[box[0],box[2],box[1],box[3]],'center':list(map(rd,result.Centroid().GetPoint()[:2])),'labelAnchor':list(map(rd,spl[:2]))})
 seen.add(k);ids.add(url_id)
assert seen==set(wanted) and len(out)==140 and no_map==set(hold)
counts=Counter(x['town'] for x in out)
render=Path('miaoli-2015-reference-140.json');render.write_text(json.dumps(sorted(out,key=lambda x:x['id']),ensure_ascii=False,separators=(',',':'))+'\n')
candidate,total=agg(wanted.values()); allvotes,allstat=agg([*wanted.values(),*g,*reserved])
assert allvotes==[32966,47105,851] and allstat=={'electorate':231684,'ballots':81430,'valid':80922,'invalid':508}
assert candidate==[32631,46619,844] and total=={'electorate':229264,'ballots':80597,'valid':80094,'invalid':503}
proof={'contestId':d['contestId'],'verifiedDate':d['date'],'coverage':'partial 2014-09 historical reference geometry; not election-day legal boundaries','formalReturnsSha256':sha(file),'authoritativeScopeSha256':sha('scope.pdf'),'independentTownTotalsSha256':sha('totals.pdf'),'referenceSha256':sha('ref.json'),'renderSha256':sha(render),'inScopeReferenceUnits':142,'renderUnits':140,'towns':counts,'unrenderedCombinedTown':'卓蘭鎮','unrenderedCombinedVillages':hold,'existingCombinedStationEvidence':g[0]['stations'],'otherHeldStationEvidence':['234','242'],'rawGeometryRepairs':raw_repair,'roundedGeometryRepairs':sorted(set(render_repair)),'subpixelPartsDropped':loss,'mappedTurnout':total,'mappedCandidateVotes':candidate}
Path('miaoli-2015-reference-140-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(proof,ensure_ascii=False))
