import json,math,re,hashlib
from shapely.geometry import Polygon,MultiPolygon
from shapely.ops import unary_union
from shapely import make_valid
r=json.load(open('raw10016.json')); t=r['transform']; arcs=[]
for a in r['arcs']:
 x=y=0; ar=[]
 for dx,dy in a:
  x+=dx;y+=dy;ar.append((x*t['scale'][0]+t['translate'][0],y*t['scale'][1]+t['translate'][1]))
 arcs.append(ar)
def ring(ids):
 coords=[]
 for a in ids:
  z=arcs[a] if a>=0 else arcs[~a][::-1]
  coords.extend(z if not coords else z[1:])
 return coords
def proj(lon,lat):
 l,p,d=map(math.radians,(lon-119.53,lat,-23.47));x,y,z=math.cos(l)*math.cos(p),math.sin(l)*math.cos(p),math.sin(p)
 return round(65+10000*math.atan2(y,x*math.cos(d)-z*math.sin(d)),6),round(500-10000*math.atanh(z*math.cos(d)+x*math.sin(d)),6)
def pgeo(f):
 rings=f['arcs'];rings=[rings] if f['type']=='Polygon' else rings
 ps=[]
 for part in rings:
  a=[list(map(lambda ll:proj(*ll),ring(i))) for i in part];ps.append(Polygon(a[0],a[1:]))
 return unary_union([make_valid(x) for x in ps])
def oldgeo(f):
 a=[[(float(x),float(y)) for x,y in re.findall(r'(?:M|L)(-?[\d.]+),(-?[\d.]+)',p)] for p in f['d'].split('Z') if p]
 return unary_union([make_valid(Polygon(x)) for x in a if len(x)>2])
oldrows=json.load(open('2012-reference.json'))
old={x['id']:oldgeo(x) for x in oldrows}
raw={f['properties']['id']:pgeo(f) for o in r['objects'].values() for f in o['geometries']}
a=raw['10016010031'];print('candidate',a.area,a.is_valid,a.bounds)
for id in ['10016010029','10016010030','10016010032']:
 b=old[id];c=raw[id];print(id,'old area',b.area,'new area',c.area,'iou',b.intersection(c).area/b.union(c).area,'overlap with 31',a.intersection(b).area,'shared boundary',a.boundary.intersection(b.boundary).length)
print('overlaps',[(id,round(a.intersection(b).area,6)) for id,b in old.items() if a.intersection(b).area>0.00001])
print('border',[(id,round(a.boundary.intersection(b.boundary).length,6)) for id,b in old.items() if a.boundary.intersection(b.boundary).length>0.001])
assert a.is_valid and a.geom_type=='Polygon' and not a.interiors
assert max(a.intersection(b).area for b in old.values())<1e-6
assert all(old[id].intersection(raw[id]).area/old[id].union(raw[id]).area>0.9999 for id in ['10016010029','10016010030','10016010032'])
print('PASS topology and original version match')
path='M'+'L'.join(f'{x:.6f},{y:.6f}' for x,y in a.exterior.coords)+'Z'
anchor=a.representative_point();center=a.centroid
feature={'id':'10016010031','geoOriginalId':'10016010031','nameOfficial':'嵵裡里','geoNameOfficial':'?裡里','townId':'10016010','box':list(a.bounds),'center':[round(center.x,4),round(center.y,4)],'labelAnchor':[round(anchor.x,4),round(anchor.y,4)],'county':'澎湖县','town':'马公市','townOfficial':'馬公市','name':'嵵里里','d':path}
json.dump(feature,open('alias-feature.json','w'),ensure_ascii=False,separators=(',',':'))
