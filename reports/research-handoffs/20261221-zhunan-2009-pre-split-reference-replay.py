import json,math,pathlib,collections,re,hashlib,sys
from osgeo import ogr,gdal
gdal.PushErrorHandler('CPLQuietErrorHandler')
P=pathlib.Path; a=json.loads(P('g0v-old.json').read_bytes()); v=json.loads(P(sys.argv[1]).read_bytes())['units']; v=[u for u in v if u['townNameAsPrinted']=='竹南鎮']
sx,sy=a['transform']['scale'];tx,ty=a['transform']['translate']
def arc(i):
 x=y=0;q=[]
 for dx,dy in a['arcs'][i if i>=0 else ~i]:
  x+=dx;y+=dy;q.append((x*sx+tx,y*sy+ty))
 return q if i>=0 else q[::-1]
def project(lon,lat):
 lam,phi,dp=map(math.radians,(lon-120.97,lat,-23.6))
 x,y,z=math.cos(lam)*math.cos(phi),math.sin(lam)*math.cos(phi),math.sin(phi)
 return [round(275+10000*math.atan2(y,x*math.cos(dp)-z*math.sin(dp)),5),round(300-10000*math.atanh(z*math.cos(dp)+x*math.sin(dp)),5)]
def ring(indices):
 p=[]
 for i in indices:
  q=arc(i)
  if p: assert p[-1]==q[0]
  p+=(q[1:] if p else q)
 assert p[0]==p[-1]
 return [project(*x) for x in p]
def area(paths):
 return ogr.CreateGeometryFromWkt('POLYGON('+','.join('('+','.join(' '.join(map(str,pt)) for pt in r)+')' for r in paths)+')')
source={x['properties']['VILLAGEID'][:7]+'0'+x['properties']['VILLAGEID'][7:]:x for x in a['objects']['layer1']['geometries'] if x['properties']['COUNTYNAME']=='苗栗縣' and x['properties']['TOWNNAME']=='竹南鎮'}
assert len(source)==23 and len(v)==23
rows=[]; geoms={}; unresolved=[]; neighbors=collections.defaultdict(set)
for u in v:
 official=u['villageNameAsPrinted']; assert u['sourceKey'][-2]=='001'
 candidates=[(id,obj) for id,obj in source.items() if obj['properties']['VILLAGENAM']==official]
 assert len(candidates)==1
 id,old=candidates[0]
 alias=(id=='10020020018' and old and old['properties']['VILLAGENAM']=='磚嗂里' and official=='磚磘里')
 if not old or (old['properties']['VILLAGENAM']!=official and not alias) or old['properties']['TOWNNAME']!=u['townNameAsPrinted']:
  unresolved.append([id,u['townNameAsPrinted'],official,old['properties']['VILLAGENAM'] if old else None]);continue
 paths=[ring(x) for x in old['arcs']]; g=area(paths)
 if not g.IsValid() or g.GetArea()<=0:
  unresolved.append([id,u['townNameAsPrinted'],official,'invalid geometry']);continue
 x0,x1,y0,y1=g.GetEnvelope(); label=g.PointOnSurface(); cent=g.Centroid()
 row=dict(id=id,county='苗栗县',name=official,nameOfficial=official,town=u['townNameAsPrinted'],townId=id[:8],scope=u['townNameAsPrinted']+official,d=''.join('M'+'L'.join(','.join(map(str,p)) for p in r)+'Z' for r in paths),box=[x0,y0,x1,y1],center=[round(cent.GetX(),5),round(cent.GetY(),5)],labelAnchor=[round(label.GetX(),5),round(label.GetY(),5)])
 rows.append(row);geoms[id]=g
 for ring_ids in old['arcs']:
  for i in ring_ids:neighbors[i if i>=0 else ~i].add(id)
edges={tuple(sorted((x,y))) for ar in neighbors.values() for x in ar for y in ar if x!=y}
bad=[(x,y,geoms[x].Intersection(geoms[y]).GetArea()) for x,y in edges if geoms[x].Intersection(geoms[y]).GetArea()>1e-9]
print(len(rows),len(unresolved),len(edges),bad,unresolved)
assert not bad
P('zhunan-reference.json').write_text(json.dumps(sorted(rows,key=lambda x:x['id']),ensure_ascii=False,separators=(',',':'))+'\n')
P('zhunan-reference-unresolved.json').write_text(json.dumps(unresolved,ensure_ascii=False,indent=2)+'\n')

