import json, math, hashlib, sys
from pathlib import Path
from collections import Counter
from osgeo import ogr
ogr.UseExceptions()
read=lambda p:json.loads(Path(p).read_text())
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('ref.json')=='cc9252dd9a7afa970e1e340a17746f332425b75e54886b7a77e45272d4e874e9'
assert sha('towns.json')=='47401a0d6a2c9e3a9de62328950ebeefd0f3e762cdb94031ba51dd875a1e52a4'
assert sha('scope.pdf')=='5e83730e65910fa5cbc5009934e3679baf33f0d6bf26bf1e07a6e80680b3cd4b'
towns={g['properties']['id']:g['properties']['name'] for o in read('towns.json')['objects'].values() for g in o['geometries']}
root=Path(sys.argv[1]);name='2009-miaoli-d1-village-results.json';file=root/'assets/historical-by-election-returns'/name
d=read(file);assert len(d['units'])==130
expected={'後龍鎮':23,'苑裡鎮':25,'通霄鎮':24,'三義鄉':7,'西湖鄉':9,'銅鑼鄉':10,'造橋鄉':9}
wanted={(x['townNameAsPrinted'],x['villageNameAsPrinted']):x for x in d['units'] if x['townNameAsPrinted'] in expected}
assert len(wanted)==107 and Counter(k[0] for k in wanted)==expected
alias={'10005020014':('山脚里','山腳里'),'10005130002':('双湖村','雙湖村'),'10005130003':('双潭村','雙潭村')}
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
 if url_id in alias:
  old,nm=alias[url_id];assert old==p['name']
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
assert seen==set(wanted) and len(out)==107 and not any(x['town']=='竹南鎮' for x in out)
counts=Counter(x['town'] for x in out)
render=Path('miaoli-2009-reference-107.json');render.write_text(json.dumps(sorted(out,key=lambda x:x['id']),ensure_ascii=False,separators=(',',':'))+'\n')
total={k:sum(x['turnout'][k] for x in wanted.values()) for k in ('electorate','ballots','valid','invalid')}
candidate=[sum(x['ballotVotes'][i] for x in wanted.values()) for i in range(2)]
assert candidate==[22147,33869] and total=={'electorate':141941,'ballots':56817,'valid':56016,'invalid':801}
proof={'contestId':d['contestId'],'verifiedDate':d['date'],'coverage':'partial 2011-12 historical reference geometry; not election-day legal boundaries','totalAppliesOnlyToMappedSubset':True,'formalReturnsSha256':sha(file),'authoritativeScopeSha256':sha('scope.pdf'),'referenceSha256':sha('ref.json'),'renderSha256':sha(render),'inScopeReturnUnits':130,'renderUnits':107,'towns':counts,'unrenderedTown':'竹南鎮','unrenderedFormalRows':23,'geoAliasChanges':alias,'rawGeometryRepairs':raw_repair,'roundedGeometryRepairs':sorted(set(render_repair)),'subpixelPartsDropped':loss,'mappedTurnout':total,'mappedCandidateVotes':candidate}
Path('miaoli-2009-reference-107-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(proof,ensure_ascii=False))
