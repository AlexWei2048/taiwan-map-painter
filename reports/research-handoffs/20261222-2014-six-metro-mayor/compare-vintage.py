import json,hashlib
from pathlib import Path
from osgeo import ogr
ids=['63000100029','63000100039','65000090027','65000090028','65000110012','65000110050','66000180009','66000180014','67000150007','67000160018','68000090027'];out={}
for c in sorted({x[:5] for x in ids}):
 maps={}
 for y,p in [('10309',Path(c+'-raw-atlas.json')),('10412',Path(c+'-10412-atlas.json')),('107',Path(c+'-107-atlas.json'))]:
  if not p.exists():continue
  ds=ogr.Open('TopoJSON:'+str(p));maps[y]={f.GetField('id'):(f.GetField('name'),f.GetField('town'),f.GetGeometryRef().Clone(),hashlib.sha256(p.read_bytes()).hexdigest()) for f in ds.GetLayer() if f.GetField('id') in ids}
 for k in [a for a in ids if a.startswith(c)]:
  r={}
  for y,m in maps.items():
   if k in m:r[y]={'name':m[k][0],'townCode':m[k][1],'valid':bool(m[k][2].IsValid()),'sourceSHA256':m[k][3]}
  for x,y in [('10309','10412'),('10309','107'),('10412','107')]:
   a=maps.get(x,{}).get(k);b=maps.get(y,{}).get(k)
   if a and b and a[2].IsValid() and b[2].IsValid():r[x+'-'+y]=a[2].Intersection(b[2]).GetArea()/a[2].Union(b[2]).GetArea()
  out[k]=r;print(k,[(q,r.get(q)) for q in ['10309-10412','10309-107','10412-107']],[(y,r[y]['name']) for y in maps if y in r])
Path('disputed-legacy-metro-vintage-review.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
