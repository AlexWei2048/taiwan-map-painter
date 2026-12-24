#!/usr/bin/env python3
import json,hashlib,math,subprocess,tarfile,zipfile,io
from pathlib import Path
from osgeo import ogr,gdal
gdal.UseExceptions()
HERE=Path(__file__).resolve().parent;ROOT=HERE.parents[2]
def b(p):return (ROOT/p).read_bytes()
def j(p):return json.loads(b(p))
def h(v):return hashlib.sha256(v).hexdigest()
def blob(v):return hashlib.sha1(b'blob '+str(len(v)).encode()+b'\0'+v).hexdigest()
q=j(str((HERE/'proof.json').relative_to(ROOT)));s=q['sourceNotes']
assert h(b(s['rosterArchive']))==s['rosterArchiveSHA256']
assert h(b(s['crosswalkPDF']))==s['crosswalkSHA256']
assert h(b(s['rawGeometry']))==s['rawGeometrySHA256']
pdf=HERE/'raw/county2009-p95.pdf';assert h(pdf.read_bytes())==s['county2009PDFSHA256']
txt=subprocess.check_output(['pdftotext','-f','1','-l','1','-layout',str(pdf),'-']);assert h(txt)==s['county2009TextSHA256'] and '有 30 個村' in txt.decode()
rr=[]
t=tarfile.open(fileobj=io.BytesIO(b(s['rosterArchive'])))
for n,d,size,members in q['sourcePins']:
 bz=t.extractfile(n).read();assert h(bz)==d and len(bz)==size
 z=zipfile.ZipFile(io.BytesIO(bz));assert z.namelist()==members
 rows={}
 for l in z.read(members[0]).splitlines():
  f=l.split(b',')
  if f[0].startswith(b'10003090'):
   ns=(f[2]if len(f)>3 else f[1]).strip()
   rows[f[0].decode()]={'name':ns.decode('cp950','strict').strip(),'rawHex':ns.hex()}
 rr.append(rows)
assert list(map(len,rr))==q['rosterSnapshots']
assert rr[0]==q['oldRoster'] and rr[-1]==q['activeRoster'] and all({k:v for k,v in r.items()if k!='10003090005'}==q['activeRoster'] for r in rr)
for x in q['priorCEC']:
 d=j(x['path']);us=[u for u in d['units']if u['townCode']=='10003090' or u['townOfficial']=='龍潭鄉'];assert blob(b(x['path']))==x['sha'] and len(us)==x['count']==30
 assert [[u['id'],u['nameOfficial'],u['unitType'],u['statistics'],u['originalReportingKey']]for u in us if any(n in u['nameOfficial'] for n in ['干城','龍祥','凌雲'])]==x['names']
prev={}
for p,n,g,d in q['geometry']['prior']:
 x=b(p);assert h(x)==d and blob(x)==g
 a=json.loads(x);assert len(a)==n and not(set(prev)&{r['id'] for r in a});prev.update({r['id']:r for r in a})
assert len(prev)==427
for k,f in q['files'].items():
 data=b(f['path']);d=json.loads(data);marker=d.get('taoyuan2009LongtanReference')
 if marker:data=data.rsplit(b',"taoyuan2009LongtanReference":',1)[0]+b'}\n'
 assert blob(data)==f['baseBlob'] and h(b(f['sourcePath']))==f['sourceSHA256']
 if marker:assert marker=={'schemaVersion':1,'proofSHA256':h((HERE/'proof.json').read_bytes()),'date':'2011-01-01','exactElectionDayBoundary':False,'mapRows':f['mapRows']}
 us=[u for u in d['units'] if u['townCode']=='10003090'];assert len(us)==30 and {u['nameOfficial']for u in us}=={v['name']for v in q['activeRoster'].values()}
 raw=[p for v in j(f['sourcePath']).values()for p in v if p['dept_code']=='090'];assert len(raw)==1
 assert [sum(u['statistics'][n]for u in us)for n in ['registered_voters','ballots_cast','valid_votes','invalid_votes']]==f['townTotals']==[raw[0][n]for n in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
 for u in us:
  if u['nameOfficial']=='龍祥村':assert u['id']not in f['mapRows'];continue
  row=f['mapRows'][u['id']];assert row[1:]==[u['townCode'],u['townOfficial'],u['nameOfficial'],u['originalReportingCode']]
  assert f['additions'][u['id']]=={'votes':u['votes'],'statistics':u['statistics']}
  assert q['activeRoster'][row[0]]['name']==u['nameOfficial'] and q['oldRoster'][row[0]]['name']==u['nameOfficial'] and q['crosswalkRows'][row[0]][4]==u['nameOfficial']
source=(ROOT/'reports/research-handoffs/20261224-taoyuan2009-rural-reference/build.py').read_text();exec(source[source.index('center=('):source.index('out={};projected={}')])
ds=ogr.Open('TopoJSON:'+str(ROOT/s['rawGeometry']));raw={}
for r in ds.GetLayer():
 code='10003'+r.GetField('id')[5:];name=r.GetField('name');town=r.GetField('town')
 if code not in prev and town!='68000090':continue
 raw[code]=(name,town,r.GetGeometryRef().Clone())
units={u['nameOfficial']:u for u in j(q['files']['mayor-regional']['path'])['units'] if u['townCode']=='10003090'}
out={};geos={};matched=0
for code,(name,town,g)in raw.items():
 assert g.IsValid()
 g6,p6=render(g,6);g8,p8=render(g,8);assert g8 and g8.IsValid()
 gg,p=(g6,p6) if g6 and g6.IsValid() and abs(g6.GetArea()-g8.GetArea())/g8.GetArea()<1e-5 else (g8,p8)
 geos[code]=gg
 if code in prev:assert prev[code]['d'] in [p6,p8];matched+=1;continue
 if code=='10003090023':continue
 assert town=='68000090' and name in units and code!='10003090005'
 u=units[name];x0,x1,y0,y1=gg.GetEnvelope();pt=lambda p:[round(x,4)for x in p.GetPoint()[:2]]
 out[code]={'id':code,'geoOriginalId':'68000'+code[5:],'nameOfficial':name,'geoNameOfficial':name,'townId':u['townCode'],'sourceTownId':'10003090','sourceTownName':u['town'],'originalReportingKey':u['originalReportingKey'],'d':p,'box':[x0,y0,x1,y1],'center':pt(gg.Centroid()),'labelAnchor':pt(gg.PointOnSurface()),'county':u['county'],'town':u['town'],'name':u['name'],'townOfficial':u['townOfficial']}
assert matched==427 and len(out)==29
pairs=0
for k in out:
 g=geos[k];x0,x1,y0,y1=g.GetEnvelope()
 for j,hg in geos.items():
  if j==k or(j in out and j<k):continue
  a,b0,c,d=hg.GetEnvelope()
  if x1<a or b0<x0 or y1<c or d<y0:continue
  pairs+=1;inter=g.Intersection(hg);assert inter.GetDimension()!=2 or inter.GetArea()<1e-8,(k,j,inter.GetArea())
geo=(json.dumps([out[k]for k in sorted(out)],ensure_ascii=False,separators=(',',':'))+'\n').encode()
assert pairs==q['geometry']['bboxPairs']==134 and h(geo)==q['geometry']['candidateSHA256'] and geo==b('assets/village-history/2011-01-01/10003-2009-longtan-reference.json')==(HERE/'candidate-geometry.json').read_bytes()
print(q['summary'],'verified')
