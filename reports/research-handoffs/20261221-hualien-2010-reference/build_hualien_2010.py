import json,math,hashlib,sys,re,subprocess
from pathlib import Path
from collections import Counter
from osgeo import ogr
ogr.UseExceptions()
read=lambda p:json.loads(Path(p).read_text())
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('ref.json')=='44b54f531b703a4b19596e65033c2eb997093ff18eaed26f0b0c1561be8feb53'
assert sha('towns.json')=='47401a0d6a2c9e3a9de62328950ebeefd0f3e762cdb94031ba51dd875a1e52a4'

root=Path(sys.argv[1]); formal=root/'formal.json'; original=root/'archive.json'
d=read(formal);o=read(original)
assert sha(root/'official-form8.pdf')==d['source']['sha256']=='d84ad029c3413bc114735e918aa9aa7845f75aa735fe584d176925ce27f6938f'
assert sha(original)=='fbae4bad23c122b3ead4cf9ee7915289e43e7e478c7044aa9a0b96da8d7b9f80'
combined=read(root/'combined.json')['cases'][d['contestId']]['groups']
hold={'10015010003':('花蓮市','民族里'),'10015010005':('花蓮市','主睦里'),'10015010011':('花蓮市','民治里'),'10015010012':('花蓮市','主義里'),'10015010027':('花蓮市','民主里'),'10015010035':('花蓮市','民權里')}
wanted={(x['townNameAsPrinted'],x['villageNameAsPrinted']):x for x in d['units']}
towns={g['properties']['id']:g['properties']['name'] for x in read('towns.json')['objects'].values() for g in x['geometries']}
expected=Counter(t for t,_ in wanted)
assert len(wanted)==len(d['units'])==171 and len(expected)==13
assert len(combined)==3 and sorted((g['town'],n) for g in combined for n in g['printedGroup'].split('、'))==sorted(hold.values())
fields=['valid','invalid','ballots','electorate']
v=lambda x:x['ballotVotes']+[x['turnout'][k] for k in fields]
orig={x['station']:x for x in o['rows']}
def sums(seq):
 z=[0]*7
 for r in seq:
  assert len(r)==7 and sum(r[:3])==r[3] and r[3]+r[4]==r[5]<=r[6]
  z=[x+y for x,y in zip(z,r)]
 return z
seen_stations=set()
for town,label,ids,row in [(a,b,[r['id'] for r in x['originalRowReferences']],x) for (a,b),x in wanted.items()]+[(g['town'],g['printedGroup'],g['stations'],g) for g in combined]:
 assert len(ids)==len(set(ids)) and not set(ids)&seen_stations
 oo=[orig[k] for k in ids]
 assert all(r['townAsPrinted']==town and r['villageLabelAsPrinted'].replace('／','、')==label for r in oo),(town,label,oo)
 assert sums(r['ballotVotes']+[r[k] for k in fields] for r in oo)==v(row)
 seen_stations.update(ids)
assert seen_stations==set(orig) and len(orig)==277
printed={}
lines=subprocess.check_output(['pdftotext','-layout',str(root/'official-form8.pdf'),'-'],text=True).splitlines()
for i,line in enumerate(lines):
 m=re.search(r'(?<!\d)(\d{3})\s+((?:\d[\d,]*\s+){9}\d[\d,]*)\s+\d+\.\d+\s*%',line)
 if m:
  sid=m[1]; cells=list(map(lambda q:int(q.replace(',','')),m[2].split()))
  assert sid not in printed
  printed[sid]=cells[:6]+[cells[9]]
for g in combined:
 sid,=g['stations']; a,b=g['printedGroup'].split('、')
 hits=[i for i,line in enumerate(lines) if re.search(r'\b'+sid+r'\s*$',line) and b in line and a in lines[i-2]]
 assert len(hits)==1 and sid not in printed
 m=re.fullmatch(r'\s*((?:\d[\d,]*\s+){9}\d[\d,]*)\s+\d+\.\d+\s*%\s*',lines[hits[0]-1])
 assert m
 cells=list(map(lambda q:int(q.replace(',','')),m[1].split()))
 printed[sid]=cells[:6]+[cells[9]]
assert set(printed)==set(orig)
assert all(printed[k]==r['ballotVotes']+[r[x] for x in fields] for k,r in orig.items())
official=next(x for x in read(root/'history-by-elections.json')['contests'] if x['id']==d['contestId'])
og=lambda r:[c['votes'] for c in r['candidates']]+[r['turnout'][k] for k in fields]
docs={}
for t in official['town_results']:
 name=t['name'];actual=sums([v(x) for (a,_),x in wanted.items() if a==name]+[v(g) for g in combined if g['town']==name])
 assert actual==og(t),(t,actual)
 docs[name]=actual
assert set(docs)==set(expected)
assert sums(docs.values())==og(official)==[8863,33249,39379,81491,609,82100,197426]
no_map=set()
def pr(lon,lat):
 l,p,d=map(math.radians,(lon-121.43,lat,-23.69))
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
 assert k in wanted and k not in seen and url_id not in ids and url_id.startswith('10015'),(k,url_id)
 src=f.GetGeometryRef()
 if not src.IsValid():
  before=src.GetArea(); src=src.MakeValid()
  after=sum(q.GetArea() for q in polys(src))
  relative=abs(after-before)/before
  assert relative<1e-8,(url_id,relative)
  raw_repair.append([url_id,relative])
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
 out.append({'id':url_id,'county':'花莲县','name':nm,'nameOfficial':nm,'town':town,'townId':url_id[:8],'scope':town+nm,'d':''.join(lines),'box':[box[0],box[2],box[1],box[3]],'center':list(map(rd,result.Centroid().GetPoint()[:2])),'labelAnchor':list(map(rd,spl[:2]))})
 seen.add(k);ids.add(url_id)
assert len(out)==171 and seen==set(wanted) and no_map==set(hold)

render=Path('hualien-2010-reference-171.json')
render.write_text(json.dumps(sorted(out,key=lambda x:x['id']),ensure_ascii=False,separators=(',',':'))+'\n')
proof={'contestId':d['contestId'],'source':d['source'],'geometrySource':'https://github.com/Kaz9487/tw-election-atlas/blob/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012/villages/10015.json','historicalReference':'2011-12','exactElectionDayBoundary':False,'referenceSha256':sha('ref.json'),'formalVotesSha256':sha(formal),'outputSha256':sha(render),'scopeTowns':{t:[next(x['townId'] for x in out if x['town']==t),n] for t,n in sorted(expected.items())},'withheld':hold,'combinedGroups':combined,'mappedTotals':sums(map(v,d['units'])),'combinedTotals':sums(map(v,combined)),'officialDistrict':og(official),'officialTownTotals':docs,'geometryRepairs':raw_repair,'roundedRepairs':render_repair,'partsDropped':loss}
assert {x[0] for x in raw_repair}=={'10015110002','10015110005'} and not render_repair and not loss
Path('hualien-2010-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
print(proof)
