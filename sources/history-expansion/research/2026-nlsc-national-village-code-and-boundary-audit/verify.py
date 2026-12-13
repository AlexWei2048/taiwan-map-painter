# Reproducible evidence audit, not a production-map generator.
from pathlib import Path
from zipfile import ZipFile
from collections import Counter,defaultdict
from osgeo import ogr,osr,gdal
from hashlib import sha256
import json,unicodedata,gzip,re,subprocess,xml.etree.ElementTree as ET
ogr.UseExceptions()
src=json.loads(Path('sources.json').read_bytes())
for path,item in src.items():assert sha256(Path(path).read_bytes()).hexdigest()==item['sha256'],path
z=ZipFile('nlsc.zip'); member=[n for n in z.namelist() if re.fullmatch(r'VILLAGE_NLSC_1151126\..*|Village_Sanhe\..*',n)]
assert len(member)==10
members={n:sha256(z.read(n)).hexdigest() for n in z.namelist()}
metadata,=[n for n in members if re.fullmatch(r'TW-.+\.xml',n)]
xml=z.read(metadata).decode('utf-8-sig')
root=ET.fromstring(xml); officialDates=Counter(e.text for e in root.iter() if e.tag.endswith('}Date'))
assert officialDates.get('2026-11-26',0)>=1
for n in member:
 p=Path('shp',n);p.parent.mkdir(exist_ok=True);p.write_bytes(z.read(n))
def layer(name,expected):
 d=ogr.Open('shp/'+name+'.shp')
 l=d.GetLayer();s=l.GetSpatialRef(); ex=osr.SpatialReference();ex.ImportFromEPSG(expected)
 assert s.IsSame(ex),(name,s,ex)
 return d,l
main,geo=layer('VILLAGE_NLSC_1151126',3824)
side,aux=layer('Village_Sanhe',3824)
features={};geoms={};invalid=[]
for f in geo:
 k=f['VILLCODE'];assert k and k not in features and k.startswith(f['TOWNCODE']) and k.startswith(f['COUNTYCODE'])
 g=f.GetGeometryRef(); assert g and not g.IsEmpty() and g.GetGeometryName() in ('POLYGON','MULTIPOLYGON')
 if not g.IsValid():invalid.append(k)
 props={i.lower():v for i,v in f.items().items()}; env=g.GetEnvelope()
 props.update(featureId=f.GetFID(),envelope=[env[0],env[2],env[1],env[3]],wkbSha256=sha256(bytes(g.ExportToWkb(ogr.wkbNDR))).hexdigest(),valid=g.IsValid(),type=g.GetGeometryName())
 features[k]=props
assert len(features)==7986 and not invalid
paper=subprocess.check_output(['pdftotext','-layout','changes.pdf','-']).decode()
changed=('65000010055','65000010107')
for k in changed:assert re.search(fr'{k}.*村里界釐整.*2026/11/26',paper)
a,=list(aux)
assert a['VILLCODE']=='10013280006' and a['VILLNAME']=='三和村'
sideGeo=a.GetGeometryRef().Clone();assert sideGeo.IsValid() and sideGeo.GetGeometryName()=='POLYGON'
# For the overlap diagnostic, calculate areas in TWD97 / TM2 zone 121, in m².
srs=geo.GetSpatialRef().Clone();srs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
to=osr.SpatialReference();to.ImportFromEPSG(3826);to.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
tr=osr.CoordinateTransformation(srs,to)
def project(g):
 q=g.Clone();assert q.Transform(tr)==0;return q
base=project(sideGeo);area=base.GetArea();overlaps=[]
geo.SetSpatialFilter(sideGeo)
for f in geo:
 q=base.Intersection(project(f.GetGeometryRef()));a2=q.GetArea()
 if a2>5.0:overlaps.append(dict(code=f['VILLCODE'],town=f['TOWNNAME'],name=f['VILLNAME'],approxAreaM2=round(a2,2),percentOfSupplement=round(100*a2/area,6)))
overlaps.sort(key=lambda x:x['code'])
assert len(overlaps)==6 and abs(sum(x['percentOfSupplement'] for x in overlaps)-100)<0.02
geo.SetSpatialFilter(None)
C={};P={};Ccount=Counter()
for p in sorted(Path('cec').glob('*.json')):
 j=json.loads(p.read_bytes());cc=p.stem
 for town in j['depts']:
  for v in town['lis']:
   k=cc+town['deptCode']+v['liCode'];assert k not in C and len(k)==11 and k.isdecimal()
   C[k]=dict(countyCode=cc,townCode=cc+town['deptCode'],town=town['deptName'],village=v['liName'],source=str(p),status='explicitly_disabled' if '(停用)' in v['liName'] else 'listed')
   Ccount[cc]+=1
