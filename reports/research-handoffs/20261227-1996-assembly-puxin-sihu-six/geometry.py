import glob,re,ctypes as c,json
lib=c.CDLL("libgeos_c.so.1")
P=c.c_void_p
def func(name,res,*args):
 f=getattr(lib,name);f.argtypes=args;f.restype=res;return f
func('initGEOS',None,P,P)(None,None)
parse=func('GEOSGeomFromWKT',P,c.c_char_p)
valid=func('GEOSisValid',c.c_byte,P)
area=func('GEOSArea',c.c_int,P,c.POINTER(c.c_double))
intersect=func('GEOSIntersection',P,P,P)
destroy=func('GEOSGeom_destroy',None,P)
def geom(f):
 rings=[]
 for r in f['d'].split('M')[1:]:
  pts=r.rstrip('Z').replace(',',' ').split('L')
  if pts[0]!=pts[-1]:pts.append(pts[0])
  rings.append('(('+','.join(pts)+'))')
 g=parse(('MULTIPOLYGON ('+','.join(rings)+')').encode())
 assert g and valid(g)==1,f['id']
 return g
for t in json.load(open('proof.json'))['towns']:
 cc=t['targets'][0]['referenceGeoId'][:5]
 base=json.load(open(glob.glob('assets/village-history/*/'+cc+'-2008-reference.json')[0]))
 if cc=='10009':base+=json.load(open(glob.glob('assets/village-history/*/*-sihu-reference.json')[0]))
 for x in t['targets']:
  f,=[y for y in base if y['id']==x['referenceGeoId']]
  g=geom(f);a=c.c_double();assert area(g,c.byref(a)) and a.value>0
  bad=[]
  for y in base:
   if y==f:continue
   if any(f['box'][i]>y['box'][i+2] or y['box'][i]>f['box'][i+2] for i in (0,1)):continue
   h=geom(y);z=intersect(g,h);assert z and area(z,c.byref(a))
   if a.value>1e-10:bad.append((y['id'],a.value))
   destroy(z);destroy(h)
  print(x['name'],bad)
  assert not bad
