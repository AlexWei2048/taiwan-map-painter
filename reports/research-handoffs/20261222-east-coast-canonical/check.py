import json,pathlib,collections,re,hashlib,os
from osgeo import ogr,osr
ogr.UseExceptions()
D=pathlib.Path(os.environ['GIS_WORK_DIR']).resolve()
assert hashlib.sha256((D/'nlsc.zip').read_bytes()).hexdigest()=='892e12fb56b081fb5463f5c13a6b67ee48d658250b9b877250a5f809bcd9023d'
a=json.loads(pathlib.Path(__file__).with_name('initial-unmatched.json').read_text())
a=[x for x in a if x['d'].startswith('2026-council-') and x['c'] in ['宜兰县','台东县']]
ds=ogr.Open(str(D/'VILLAGE_NLSC_1151126.shp'))
layer=ds.GetLayer()
src=layer.GetSpatialRef();src.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
dst=osr.SpatialReference();dst.ImportFromEPSG(3826);dst.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
ct=osr.CoordinateTransformation(src,dst)
sh={}; withName=collections.defaultdict(list)
for feature in layer:
 c=feature['VILLCODE']; t=feature['TOWNCODE']; name=feature['VILLNAME'] or ''
 if c in sh: raise RuntimeError(c)
 g=feature.GetGeometryRef().Clone()
 sh[c]=(g.GetEnvelope(),g,name)
 withName[t,name].append(c)
def bbox(a,b):
 return a[0]<b[1] and a[1]>b[0] and a[2]<b[3] and a[3]>b[2]
geos={}
def proj(c):
 if c not in geos:
  g=sh[c][1].Clone(); g.Transform(ct)
  geos[c]=(g,g.IsValid())
 return geos[c]
results={}
for r in a:
 key=(r['townCode'],r['o'])
 if key in results: continue
 codes=withName[key]
 if len(codes)!=1:
  results[key]={'matched':codes}; continue
 c=codes[0]; env=sh[c][0]; g,ok=proj(c)
 overlaps=[]; bad=[]
 if ok:
  for other,(en,_,nm) in sh.items():
   if other==c or not bbox(env,en):continue
   q,valid=proj(other)
   if not valid:bad.append(other);continue
   overlap=g.Intersection(q)
   area=overlap.GetArea() if overlap.GetDimension()==2 else 0
   if area>0.0001:overlaps.append([other,round(area,5),round(area/g.GetArea()*100,8)])
 results[key]={'matched':[c],'valid':ok,'overlaps':sorted(overlaps,key=lambda x:-x[1]),'invalidNeighbors':bad}
out=[{'town':k[0],'name':k[1],'ballots':[x['d'] for x in a if (x['townCode'],x['o'])==k],**v} for k,v in results.items()]
(D/'current-village-overlay-screen.json').write_text(json.dumps({'referenceDate':'2026-11-26','sourceSha256':hashlib.sha256((D/'nlsc.zip').read_bytes()).hexdigest(),'unitBallots':len(a),'records':out},ensure_ascii=False,indent=2)+'\n')
for x in out:print(x['town'],x['name'],len(x['ballots']),x.get('matched'),x.get('valid'),x.get('overlaps',[])[:2])
print('total',len(a),len(out),'safe raw',sum(len(x['ballots']) for x in out if x.get('valid') and not x.get('overlaps') and not x.get('invalidNeighbors')))
