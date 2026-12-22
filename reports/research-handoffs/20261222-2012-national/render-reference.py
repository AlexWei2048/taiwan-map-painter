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
p=json.load(open('map-preflight.json'));d={}
for f in glob.glob('president-*-profiles-D.json'):
 for rr in json.load(open(f)).values():
  for r in rr:d[':'.join(r[x] for x in ['prv_code','city_code','area_code','dept_code'])]=(r['ris_prv_code']+r['ris_city_code']+r['ris_dept_code'],r['area_name'])
x=Path('../2009-county-mayor/10003-merger-crosswalk.txt').read_text();a=re.findall(r'^\s*(\d{8})\s+(\d{3})\s+(\S+)\s+(\S+)\s+(\d{8})\s+(\d{3})\s+(\S+)\s+(\S+)\s*$',x,re.M)
group=C.defaultdict(list);held=dict(p['held'])
for k,(gid,co,town,n) in p['matched'].items():
 if gid=='10013280006':
  held[k]=[co,town,n,'known_disputed_Majia_Sanhe_geometry_quarantine'];continue
 x=d.get(':'.join(k.split(':')[:4]));assert x and x[1]==town
 tc=x[0];rid=gid
 if co=='桃園縣':
  q=[(ot,ov) for nt,nv,na,nn,ot,ov,oa,on in a if nt+nv==gid and oa=='桃園縣'+town and on==n and nn==n]
  if len(q)!=1 or q[0][0]!=tc:
   held[k]=[co,town,n,'taoyuan_old_village_crosswalk_or_official_code_unresolved'];continue
  rid=tc+q[0][1]
 elif gid[:8]!=tc:
  held[k]=[co,town,n,'direct_CEC_historical_town_code_disagrees_geometry'];continue
 group[gid[:5]].append((k,gid,rid,tc,co,town,n))
proof={};mapped={}
for c,rows in group.items():
 source=Path('../2009-county-mayor')/(c+'-geo-10012.json')
 if not source.exists():source=Path('../2010-metro-mayor')/(c+'-geo-10012.json')
 ds=ogr.Open('TopoJSON:'+str(source));raw={}
 for f in ds.GetLayer():
  g=f.GetGeometryRef();gid=f.GetField('id');assert gid not in raw;raw[gid]=(f.GetField('name'),f.GetField('town'),g.Clone())
 features={};gNew={};bounds={};known={};precision={}
 for k,gid,rid,tc,co,town,n in rows:
  an,b,g=raw[gid];assert an==n
  if not g.IsValid():held[k]=[co,town,n,'raw_geometry_invalid'];continue
  center={'10016':(119.53,23.47,65,500),'09020':(118.38,24.44,80,190),'09007':(120.22,26.16,80,80)}.get(c,(120.97,23.60,275,300))
  if c=='09020' and b=='09020060':center=(119.45,24.98,125,175)
  g6,path6=render(g,6);g8,path8=render(g,8)
  if not g8 or not g8.IsValid():held[k]=[co,town,n,'projected8_invalid'];continue
  if g6 and g6.IsValid() and abs(g6.GetArea()-g8.GetArea())/g8.GetArea()<1e-5:gg,path,prec=g6,path6,6
  else:gg,path,prec=g8,path8,8
  if gg.GetArea()<=0:held[k]=[co,town,n,'zero_geometry_area'];continue
  x0,x1,y0,y1=gg.GetEnvelope();pt=lambda z:[round(x,4) for x in z.GetPoint()[:2]]
  assert rid not in features
  features[rid]=dict(id=rid,geoOriginalId=gid,nameOfficial=n,geoNameOfficial=an,townId=tc,sourceReportingKey=k,d=path,box=[x0,y0,x1,y1],center=pt(gg.Centroid()),labelAnchor=pt(gg.PointOnSurface()))
  gNew[rid]=gg;bounds[rid]=gg.GetEnvelope();known[rid]=(k,co,town,n);precision[rid]=prec
 ids=sorted(gNew,key=lambda k:bounds[k][0]);pairs=0;badpairs=[];bad=set()
 for i,k in enumerate(ids):
  a,b,e,f=bounds[k]
  for j in ids[i+1:]:
   x,y,z,w=bounds[j]
   if x>b:break
   if y<a or w<e or z>f:continue
   pairs+=1;inter=gNew[k].Intersection(gNew[j]);over=inter.GetArea() if inter.GetDimension()==2 else 0
   if over>1e-8:badpairs.append([k,j,over]);bad.update([k,j])
 for k in bad:
  q,co,town,n=known[k];held[q]=[co,town,n,'projected_material_overlap'];features.pop(k,None)
 co='10003' if c=='68000' else c
 output=Path(co+'-2012-reference.json');output.write_text(json.dumps([features[x] for x in sorted(features)],ensure_ascii=False,separators=(',',':'))+'\n')
 for k,v in features.items():mapped[v['sourceReportingKey']]=[co,k,v['townId'],v['nameOfficial']]
 proof[co]={'sourceSHA256':sha(source),'renderSHA256':sha(output),'rendered':len(features),'checkedBoundingBoxPairs':pairs,'materialOverlapPairs':badpairs,'precision8':sum(precision[k]==8 for k in features),'referenceDate':'2011-01','exactElectionDayBoundary':False}
 print(co,len(features),pairs,len(badpairs),flush=True)
assert len(mapped)+len(held)==7807 and set(mapped).isdisjoint(held)
Path('geometry-proof-2012.json').write_text(json.dumps({'mapped':mapped,'held':held,'counties':proof},ensure_ascii=False,indent=2))
print('rendered',len(mapped),'held',len(held))
