from osgeo import ogr,gdal
from pathlib import Path
import json,math,hashlib,collections as C
from opencc import OpenCC
cc=OpenCC('t2s');gdal.UseExceptions()
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def proj(lon,lat,precision):
 l,a,q=map(math.radians,(lon-120.97,lat,-23.60));x,y,z=math.cos(l)*math.cos(a),math.sin(l)*math.cos(a),math.sin(a)
 return round(275+10000*math.atan2(y,x*math.cos(q)-z*math.sin(q)),precision),round(300-10000*math.atanh(z*math.cos(q)+x*math.sin(q)),precision)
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
src=json.load(open('metro-exact-archive-review.json'));towners=json.load(open('metro-town-parent-review.json'));nameproof=json.load(open('metro-map-name-code-screen.json'));city={'63000':'台北市','65000':'新北市','68000':'桃园市','66000':'台中市','67000':'台南市','64000':'高雄市'}
legacy=set(json.load(open('disputed-legacy-metro-vintage-review.json')));assert len(legacy)==11
res={};aliasProof={'source':'https://www.ris.gov.tw/documents/data/8/4/2f2b84df-09b4-4209-97bf-fef41e335fd1.pdf','sourceSHA256':sha('taoyuan-ris-upgrade.pdf'),'effectiveDate':'2014-12-25','documentPage':1,'policy':'Only suffix 村→里, same archived code and town; historical reference not legal boundary. No other textual normalization.'};assert aliasProof['sourceSHA256']=='f89b9b1d1fbfe6e2429a1f7154f5b0abc46f9552fd722834e42f6495a9a39e87';aliasRows={}
for c,unit in src.items():
 geoPath=Path(c+'-raw-atlas.json');ds=ogr.Open('TopoJSON:'+str(geoPath));raw={}
 for f in ds.GetLayer():
  k=f.GetField('id');assert k not in raw;raw[k]=(f.GetField('name'),f.GetField('town'),f.GetGeometryRef().Clone())
 features={};gNew={};bounds={};held={};precision={};known={}
 for k,u in unit['rows'].items():
  _,tc,vc=k.split(':');code=c+tc+vc[-3:];assert code not in known;known[code]=k
  v=raw.get(code);name=u['nameOfficial']
  if '、' in name or vc=='9999':held[k]='original_combined_scope';continue
  alias=bool(c=='68000' and v and v[0].endswith('村') and v[0][:-1]+'里'==name and v[1]==c+tc)
  if not v or (v[0]!=name and not alias) or v[1]!=c+tc:held[k]='code_or_name_not_exact';continue
  if alias:aliasRows[k]=[code,v[0],name,v[1]]
  if code in legacy:held[k]='legacy_low_overlap_identity_unresolved';continue
  a,b,g=v
  if not g.IsValid():held[k]='raw_geometry_invalid';continue
  g6,path6=render(g,6);g8,path8=render(g,8)
  if not g8 or not g8.IsValid():held[k]='projected8_invalid';continue
  if g6 and g6.IsValid() and abs(g6.GetArea()-g8.GetArea())/g8.GetArea()<1e-5:gg,path,n=g6,path6,6
  else:gg,path,n=g8,path8,8
  if gg.GetArea()<=0:held[k]='zero_geometry_area';continue
  x0,x1,y0,y1=gg.GetEnvelope();pt=lambda z:[round(x,4) for x in z.GetPoint()[:2]]
  town=towners[c]['townCodeToName'][tc][1]
  features[code]=dict(id=code,county=city[c],name=cc.convert(name),nameOfficial=name,town=town,townId=c+tc,scope=town+cc.convert(name),d=path,box=[x0,y0,x1,y1],center=pt(gg.Centroid()),labelAnchor=pt(gg.PointOnSurface()))
  gNew[code]=gg;bounds[code]=gg.GetEnvelope();precision[code]=n
 # Test all potentially intersecting shapes, hold both if geometry overlaps materially.
 ids=sorted(gNew,key=lambda k:bounds[k][0]);pairs=0;badpairs=[];bad=set()
 for i,k in enumerate(ids):
  a,b,e,f=bounds[k]
  for j in ids[i+1:]:
   x,y,z,w=bounds[j]
   if x>b:break
   if y<a or w<e or z>f:continue
   pairs+=1;over=gNew[k].Intersection(gNew[j]).GetArea()
   if over>1e-8:badpairs.append([k,j,over]);bad.update([k,j])
 for k in bad:held[known[k]]='projected_material_overlap';features.pop(k,None)
 out=Path(c+'-render-reference.json');out.write_text(json.dumps([features[x] for x in sorted(features)],ensure_ascii=False,separators=(',',':'))+'\n')
 res[c]={'sourceSHA256':sha(geoPath),'renderSHA256':sha(out),'rawFeatures':len(raw),'matchedExactNameCode':nameproof[c]['matched'],'rendered':len(features),'held':held,'checkedBoundingBoxPairs':pairs,'materialOverlapPairs':badpairs,'precision8':sum(precision[x]==8 for x in features),'referenceDate':'2014-07-01','exactElectionDayBoundary':False}
 print(c,len(features),len(held),pairs,len(badpairs),res[c]['precision8'],C.Counter(held.values()),flush=True)
aliasProof['aliases']=aliasRows;aliasProof['renderedAliases']=sum(k not in res['68000']['held'] for k in aliasRows);Path('taoyuan-upgrade-alias-proof.json').write_text(json.dumps(aliasProof,ensure_ascii=False,indent=2)+'\n')
Path('metro-geometry-proof.json').write_text(json.dumps(res,ensure_ascii=False,indent=2)+'\n')
