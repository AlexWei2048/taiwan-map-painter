from osgeo import ogr,gdal
from pathlib import Path
import json,math,hashlib,collections as C,re,glob
gdal.UseExceptions()
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def proj(lon,lat,precision):
 cl,cp,tx,ty=center
 l,a,q=map(math.radians,(lon-cl,lat,-cp));x,y,z=math.cos(l)*math.cos(a),math.sin(l)*math.cos(a),math.sin(a)
 return round(tx+10000*math.atan2(y,x*math.cos(q)-z*math.sin(q)),precision),round(ty-10000*math.atanh(z*math.cos(q)+x*math.sin(q)),precision)
def render(g,precision):
 out=ogr.Geometry(ogr.wkbMultiPolygon);parts=[]
 for poly in ([g] if g.GetGeometryName()=='POLYGON' else list(g)):
  a=ogr.Geometry(ogr.wkbPolygon)
  for rr in poly:
   pts=[proj(x,y,precision) for x,y,*_ in rr.GetPoints()]
   if len(set(pts))<3:return None,''
   ring=ogr.Geometry(ogr.wkbLinearRing)
   for x,y in pts:ring.AddPoint_2D(x,y)
   a.AddGeometry(ring);v=[x for i,x in enumerate(pts) if not i or x!=pts[i-1]];parts.append('M'+'L'.join(f'{x},{y}' for x,y in v)+'Z')
  out.AddGeometry(a)
 return out,''.join(parts)
p=json.load(open('map-preflight-2008.json'));groups=C.defaultdict(list)
for rid,z in p['geometryPairs'].items():
 gid,rid2,tc,co,town,n,method=z;assert rid==rid2
 groups[gid[:5]].append(z)
features=C.defaultdict(dict);bounds={};proof={};badset=set()
for c,rows in groups.items():
 source=Path('../2009-county-mayor')/(c+'-geo-10012.json')
 if not source.exists():source=Path('../2010-metro-mayor')/(c+'-geo-10012.json')
 ds=ogr.Open('TopoJSON:'+str(source));raw={}
 for f in ds.GetLayer():
  g=f.GetGeometryRef();gid=f.GetField('id');assert gid not in raw;raw[gid]=(f.GetField('name'),f.GetField('town'),g.Clone())
 gNew={};bb={};rmap={};precisions={};held={}
 for gid,rid,tc,co,town,n,method in rows:
  an,b,g=raw[gid]
  if not g.IsValid():held[rid]='raw_geometry_invalid';continue
  center={'10016':(119.53,23.47,65,500),'09020':(118.38,24.44,80,190),'09007':(120.22,26.16,80,80)}.get(c,(120.97,23.60,275,300))
  if c=='09020' and b=='09020060':center=(119.45,24.98,125,175)
  g6,path6=render(g,6);g8,path8=render(g,8)
  if not g8 or not g8.IsValid():held[rid]='projected8_invalid';continue
  if g6 and g6.IsValid() and abs(g6.GetArea()-g8.GetArea())/g8.GetArea()<1e-5:gg,path,prec=g6,path6,6
  else:gg,path,prec=g8,path8,8
  if gg.GetArea()<=0:held[rid]='zero_geometry_area';continue
  x0,x1,y0,y1=gg.GetEnvelope();pt=lambda z:[round(x,4) for x in z.GetPoint()[:2]]
  assert rid not in gNew
  rmap[rid]=dict(id=rid,geoOriginalId=gid,nameOfficial=n,geoNameOfficial=an,townId=tc,countyOfficial=co,townOfficial=town,d=path,box=[x0,y0,x1,y1],center=pt(gg.Centroid()),labelAnchor=pt(gg.PointOnSurface()),mappingEvidence=method)
  gNew[rid]=gg;bb[rid]=gg.GetEnvelope();precisions[rid]=prec
 ids=sorted(gNew,key=lambda k:bb[k][0]);pairs=0;badpairs=[];bad=set()
 for i,k in enumerate(ids):
  a,b,e,f=bb[k]
  for j in ids[i+1:]:
   x,y,z,w=bb[j]
   if x>b:break
   if y<a or w<e or z>f:continue
   pairs+=1;inter=gNew[k].Intersection(gNew[j]);over=inter.GetArea() if inter.GetDimension()==2 else 0
   if over>1e-8:badpairs.append([k,j,over]);bad.update([k,j])
 for k in bad:held[k]='projected_material_overlap';rmap.pop(k,None)
 for rid,f in rmap.items():features[rid[:5]][rid]=f
 badset.update(held.keys())
 proof[c]={'sourceSHA256':sha(source),'rendered':len(rmap),'held':held,'checkedBoundingBoxPairs':pairs,'materialOverlapPairs':badpairs,'precision8':sum(precisions[k]==8 for k in rmap),'referenceDate':'2011-01','exactElectionDayBoundary':False}
 print(c,len(rmap),len(held),pairs,len(badpairs),flush=True)
for c,rows in features.items():
 output=Path(c+'-2008-reference.json');output.write_text(json.dumps([rows[x] for x in sorted(rows)],ensure_ascii=False,separators=(',',':'))+'\n')
for t,v in p['ballots'].items():
 for k,z in list(v['matches'].items()):
  if z[1] in badset:v['held'][k]=z[3:6]+['geometry_validation_failed'];v['matches'].pop(k)
 print(t,len(v['matches']),len(v['held']),flush=True)
Path('geometry-proof-2008.json').write_text(json.dumps({'ballots':p['ballots'],'sourceGeometries':proof,'renderFiles':{c:{'file':c+'-2008-reference.json','sha256':sha(c+'-2008-reference.json'),'features':len(v)} for c,v in features.items()}},ensure_ascii=False,indent=2))
print('total',sum(len(v) for v in features.values()),'held unique',len(badset))
