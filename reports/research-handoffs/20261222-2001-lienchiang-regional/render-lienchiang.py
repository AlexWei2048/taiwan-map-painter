from osgeo import ogr,gdal
from pathlib import Path
import json,math,hashlib,zipfile,re
gdal.UseExceptions()
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def roster(f):
 z=zipfile.ZipFile(f);out={}
 for raw in z.read(z.namelist()[0]).splitlines():
  if raw.startswith(b'09007'):
   if raw.startswith(b'09007020005,'):
    assert raw.endswith(bytes.fromhex('8fe8a8bda7f8a1402c'))
    # Same malformed original byte sequence in both snapshots; official DGBAS
    # code table page 154 explicitly gives 0900702-005 坂里村.
    out['09007020005']='坂里村';continue
   l=raw.decode('cp950')
   m=re.match(r'^(\d{11})(?:,\d{8},|,)?([^,]*),?\s*$',l.strip());assert m
   k,n=m.groups();assert k not in out;out[k]=n.strip()
 return out
r=roster('ris2004.zip');assert r==roster('ris2008.zip') and len(r)==22
aliases={'福澳村':'福沃村','后澳村':'后沃村','田澳村':'田沃村'}
groups=json.load(open('corrected-groups.json'));scope={};allcodes=set()
for u in groups:
 ids=[];names=[]
 for n in u['nameOfficial'].split('、'):
  n=aliases.get(n,n);a=[k for k,v in r.items() if v==n and k.startswith(u['townCode'])]
  assert len(a)==1 and a[0] not in allcodes,(u,n,a,r)
  ids+=a;names+=[n];allcodes.update(a)
 scope[str(u['station'])]={'codes':ids,'nameOfficial':'、'.join(names),'originalName':u['nameOfficial']}
assert allcodes==set(r)
src='geo-2011-09007.json';assert sha(src)=='4b42f538b7af508260a16e27a79e46e065cb71aa1c182e190666e507060e119b'
ds=ogr.Open('TopoJSON:'+src)
def proj(lon,lat,precision):
 cl,cp,tx,ty=(120.22,26.16,80,80)
 l,a,q=map(math.radians,(lon-cl,lat,-cp));x,y,z=math.cos(l)*math.cos(a),math.sin(l)*math.cos(a),math.sin(a)
 return round(tx+10000*math.atan2(y,x*math.cos(q)-z*math.sin(q)),precision),round(ty-10000*math.atanh(z*math.cos(q)+x*math.sin(q)),precision)
def render(g,prec):
 out=ogr.Geometry(ogr.wkbMultiPolygon);parts=[]
 for poly in ([g] if g.GetGeometryName()=='POLYGON' else list(g)):
  a=ogr.Geometry(ogr.wkbPolygon)
  for rr in poly:
   pts=[proj(x,y,prec) for x,y,*_ in rr.GetPoints()]
   if len(set(pts))<3:return None,''
   ring=ogr.Geometry(ogr.wkbLinearRing)
   for x,y in pts:ring.AddPoint_2D(x,y)
   a.AddGeometry(ring);v=[x for i,x in enumerate(pts) if not i or x!=pts[i-1]];parts.append('M'+'L'.join(f'{x},{y}' for x,y in v)+'Z')
  out.AddGeometry(a)
 return out,''.join(parts)
towns={'09007010':('南竿鄉','南竿乡'),'09007020':('北竿鄉','北竿乡'),'09007030':('莒光鄉','莒光乡'),'09007040':('東引鄉','东引乡')}
features={};gs={};held={};precs={}
for f in ds.GetLayer():
 gid=f.GetField('id');n=f.GetField('name');t=f.GetField('town');g=f.GetGeometryRef();assert gid in r and r[gid]==n and gid.startswith(t)
 if not g.IsValid():held[gid]='raw geometry invalid';continue
 g6,p6=render(g,6);g8,p8=render(g,8)
 if not g8 or not g8.IsValid() or g8.GetArea()<=0:held[gid]='projection invalid';continue
 if g6 and g6.IsValid() and abs(g6.GetArea()-g8.GetArea())/g8.GetArea()<1e-5:gg,path,prec=g6,p6,6
 else:gg,path,prec=g8,p8,8
 x0,x1,y0,y1=gg.GetEnvelope();pt=lambda z:[round(x,4) for x in z.GetPoint()[:2]]
 official,simple=towns[t]
 simp=n.translate(str.maketrans('壽復愛馬維橋樂','寿复爱马维桥乐'))
 features[gid]=dict(id=gid,geoOriginalId=gid,nameOfficial=n,geoNameOfficial=n,townId=t,countyOfficial='連江縣',townOfficial=official,county='连江县',town=simple,name=simp,d=path,box=[x0,y0,x1,y1],center=pt(gg.Centroid()),labelAnchor=pt(gg.PointOnSurface()),mappingEvidence='2001-12-01當屆紙本逐所村名、2004-01及2008-12 RIS同碼、2011-01同村參考')
 gs[gid]=gg;precs[gid]=prec
bad=set();pairs=[];tested=0
for i,k in enumerate(sorted(gs)):
 for j in sorted(gs)[i+1:]:
  a,b,c,d=gs[k].GetEnvelope();x,y,z,w=gs[j].GetEnvelope()
  if x>b or y<a or z>d or w<c:continue
  tested+=1;g=gs[k].Intersection(gs[j]);area=g.GetArea() if g.GetDimension()==2 else 0
  if area>1e-8:bad.update([k,j]);pairs.append([k,j,area])
for k in bad:held[k]='projected material overlap';features.pop(k,None)
safe={i:all(k in features for k in s['codes']) for i,s in scope.items()}
# A group with any withheld member remains table-only; don't expose fragments.
for i,ok in safe.items():
 if not ok:
  for code in scope[i]['codes']:features.pop(code,None)
print('rendered features',len(features),'held',held,'pairs',pairs,'safe groups',safe)
Path('reference.json').write_text(json.dumps([features[k] for k in sorted(features)],ensure_ascii=False,separators=(',',':'))+'\n')
proof={'sourceSHA256':sha(src),'registrySHA256':[sha('ris2004.zip'),sha('ris2008.zip')],'registry':r,'groupScopes':scope,'geometry':{'renderSHA256':sha('reference.json'),'validFeatures':len(features),'held':held,'checkedBoundingBoxPairs':tested,'materialOverlapPairs':pairs,'precision8':sum(v==8 for v in precs.values()),'safeGroups':safe,'exactElectionDayBoundary':False}}
Path('geometry-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
