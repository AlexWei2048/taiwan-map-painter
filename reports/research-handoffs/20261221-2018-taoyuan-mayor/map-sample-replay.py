import json, subprocess
from pathlib import Path
p=Path(__file__).parent
f=[]
for i,k in [(84615,'68000110005'),(91509,'68000120015')]:
 a=json.loads((p/'raw'/f'{i}.json').read_text()); f.append(dict(type='Feature',properties=dict(id=k),geometry=a))
(p/'compare.geojson').write_text(json.dumps(dict(type='FeatureCollection',features=f)))
subprocess.run(['ogr2ogr','-update','-overwrite','-f','GPKG','-s_srs','EPSG:4326','-t_srs','EPSG:3826','/tmp/ty-pre/boundaries.gpkg',str(p/'compare.geojson'),'-nln','pre'],check=True)
q="""WITH c AS (SELECT p.id,p.name,ST_Area(ST_MakeValid(pre.geom)) AS older,ST_Area(p.geom) AS newer, ST_Area(ST_Intersection(ST_MakeValid(pre.geom),p.geom)) AS shared FROM pre INNER JOIN p ON pre.id=p.id) SELECT *,shared/(older+newer-shared) as IoU FROM c"""
subprocess.run(['ogrinfo','/tmp/ty-pre/boundaries.gpkg','-dialect','sqlite','-sql',q],check=True)
