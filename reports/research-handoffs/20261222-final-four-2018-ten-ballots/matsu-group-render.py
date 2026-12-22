from osgeo import ogr
from pathlib import Path
import math,json,hashlib
root=Path('../../main');src=Path('09007-atlas.json');prior=root/'assets/village-history/2018-11-30/09007.json'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();assert sha(src)=='8d258890d108a1146df27fe0b1410df8aa746de57895e76df6e90195159482b4'
assert sha(Path('2018-matsu-notice.html'))=='01a5b56cfc6813377a789d0d7e21078eddeb070aa7a77ec29f0d649a1bb2d1f8'
d=ogr.Open('TopoJSON:'+str(src));raw={f.GetField('id'):(f.GetField('town'),f.GetField('name'),f.GetGeometryRef().Clone()) for f in d.GetLayer()};assert len(raw)==22 and all(g.IsValid() for _,_,g in raw.values())
srcRows=json.load(open('../out-09007/council-regional.json'))['rows'];townRows=json.load(open('../out-09007/township-regional.json'))['rows'];assert [(x['townCode'],x['nameOfficial']) for x in srcRows]==[(x['townCode'],x['nameOfficial']) for x in townRows]
members={};allids=[]
for x in srcRows:
 hit=[]
 for n in x['nameOfficial'].split('、'):
  c=[k for k,(t,label,g) in raw.items() if t==x['townCode'] and label==n];assert len(c)==1;hit+=c
 members[x['id']]=hit;allids+=hit
assert len(allids)==len(set(allids))==22
for i,(_,(_,_,a)) in enumerate(raw.items()):
 for j,(_,(_,_,b)) in enumerate(raw.items()):
  if i<j:assert a.Intersection(b).GetArea()<1e-14
# Source notice groups from 2018-08-30 county election commission; only three explicit printed variants in same listed stations
notice=[['介壽村'],['復興村','福澳村'],['清水村','珠螺村'],['仁愛村','津沙村','馬祖村','四維村'],['塘岐村','后澳村','橋仔村'],['坂里村','白沙村','芹壁村'],['青帆村','田澳村','西坵村'],['大坪村','福正村'],['中柳村','樂華村']]
alias={'福澳村':'福沃村','后澳村':'后沃村','田澳村':'田沃村'}
for row,n in zip(srcRows,notice):assert set(row['nameOfficial'].split('、'))=={alias.get(v,v) for v in n}
mayor=json.load(open(root/'assets/village-elections/2018-mayor-regional/09007.json'));assert [(x['townCode'],x['nameOfficial']) for x in mayor['units']]==[(x['townCode'],x['nameOfficial']) for x in srcRows]
old=json.load(open(prior));assert len(old)==1
def proj(lon,lat,prec):
 l,t,q=map(math.radians,(lon-120.22,lat,-26.16));a,b,c=math.cos(l)*math.cos(t),math.sin(l)*math.cos(t),math.sin(t)
 return round(80+10000*math.atan2(b,a*math.cos(q)-c*math.sin(q)),prec),round(80-10000*math.atanh(c*math.cos(q)+a*math.sin(q)),prec)
def render(g,p):
 out=ogr.Geometry(ogr.wkbMultiPolygon);paths=[]
 for poly in ([g] if g.GetGeometryName()=='POLYGON' else list(g)):
  s=ogr.Geometry(ogr.wkbPolygon)
  for ring in poly:
   pts=[proj(x,y,p) for x,y,*_ in ring.GetPoints()];assert len(set(pts))>=3
   rr=ogr.Geometry(ogr.wkbLinearRing)
   for x,y in pts:rr.AddPoint_2D(x,y)
   s.AddGeometry(rr);pair=[x for i,x in enumerate(pts) if not i or x!=pts[i-1]];paths.append('M'+'L'.join(f'{x},{y}' for x,y in pair)+'Z')
  out.AddGeometry(s)
 return out,''.join(paths)
# Name display follows already released mayor combined-unit labels, not a standalone vote or inferred allocation.
namesByTownMember={}
for u in mayor['units']:
 for n0,n1 in zip(u['nameOfficial'].split('、'),u['name'].split('、')):namesByTownMember[u['townCode'],n0]=(u['town'],n1)
rows=[];checks=[];projected={}
for code,(t,n,g) in raw.items():
 town,name=namesByTownMember[t,n];s,path=render(g,6);h,_=render(g,8);assert s.IsValid() and h.IsValid() and abs(s.GetArea()-h.GetArea())/h.GetArea()<1e-5
 x0,x1,y0,y1=s.GetEnvelope();pt=lambda p:[round(v,4) for v in p.GetPoint()[:2]];rows.append(dict(id=code,county='连江县',name=name,nameOfficial=n,town=town,townId=t,scope=town+name,d=path,box=[x0,y0,x1,y1],center=pt(s.Centroid()),labelAnchor=pt(s.PointOnSurface())));checks.append([code,s.GetArea(),h.GetArea()]);projected[code]=s
assert len(rows)==22
for i,(k,a) in enumerate(projected.items()):
 for j,(l,b) in enumerate(projected.items()):
  if i<j:assert a.Intersection(b).GetArea()<1e-8,(k,l,a.Intersection(b).GetArea())
out=Path('09007-group-reference.json');out.write_text(json.dumps(sorted(rows,key=lambda x:x['id']),ensure_ascii=False,separators=(',',':'))+'\n')
proof={'sourceSHA256':sha(src),'noticeSHA256':sha(Path('2018-matsu-notice.html')),'noticeURL':'https://www.matsu-news.gov.tw/news/article/6890','noticeDate':'2018-08-30','referenceDate':'2018-11-30','exactElectionDayBoundary':False,'priorRenderSha256':sha(prior),'renderSHA256':sha(out),'groups':members,'noticeGroups':notice,'aliasOnlyInNotice':alias,'all22RawValid':True,'all231RawPairsZeroAreaOverlap':True,'all231ProjectedPairsAreaOverlapBelow1e8':True,'projectionPrecision':6,'priorSingleReferenceReprojectedFromSameRaw':True,'projectedChecks':checks,'noVoteSplit':True}
Path('matsu-group-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n');print(out,sha(out),len(rows),len(members),len(checks))
