"""verify.py NLSC_ZIP MAIN_MAYOR_SHARD MAIN_REFERENCE_PART [--write] (GDAL required)."""
import hashlib,json,pathlib,re,subprocess,sys,tempfile,zipfile
ROOT=pathlib.Path(__file__).resolve().parent
archive,election,refmap=map(pathlib.Path,sys.argv[1:4])
sha=lambda b:hashlib.sha256(b).hexdigest()
with tempfile.TemporaryDirectory() as td:
 td=pathlib.Path(td)
 with zipfile.ZipFile(archive) as z:
  ns=[n for n in z.namelist() if n.startswith('VILLAGE_NLSC_1151126.')]
  assert len(ns)==5,ns
  memberHashes={n:sha(z.read(n)) for n in sorted(ns)}
  for n in ns:(td/n).write_bytes(z.read(n))
 shp=td/'VILLAGE_NLSC_1151126.shp'
 wkt=(td/'VILLAGE_NLSC_1151126.prj').read_text()
 assert 'TWD97[2020]' in wkt and 'GRS_1980' in wkt
 v=subprocess.run(['ogrinfo','-ro','-dialect','SQLite','-sql',"SELECT count(*) AS n, sum(ST_IsValid(geometry)) AS valid FROM VILLAGE_NLSC_1151126 WHERE COUNTYCODE='10005'",str(shp)],check=True,capture_output=True,text=True).stdout
 count,valid=[int(re.search(r'\b'+k+r' \(Integer(?:64)?\) = (\d+)',v)[1]) for k in ['n','valid']]
 assert count==valid==277
 out=subprocess.run(['ogr2ogr','-f','GeoJSON','/vsistdout/',str(shp),'-where',"COUNTYCODE = '10005'",'-lco','COORDINATE_PRECISION=12'],check=True,capture_output=True).stdout
 obj=json.loads(out)
g={}
for f in obj['features']:
 p=f['properties']; k=p['TOWNCODE'],p['VILLNAME']
 assert k not in g and p['COUNTYNAME']=='苗栗縣' and p['COUNTYCODE']=='10005' and re.fullmatch(p['TOWNCODE']+r'\d{3}',p['VILLCODE'])
 assert f['geometry']['type'] in ('Polygon','MultiPolygon')
 g[k]=p,f['geometry']
m={a['id']:a for a in json.loads(refmap.read_bytes()) if a['county']=='苗栗县'}
assert len(m)==277 and set(m)=={p['VILLCODE'] for p,_ in g.values()}
e=json.loads(election.read_bytes())
assert (e['electionDate'],e['office'],e['countyCode'])==('2026-11-28','mayor','10005') and len(e['units'])==277
rows=[]; used=set()
for u in e['units']:
 k=u['townCode'],u['nameOfficial']
 p,geom=g[k]; c=p['VILLCODE']
 assert c not in used and u['unitType']=='village' and u['townOfficial']==p['TOWNNAME']
 assert (m[c]['townId'],m[c]['town'],m[c]['name'])==(u['townCode'],u['town'],u['name'])
 used.add(c)
 rows.append(dict(electionUnit=u['id'],countyCode='10005',townCode=k[0],townOfficial=p['TOWNNAME'],villageOfficial=p['VILLNAME'],nlscVillageCode=c,cecVillageCodeObserved=u['sourceCode'],referenceMapId=c,polygonType=geom['type'],geometrySha256=sha(json.dumps(geom,ensure_ascii=False,separators=(',',':')).encode())))
assert len(used)==len(g)==277
assert len({r['townCode'] for r in rows})==18
assert {r['nlscVillageCode'] for r in rows if r['villageOfficial'] in ('興安里','上庄里') and r['townCode']=='10005050'}=={'10005050034','10005050035'}
proof=dict(archiveSha256=sha(archive.read_bytes()),memberHashes=memberHashes,sourceWKT=wkt,features=count,validGeometries=valid,matchedElectionUnits=len(rows),towns=18,referenceMapMatches=len(m),countySubsetExtent=obj.get('bbox'),canonicalGeometryHash='GDAL GeoJSON native source coordinate order, precision 12; JSON compact UTF-8')
for f,value in [('village-code-crosswalk.json',sorted(rows,key=lambda r:r['nlscVillageCode'])),('crosscheck.json',proof)]:
 data=(json.dumps(value,ensure_ascii=False,indent=2)+'\n').encode()
 if '--write' in sys.argv:(ROOT/f).write_bytes(data)
 else:assert (ROOT/f).read_bytes()==data
print('PASS',len(rows),valid,proof['archiveSha256'])
