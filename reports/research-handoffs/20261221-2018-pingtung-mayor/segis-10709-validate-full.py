import csv, json, math, pathlib, subprocess
p=pathlib.Path('.')
src=json.loads((p/'raw-downloads.json').read_text())
if len(src)!=463 or any('sha256' not in x for x in src):
 print('incomplete',sum('sha256' in x for x in src));raise SystemExit(3)
feats=[]
for x in src:
 f=json.loads((p/'raw'/f"{x['geoid']}.json").read_text())
 k=x['cecVillageCode'];feats.append(dict(type='Feature',properties=dict(id=k[:8]+k[9:],geoid=x['geoid'],epoch=x['epoch']),geometry=f))
assert len({f['properties']['id'] for f in feats})==463
(p/'pre-all.geojson').write_text(json.dumps(dict(type='FeatureCollection',name='pre',features=feats)))
def run(*args):subprocess.run(args,check=True)
run('ogr2ogr','-overwrite','-f','GPKG','-s_srs','EPSG:4326','-t_srs','EPSG:3826','pre-all.gpkg','pre-all.geojson','-nln','pre')
run('ogr2ogr','-update','-overwrite','-f','GPKG','-s_srs','EPSG:4326','-t_srs','EPSG:3826','pre-all.gpkg','/tmp/Pingtung107.geojson','-nln','post')
def query(sql):
 a=subprocess.check_output(['ogr2ogr','-f','CSV','/vsistdout/','pre-all.gpkg','-dialect','sqlite','-sql',sql],text=True)
 return list(csv.DictReader(a.splitlines()))
bad=query('SELECT id FROM pre WHERE ST_IsValid(geom)<>1 OR ST_Area(geom)<=0')
if bad:
 print('INVALID',bad)
pairs=query("""WITH g AS (SELECT p.id,q.id AS qid,ST_AREA(ST_Intersection(ST_MakeValid(p.geom),ST_MakeValid(q.geom))) AS area FROM pre p JOIN pre q ON q.id>p.id AND ST_Intersects(p.geom,q.geom)) SELECT * FROM g WHERE area>0.01 ORDER BY area DESC""")
overlap=query("""WITH g AS (SELECT p.id,ST_AREA(ST_MakeValid(p.geom)) older,ST_AREA(ST_MakeValid(q.geom)) later,ST_AREA(ST_Intersection(ST_MakeValid(p.geom),ST_MakeValid(q.geom))) shared FROM pre p JOIN post q ON p.id=q.id) SELECT *,COALESCE(shared,0)/(older+later-COALESCE(shared,0)) AS iou FROM g ORDER BY iou,id""")
assert len(overlap)==463
o={'count':463,'invalid':bad,'areaUnit':'sqm','pairAreaGtPointZeroOne':pairs,'postComparison':overlap,'below95PercentOverlap':sum(float(x['iou'])<.95 for x in overlap if x['iou'])}
(p/'review.json').write_text(json.dumps(o,ensure_ascii=False,separators=(',',':'))+'\n');print({k:v for k,v in o.items() if k not in ['pairAreaGtPointZeroOne','postComparison']});print('overlap pairs',len(pairs),pairs[:4]);print('lowest overlaps',overlap[:6])
