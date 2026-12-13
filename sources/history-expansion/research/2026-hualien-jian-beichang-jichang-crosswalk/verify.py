"""Verify the legal split crosswalk and the two NLSC reference geometries."""
import hashlib,io,json,subprocess,sys,tempfile,zipfile
from pathlib import Path
from osgeo import ogr,osr
ogr.UseExceptions()
here=Path(__file__).resolve().parent
root=Path(sys.argv[1]) if len(sys.argv)>1 else here
sources=json.loads((here/'sources.json').read_text())
def load(f):
 p=root/f
 x=p.read_bytes() if p.exists() else subprocess.check_output(['curl','-fsSL','--max-time','90',sources[f]['url']])
 assert hashlib.sha256(x).hexdigest()==sources[f]['sha256'],f
 return x
def pdf(f,p):
 return subprocess.check_output(['pdftotext','-layout','-f',str(p),'-l',str(p),'-','-'],input=load(f)).decode()
def pagecount(f):
 return int(next(q.split(':',1)[1] for q in subprocess.check_output(['pdfinfo','-'],input=load(f)).decode().splitlines() if q.startswith('Pages:')).strip())
assert pagecount('split-notice.pdf')==1 and pagecount('before-after.pdf')==2
assert '調整前' in pdf('before-after.pdf',1) and '調整後' in pdf('before-after.pdf',2)
m=''.join(pdf('election-minutes.pdf',4).split())
assert all(x in m for x in ['鄉民代表第一選舉區增列','吉昌村','114年7月1日'])
t=''.join(pdf('nlsc-changes.pdf',1).split())
assert all(x in t for x in ['10015050001','10015050019','2025/06/20'])
d=next(k for k in json.loads(load('directory.json'))['depts'] if k['deptName']=='吉安鄉')
assert d['deptCode']=='050'
assert {x['liName']:x['liCode'] for x in d['lis'] if x['liName'] in ['北昌村','吉昌村']}=={'北昌村':'001','吉昌村':'019'}
rows=[]
for f in sorted(k for k in sources if k.startswith(('2024-','2026-'))):
 j=json.loads(load(f))
 y=j['year']
 reports=[]
 for u in j['units']:
  if u['townOfficial']!='吉安鄉' or u['nameOfficial'] not in ['北昌村','吉昌村']:continue
  assert u['unitType']=='village'
  a=u['statistics']
  assert a['valid_votes']+a['invalid_votes']==a['ballots_cast']<=a['registered_voters']
  assert sum(x[1] for x in u['votes'])==a['valid_votes']
  reports.append(dict(unitId=u['id'],village=u['nameOfficial'],stations=u.get('stationIds',[]),statistics=a))
 assert {r['village'] for r in reports}==({'北昌村','吉昌村'} if y==2026 else {'北昌村'})
 if y==2026:
  assert set(reports[0]['stations']).isdisjoint(reports[1]['stations'])
  assert {v for r in reports for v in r['stations']}=={str(q).zfill(4) for q in range(145,153)}
 rows.append(dict(dataset=f[:-5],year=y,originalUnits=reports))
assert len(rows)==8 and sum(len(r['originalUnits']) for r in rows)==11
z=zipfile.ZipFile(io.BytesIO(load('nlsc.zip')))
keys={'10015050001':'北昌村','10015050019':'吉昌村'}
features=[]; measured={}
with tempfile.TemporaryDirectory() as tmp:
 work=Path(tmp)
 for p in [p for p in z.namelist() if p.startswith('VILLAGE_NLSC_1151126.')]:
  assert p==Path(p).name
  (work/p).write_bytes(z.read(p))
 ds=ogr.Open(str(work/'VILLAGE_NLSC_1151126.shp'))
 layer=ds.GetLayer()
 src=layer.GetSpatialRef().Clone()
 assert src.IsGeographic() and '+ellps=GRS80' in src.ExportToProj4()
 wgs=osr.SpatialReference();wgs.ImportFromEPSG(4326);wgs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
 tm=osr.SpatialReference();tm.ImportFromEPSG(3826);tm.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
 for feat in layer:
  code=feat['VILLCODE']
  if code not in keys:continue
  assert feat['TOWNNAME']=='吉安鄉' and feat['VILLNAME']==keys[code]
  g=feat.GetGeometryRef().Clone()
  assert g.IsValid() and not g.IsEmpty() and code not in measured
  measure=g.Clone();assert measure.Transform(osr.CoordinateTransformation(src,tm))==0
  measured[code]=measure
  sha=hashlib.sha256(g.ExportToWkb()).hexdigest(); assert g.Transform(osr.CoordinateTransformation(src,wgs))==0
  features.append(dict(type='Feature',geometry=json.loads(g.ExportToJson()),properties=dict(
   villageCode=code,village=keys[code],town='吉安鄉',sourceFID=feat.GetFID(),sourceWkbSha256=sha,areaSqM=round(measure.GetArea(),3),
   geometryVersion='2026-11-26',electionDay='2026-11-28',electionDateBoundaryVerified=False)))
a,b=[measured[k] for k in keys]
overlap=a.Intersection(b).GetArea(); shared=a.Boundary().Intersection(b.Boundary()).Length()
assert len(features)==2 and overlap<0.0001 and shared>100
data=dict(effectiveDate='2025-07-01',legalNotice='吉鄉民字第1140011312B號',nlscRevisionDate='2025-06-20',oldUnit='北昌村',newUnits=keys,
 protectedFromHistoricalAllocation=True, exactPreSplitVectorAvailable=False, mapAfterSource='before-after.pdf#page=2',
 versionChecks={'overlapSqM':round(overlap,3),'sharedBoundaryM':round(shared,3)},acceptedRows=rows)
for name,payload in [('evidence.json',data),('post-split-reference.geojson',dict(type='FeatureCollection',features=sorted(features,key=lambda f:f['properties']['villageCode'])))]:
 result=json.dumps(payload,ensure_ascii=False,separators=(',',':'))+'\n'
 path=here/name
 if '--generate' in sys.argv:path.write_text(result)
 else:assert path.read_text()==result
print(f'{len(rows)} datasets, 11 existing ballot units, 8 official station IDs, 2 valid geometries, {shared:.1f} m shared, no overlap.')
