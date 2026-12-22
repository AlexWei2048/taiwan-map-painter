from osgeo import ogr
from pathlib import Path
import json,hashlib,math,unicodedata as U,sys
src=Path('10007-atlas.json');prior=Path('../../main/assets/village-history/2018-11-30/10007.json');out=Path('10007-reference-precision.json')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(src)=='7919ee126ce2f3ddae42a3f869eaff7150208522c23692cfca609538de513861'
assert sha(prior)=='c1d3f724e6d76ab48bcbfdfd471d68db023ff209e4bd10e1d995814604c40347'
mayor=json.load(open('../../main/assets/village-elections/2018-mayor-regional/10007.json'));unit={x['sourceCode'][:8]+x['sourceCode'][-3:]:x for x in mayor['units']}
d=ogr.Open('TopoJSON:'+str(src));allg={}
for f in d.GetLayer():
 allg[f.GetField('id')]=(f.GetField('name'),f.GetField('town'),f.GetGeometryRef().Clone())
def proj(lon,lat,precision):
 l,p,q=map(math.radians,(lon-120.97,lat,-23.60));a,b,c=math.cos(l)*math.cos(p),math.sin(l)*math.cos(p),math.sin(p)
 return round(275+10000*math.atan2(b,a*math.cos(q)-c*math.sin(q)),precision),round(300-10000*math.atanh(c*math.cos(q)+a*math.sin(q)),precision)
def render(g,precision):
 out=ogr.Geometry(ogr.wkbMultiPolygon);parts=[]
 for p in ([g] if g.GetGeometryName()=='POLYGON' else list(g)):
  poly=ogr.Geometry(ogr.wkbPolygon)
  for rr in p:
   pts=[proj(x,y,precision) for x,y,*_ in rr.GetPoints()];assert len(set(pts))>=3
   r=ogr.Geometry(ogr.wkbLinearRing)
   for a,b in pts:r.AddPoint_2D(a,b)
   poly.AddGeometry(r);v=[x for i,x in enumerate(pts) if not i or x!=pts[i-1]];parts.append('M'+'L'.join(f'{a},{b}' for a,b in v)+'Z')
  out.AddGeometry(poly)
 return out,''.join(parts)
rows=json.loads(prior.read_text());assert len(rows)==586
proof=[]
for code in ['10007210011','10007250012']:
 name,town,g=allg[code];u=unit[code];assert u['townCode']==town and U.normalize('NFKC',name)==u['nameOfficial'] and g.IsValid() and not g.IsEmpty()
 x0,x1,y0,y1=g.GetEnvelope();near=[]
 for k,(n,t,h) in allg.items():
  if k==code:continue
  a,b,c,d=h.GetEnvelope()
  if b<x0 or a>x1 or d<y0 or c>y1:continue
  assert h.IsValid(),(code,k)
  overlap=g.Intersection(h).GetArea();near.append([k,overlap]);assert overlap<1e-14,(code,k,overlap)
 old,_=render(g,2);four,_=render(g,4);fix,path=render(g,6);precise,_=render(g,8)
 assert fix.IsValid() and precise.IsValid() and abs(fix.GetArea()-precise.GetArea())/precise.GetArea()<1e-5
 x0,x1,y0,y1=fix.GetEnvelope();pt=lambda p:[round(x,4) for x in p.GetPoint()[:2]]
 rows.append(dict(id=code,county=u['county'],name=u['name'],nameOfficial=u['nameOfficial'],town=u['town'],townId=town,scope=u['town']+u['name'],d=path,box=[x0,y0,x1,y1],center=pt(fix.Centroid()),labelAnchor=pt(fix.PointOnSurface())))
 proof.append(dict(code=code,rawName=name,canonicalName=u['nameOfficial'],nameNormalization='Unicode compatibility identity only' if name!=u['nameOfficial'] else 'exact',rawValid=True,sourceArea=g.GetArea(),neighbors=near,rounded2Valid=old.IsValid(),rounded4Valid=four.IsValid(),rounded4Area=four.GetArea(),rounded6Valid=fix.IsValid(),rounded6Area=fix.GetArea(),rounded8Area=precise.GetArea(),existingVerticesUnchanged=True))
out.write_text(json.dumps(sorted(rows,key=lambda x:x['id']),ensure_ascii=False,separators=(',',':'))+'\n')
p=dict(sourceURL='https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/107/villages/10007.json',sourceSHA256=sha(src),priorSHA256=sha(prior),renderSHA256=sha(out),date='2018-11-30',exactElectionDayBoundary=False,existingRowsUnchanged=586,additions=proof,held={'code':'10007010039','name':'南瑤里','reason':'raw atlas name 南瑶里; preserve pending source identity exact proof'})
Path('precision-proof.json').write_text(json.dumps(p,ensure_ascii=False,indent=2)+'\n');print(json.dumps(p,ensure_ascii=False)[:2000])