for p in sorted(Path('project').glob('*.json')):
 for r in json.loads(p.read_bytes()):
  k=r['id'];assert k not in P
  P[k]=dict(county=r['county'],town=r['town'],name=r['name'],source=str(p))
assert len(C)==7789 and len(P)==7780
named={k for k,f in features.items() if f['villname']};unnamed=set(features)-named
assert set(P)==named and len(unnamed)==206 and all(features[k]['note']=='未編定村里' for k in unnamed)
def uni(x):return unicodedata.normalize('NFKC',x or '')
variants=[];cross=defaultdict(list);county=defaultdict(Counter)
for k in sorted(set(C)|set(features)):
 e=C.get(k);f=features.get(k);display=P.get(k);cc=k[:5]
 if e and e['status']=='explicitly_disabled':
  state='cec_disabled_do_not_add';assert f is None
 elif k=='10013280006':
  state='cec_code_has_overlapping_official_supplement_no_automatic_fill'
 elif e and f:
  state='exact_code_reference_join'
  if uni(e['town'])!=uni(f['townname']) or uni(e['village'])!=uni(f['villname']):
   a,b=e['village'],f['villname']
   style='delimiters_only' if uni(a)==uni(re.sub(r'\[([^]]+)\]',r'\1',b)) else 'cec_codepoint_escape' if re.search(r'@[0-9A-F]+@',a) else 'substantive_raw_spelling_keep_both'
   variants.append(dict(code=k,town=e['town'],cecRaw=a,nlscRaw=b,projectLabel=display['name'],kind=style))
 elif f and not f['villname']:state='unnamed_polygon_not_election_village'
 elif f:state='named_official_map_missing_from_online_cec_drop_down'
 else:state='unresolved'
 row=dict(id=k,countyCode=cc,electionDate='2026-11-28',nlscSnapshotDate='2026-11-26',mapReleaseDate='2026-12-01',status=state,cec=e,nlsc=f,projectReference=display)
 if k in changed:row['datedBoundaryCorrectionNotice']={'pdf':'changes.pdf','page':1,'dateCorrected':'2026-11-26','releaseDate':'2026-12-01','legalEffectiveDateIndependentlyVerified':False}
 cross[cc].append(row);county[cc][state]+=1
checks=Counter(r['status'] for rows in cross.values() for r in rows)
assert checks=={'exact_code_reference_join':7777,'unnamed_polygon_not_election_village':206,'cec_disabled_do_not_add':11,'named_official_map_missing_from_online_cec_drop_down':3,'cec_code_has_overlapping_official_supplement_no_automatic_fill':1}
assert len(variants)==23
exceptions=dict(labelVariants=variants,cecNotInMainShapefile=[r for rows in cross.values() for r in rows if r['status'].startswith(('cec_disabled','cec_code_has'))],cecDirectoryOmissions=[r for rows in cross.values() for r in rows if r['status']=='named_official_map_missing_from_online_cec_drop_down'],datedBoundaryCorrections=[r for r in cross['65000'] if r['id'] in changed],sanheOverlay=dict(code='10013280006',sourceLayer='Village_Sanhe.shp',approxAreaM2=round(area,2),overlaps=overlaps,status='separate overlapping evidence only; do not mix with main coverage or allocate votes',geometryTwd97=json.loads(sideGeo.ExportToJson())))
out=Path('out');out.mkdir(exist_ok=True)
def w(n,x):
 b=(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
 (out/n).write_bytes(gzip.compress(b,mtime=0) if n.endswith('.gz') else b)
# Stable numbered slices contain at most 600 fully documented feature rows.
flat=[r for c in sorted(cross) for r in cross[c]]
for i in range(0,len(flat),600):w(f'county-crosswalk-{i//600+1:02}.json.gz',flat[i:i+600])
w('exceptions.json',exceptions)
m=dict(electionDate='2026-11-28',snapshotDate='2026-11-26',releaseDate='2026-12-01',countyCount=len(cross),cecDirectoryCodes=len(C),namedPrimaryVectorFeatures=len(named),unnamedPrimaryFeatures=len(unnamed),primaryFeatures=len(features),projectReferenceIds=len(P),primaryGeometryValidationFailures=len(invalid),duplicatePrimaryCodes=0,auxiliaryOverlaidPolygonCount=1,codeReconciliation=dict(checks),rawLabelVariants=len(variants),labelVariantsByKind=dict(Counter(r['kind'] for r in variants)),datedBoundaryCorrections=list(changed),explicitElectionDayExactStatus=False,shapefileCrs='EPSG:3824',areaDiagnosticCrs='EPSG:3826',metadataDateTags=dict(officialDates),zipMemberHashes=members,byCounty={k:dict(v) for k,v in sorted(county.items())})
w('metrics.json',m);print(json.dumps({k:v for k,v in m.items() if k not in ('zipMemberHashes','byCounty')},ensure_ascii=False))
