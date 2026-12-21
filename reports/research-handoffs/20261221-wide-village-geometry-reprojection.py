from osgeo import ogr,gdal
import json,pathlib,re,sys,math,hashlib,itertools
gdal.PushErrorHandler('CPLQuietErrorHandler')
P=pathlib.Path; root=P(sys.argv[1]); specs=json.loads(P('/tmp/island-all-ref-rings.json').read_text()); sources={};out=[];blocked=[]
def project(lon,lat,code):
 pfx=code[:5]; cl,cp,tx,ty={'10016':(119.53,23.47,65,500),'09020':(118.38,24.44,80,190),'09007':(120.22,26.16,80,80)}.get(pfx,(120.97,23.60,275,300))
 if code.startswith('09020060'):cl,cp,tx,ty=(119.45,24.98,125,175)
 lam,phi,dp=map(math.radians,(lon-cl,lat,-cp))
 x,y,z=math.cos(lam)*math.cos(phi),math.sin(lam)*math.cos(phi),math.sin(phi)
 return round(tx+10000*math.atan2(y,x*math.cos(dp)-z*math.sin(dp)),5),round(ty-10000*math.atanh(z*math.cos(dp)+x*math.sin(dp)),5)
def load(key):
 p=P(key+'.json');raw=p.read_bytes();a=json.loads(raw)
 sx,sy=a['transform']['scale'];tx,ty=a['transform']['translate'];arcs=[]
 for arc in a['arcs']:
  x=y=0;q=[]
  for dx,dy in arc:
   x+=dx;y+=dy;q.append((x*sx+tx,y*sy+ty))
  arcs.append(q)
 g=next(iter(a['objects'].values()))['geometries']
 return hashlib.sha256(raw).hexdigest(),{x['properties']['id']:x for x in g},arcs
def reconstruct(g,arcs,id):
 polys=[g['arcs']] if g['type']=='Polygon' else g['arcs']
 rs=[];parts=[]
 for poly in polys:
  rr=[]
  for ring in poly:
   ps=[]
   for i in ring:
    r=arcs[i] if i>=0 else arcs[~i][::-1]
    if ps: assert ps[-1]==r[0]
    ps.extend(r if not ps else r[1:])
   assert ps[0]==ps[-1]
   rr.append([project(*c,id) for c in ps])
  rs.extend(rr)
  parts.append('('+','.join('('+','.join(' '.join(map(str,p)) for p in r)+')' for r in rr)+')')
 geo=ogr.CreateGeometryFromWkt('MULTIPOLYGON('+','.join(parts)+')')
 return geo,rs
for file,id,t,name,nn in specs['bad']:
 key=next((k for k,dt in [('108','2019-11-21'),('111','2022-11-18')] if dt in file),None)
 if not key:continue
 tag=key+'-'+id[:5]
 if tag not in sources:sources[tag]=load(tag)
 sha,gs,arcs=sources[tag];g=gs.get(id)
 if not g or g['properties']['name']!=name:
  blocked.append([file,id,name,'source name/ID mismatch']);continue
 geo,rings=reconstruct(g,arcs,id)
 if not geo or not geo.IsValid() or geo.GetArea()<=0:
  blocked.append([file,id,name,'dated source still invalid']);continue
 old=next(x for x in json.loads((root/file).read_text()) if x['id']==id)
 x0,x1,y0,y1=geo.GetEnvelope(); box=[x0,y0,x1,y1]
 deviation=max(abs(a-b) for a,b in zip(box,old['box']))
 if deviation>.012:
  blocked.append([file,id,name,'source extent changed',deviation]);continue
 ce=geo.Centroid();p=geo.PointOnSurface()
 data={**old,'box':box,'center':[round(ce.GetX(),5),round(ce.GetY(),5)],'labelAnchor':[round(p.GetX(),5),round(p.GetY(),5)],'d':''.join('M'+'L'.join(','.join(map(str,x)) for x in r)+'Z' for r in rings)}
 out.append(dict(file=file,id=id,source=tag,sourceSHA256=sha,boundsDelta=deviation,feature=data))
print('checked',len(out)+len(blocked),'repair candidates',len(out),'blocked',blocked)
P('bulk-date-repairs.json').write_text(json.dumps(dict(verified=out,blocked=blocked),ensure_ascii=False,separators=(',',':'))+'\n')

