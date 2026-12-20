import json,math,hashlib,sys,re,subprocess
from pathlib import Path
from collections import Counter
from osgeo import ogr
ogr.UseExceptions()
read=lambda p:json.loads(Path(p).read_text())
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('ref.json')=='5b52a3747c5970da588a2f4c0ddc506bb1f54ee14bce007f770c048b068e0ecb'
assert sha('towns.json')=='47401a0d6a2c9e3a9de62328950ebeefd0f3e762cdb94031ba51dd875a1e52a4'


root=Path(sys.argv[1]); formal=root/'village.json'; d=read(formal)
assert sha(root/'official-form8.pdf')==d['source']['sha256']=='e76a6670cbc4b8cc57b6a3f0c1888db4158592ecc6c2fc7c689e09c177f86711'
pdf=subprocess.check_output(['pdftotext','-layout',str(root/'official-form8.pdf'),'-'],text=True)
orig={r['station']:r for r in read(root/'rows.json')}
pinned_parent=read(root/'formal.json')
assert len(orig)==168
wanted={(u['townNameAsPrinted'],u['villageNameAsPrinted']):u for u in d['units']}
towns={g['properties']['id']:g['properties']['name'] for x in read('towns.json')['objects'].values() for g in x['geometries']}
expected=Counter(t for t,_ in wanted)
assert len(wanted)==len(d['units'])==110 and len(expected)==11
keys=['electorate','ballots','valid','invalid']
sums=lambda rows:[sum(x) for x in zip(*rows)]
values=lambda r:r['ballotVotes']+[r['turnout'][k] for k in keys]
values_o=lambda r:r['votes']+r['stats']
used=set()
for u in d['units']:
 refs=u['originalRowReferences']; z=[]
 for r in refs:
  k=r['id']; x=orig[k]; assert k not in used and r['pdfPage']==x['page'] and x['town']==u['townNameAsPrinted'] and not x.get('combined') and x['label'].endswith(('村','里'))
  hits=[m[1].split() for m in re.finditer(r'(?m)^.*?\s'+f'{k:03d}'+r'\s+((?:[0-9,]+\s+){10})[0-9.]+%\s*$',pdf.split('\f')[x['page']-1])]
  assert len(hits)==1 and list(map(lambda v:int(v.replace(',','')),hits[0]))==x['controls'],(k,hits)
  z.append(values_o(x));used.add(k)
 assert sums(z)==values(u)
left=[o for k,o in sorted(orig.items()) if k not in used]
held=[r['station'] for r in left]
assert len(used)==154 and held==[69,70,71,72,122,125,143,144,159,164,165,166,167,168]
assert sums(values_o(r) for r in orig.values())==[2482,23190,21215,119762,47234,46887,347]
assert sum(r['stats'][2] for r in left)==2653
assert sum(u['turnout']['valid'] for u in d['units'])==44234
no_map=set()
def pr(lon,lat):
 l,p,d=map(math.radians,(lon-121.16,lat,-22.95))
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
 
 nm=p['name']
 k=town,nm
 if k not in wanted:
  no_map.add(url_id);continue
 assert wanted[k]['villageOfficialCode']==url_id
 assert k in wanted and k not in seen and url_id not in ids and url_id.startswith('10014'),(k,url_id)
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
 out.append({'id':url_id,'county':'台东县','name':nm,'nameOfficial':nm,'town':town,'townId':url_id[:8],'scope':town+nm,'d':''.join(lines),'box':[box[0],box[2],box[1],box[3]],'center':list(map(rd,result.Centroid().GetPoint()[:2])),'labelAnchor':list(map(rd,spl[:2]))})
 seen.add(k);ids.add(url_id)
assert len(out)==110 and seen==set(wanted) and len(no_map)==37


render=Path('taitung-2010-reference-110.json')
render.write_text(json.dumps(sorted(out,key=lambda x:x['id']),ensure_ascii=False,separators=(',',':'))+'\n')
proof={'contestId':d['contestId'],'source':d['source'],'geometrySource':'https://github.com/Kaz9487/tw-election-atlas/blob/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012/villages/10014.json','historicalReference':'2011-12','exactElectionDayBoundary':False,'referenceSha256':sha('ref.json'),'formalVotesSha256':sha(formal),'outputSha256':sha(render),'scopeTowns':{t:[next(x['townId'] for x in out if x['town']==t),n] for t,n in sorted(expected.items())},'excludedReferenceIds':sorted(no_map),'heldStationIds':held,'mappedTotals':sums(map(values,d['units'])),'heldTotals':sums(map(values_o,left)),'geometryRepairs':raw_repair,'roundedRepairs':render_repair,'partsDropped':loss,'matchedOfficialCodes':110}
assert not render_repair and not loss
Path('taitung-2010-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
print(proof)
