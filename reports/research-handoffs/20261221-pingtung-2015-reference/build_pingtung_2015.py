import json,math,hashlib,sys,re
from pathlib import Path
from collections import Counter
from osgeo import ogr
ogr.UseExceptions()
read=lambda p:json.loads(Path(p).read_text())
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('ref.json')=='62266be4bb4f8af9a77a8779ec671d4683605ae9613fdd1a938b741f19fe2b63'
assert sha('towns.json')=='8a2bdc18bf0a177c7d017becdf1bd91b97ead702aae00675a5bc9fae4f933c25'
assert sha('scope.pdf')=='945a4bda5865ef59253b8d349ecb47453a3a469cf5a51f4dcf1c9e4fb4a0079c'
towns={g['properties']['id']:g['properties']['name'] for o in read('towns.json')['objects'].values() for g in o['geometries']}
file=Path(sys.argv[1])/'assets/historical-by-election-returns/2015-pingtung-d3-village-results.json'
assert sha(file)=='f1bd8dfd4fd2608141189aa459688d47381d297bcc6dafb46c958412caf11061'
d=read(file)
expected=set('新園鄉 崁頂鄉 南州鄉 新埤鄉 東港鎮 林邊鄉 佳冬鄉 枋寮鄉 枋山鄉 車城鄉 滿州鄉 恆春鎮 琉球鄉'.split())
held=set('來義鄉 春日鄉 獅子鄉 牡丹鄉'.split())
assert held==set(d['groupEvidence']['heldTowns'])
scope=Path('scope16.txt').read_text()
listed=re.search(r'屏東縣第 3 選舉區：(.+?)。',scope,re.S)[1]
assert set(re.sub(r'[\s0-9]','',listed).split('、'))==expected|held
wanted={(x['townNameAsPrinted'],x['villageNameAsPrinted']):x for x in d['units']}
assert len(wanted)==len(d['units'])==148 and {a for a,b in wanted}==expected
def vals(row):
 t=row['turnout'];assert sum(row['ballotVotes'])==t['valid'] and t['valid']+t['invalid']==t['ballots']<=t['electorate']
 return row['ballotVotes']+[t['valid'],t['invalid'],t['ballots'],t['electorate']]
def sums(rows):return [sum(z) for z in zip(*rows)]
official={}
for line in Path('totals.txt').read_text().splitlines():
 l=line.split()
 if l and l[0] in expected|held|{'總計'}:
  assert l[0] not in official
  x=[int(a.replace(',','')) for a in l[1:-1]];official[l[0]]=x[:7]+[x[10]]
assert set(official)==expected|held|{'總計'}
for town in expected:assert sums(vals(r) for (t,_),r in wanted.items() if t==town)==official[town],town
assert sums(official[k] for k in expected|held)==official['總計']
def pr(lon,lat):
 l,p,d=map(math.radians,(lon-120.97,lat,-23.60))
 x,y,z=math.cos(l)*math.cos(p),math.sin(l)*math.cos(p),math.sin(p)
 return 275+10000*math.atan2(y,x*math.cos(d)-z*math.sin(d)),300-10000*math.atanh(z*math.cos(d)+x*math.sin(d))
def polys(g):
 typ=g.GetGeometryName()
 if typ=='POLYGON':return [g]
 return [p for i in range(g.GetGeometryCount()) for p in polys(g.GetGeometryRef(i))] if typ in ('MULTIPOLYGON','GEOMETRYCOLLECTION') else []
rd=lambda x:round(x,2)
no_map=set();seen=set();ids=set();out=[];raw_repair=[];render_repair=[];loss=[]
dr=ogr.Open('ref.json')
for f in dr.GetLayer(0):
 p=f.items(); url_id=p['id']; town=towns[url_id[:8]]
 nm=p['name']
 if town in held:
  no_map.add(url_id);continue
 if town not in expected:continue
 if url_id=='10013170001':
  assert (town,nm)==('新園鄉','瓦\ue10b村')
  nm='瓦磘村'
 k=town,nm
 assert k in wanted and k not in seen and url_id not in ids and url_id.startswith('10013'),(k,url_id)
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
    assert 120<lon<122 and 21<lat<24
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
 out.append({'id':url_id,'county':'屏东县','name':nm,'nameOfficial':nm,'town':town,'townId':url_id[:8],'scope':town+nm,'d':''.join(lines),'box':[box[0],box[2],box[1],box[3]],'center':list(map(rd,result.Centroid().GetPoint()[:2])),'labelAnchor':list(map(rd,spl[:2]))})
 seen.add(k);ids.add(url_id)
assert seen==set(wanted) and len(out)==148 and len(no_map)==27 and not raw_repair
jsonlines=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n'
render=Path('pingtung-2015-reference-148.json');render.write_text(jsonlines(sorted(out,key=lambda x:x['id'])))
proof={'contestId':d['contestId'],'officialScope':'https://web.cec.gov.tw/api/file/6f3cb7f9-28fd-4f3f-889c-bb587c46f0da.pdf#page=16','officialIndependentTownTotals':'https://web.cec.gov.tw/api/file/6f3cb7f9-28fd-4f3f-889c-bb587c46f0da.pdf#page=131','officialVillageIdentity':'https://schema.gov.tw/gsp/frontstage/resource.download/0e957059-8fa4-41c1-8908-7c839c7e7e1f#page=99','sourceGeometry':'https://github.com/Kaz9487/tw-election-atlas/blob/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10309/villages/10013.json','referenceVersion':'2014-09','exactElectionDayBoundary':False,'originalVoteAssetUnchangedSha256':sha(file),'officialReportHash':sha('scope.pdf'),'referenceSha256':sha('ref.json'),'projectedSha256':sha(render),'formalTallies':148,'renderTowns':dict(Counter(x['town'] for x in out)),'withheldTowns':sorted(held),'withheldReferenceShapes':27,'ledByCodeCorrection':{'id':'10013170001','historicalLabel':'瓦\ue10b村','confirmedName':'瓦磘村'},'matchedValueOrder':['candidate1','candidate2','candidate3','candidate4','valid','invalid','ballots','electorate'],'mappedTotals':sums(official[k] for k in expected),'wholeDistrict':official['總計'],'withheldTotals':sums(official[k] for k in held),'rawGeometryRepairs':raw_repair,'roundedRepairs':sorted(set(render_repair)),'subpixelPartsDropped':loss}
Path('pingtung-2015-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(proof,ensure_ascii=False))
