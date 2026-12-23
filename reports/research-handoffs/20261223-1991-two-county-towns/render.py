import json,hashlib,math
from osgeo import ogr,gdal
from collections import defaultdict
from pathlib import Path
gdal.UseExceptions()
def proj(lon,lat):
 l,a,q=map(math.radians,(lon-120.97,lat,-23.60));x,y,z=math.cos(l)*math.cos(a),math.sin(l)*math.cos(a),math.sin(a)
 return round(275+10000*math.atan2(y,x*math.cos(q)-z*math.sin(q)),8),round(300-10000*math.atanh(z*math.cos(q)+x*math.sin(q)),8)
def render(g):
 out=ogr.Geometry(ogr.wkbMultiPolygon);parts=[]
 for poly in ([g] if g.GetGeometryName()=='POLYGON' else list(g)):
  a=ogr.Geometry(ogr.wkbPolygon)
  for rr in poly:
   pts=[proj(x,y) for x,y,*_ in rr.GetPoints()]
   assert len(set(pts))>=3
   ring=ogr.Geometry(ogr.wkbLinearRing)
   for x,y in pts:ring.AddPoint_2D(x,y)
   a.AddGeometry(ring);v=[x for i,x in enumerate(pts) if not i or x!=pts[i-1]];parts.append('M'+'L'.join(f'{x},{y}' for x,y in v)+'Z')
  out.AddGeometry(a)
 return out,''.join(parts)
configs=[
 ('65000','臺北縣','taipei','d05e6c85821f6e8f7adfa1f170e5f4e5fad0a40b622b54147df977ea002ad21d',1,'板橋市 三重市 中和市 永和市 新莊市 新店市 樹林鎮 鶯歌鎮 三峽鎮 淡水鎮 汐止鎮 瑞芳鎮 土城鄉 蘆洲鄉 五股鄉 泰山鄉 林口鄉 深坑鄉 石碇鄉 坪林鄉 三芝鄉 石門鄉 八里鄉 平溪鄉 雙溪鄉 貢寮鄉 金山鄉 萬里鄉 烏來鄉'.split()),
 ('64000','高雄縣','kaohsiung','d2870865b34a18cf0a5108c95ace73ca72c27b381c532b79035156c69e4c6595',12,'鳳山市 林園鄉 大寮鄉 大樹鄉 大社鄉 仁武鄉 鳥松鄉 岡山鎮 橋頭鄉 燕巢鄉 田寮鄉 阿蓮鄉 路竹鄉 湖內鄉 茄萣鄉 永安鄉 彌陀鄉 梓官鄉 旗山鎮 美濃鎮 六龜鄉 甲仙鄉 杉林鄉 內門鄉 茂林鄉 桃源鄉 三民鄉'.split())
]
for id,county,key,sha,first,names in configs:
 src=Path('geo')/(id+'.json')
 assert hashlib.sha256(src.read_bytes()).hexdigest()==sha
 expected={id+str(i).zfill(2)+'0':name for i,name in enumerate(names,first)}
 raw=defaultdict(list);repairs={}
 ds=ogr.Open('TopoJSON:'+str(src));ly=ds.GetLayer()
 for f in ly:
  k=f.GetField('id');g=f.GetGeometryRef().Clone()
  if k[:8] not in expected:continue
  if not g.IsValid():
   assert k=='64000350015';h=g.MakeValid();ratio=abs(g.GetArea()-h.GetArea())/g.GetArea();assert h.IsValid() and ratio<.00002
   repairs[k]={'relativeAreaChange':ratio};g=h
  assert g.GetArea()>0;raw[k[:8]].append((k,g))
 assert set(raw)==set(expected)
 a=json.load(open('sources/history-expansion/national-assembly-'+key+'-1991-official.json'))
 sc=json.load(open('sources/history-expansion/national-assembly-1991-1996-regional-scope-crosswalk.json'))
 bytown={}
 for d in a['districts']:
  legal=next(r for r in sc['districts'] if r['county']==county and r['number']==d['number'])
  assert set(legal['official1991OriginalScope']['townNames'])=={t['town'] for t in d['towns']}
  for t in d['towns']:assert t['town'] not in bytown;bytown[t['town']]=d['number']
 assert set(expected.values())==set(bytown)
 out=[];gg={}
 for k,name in expected.items():
  members=raw[k];assert len({i for i,g in members})==len(members)
  u=members[0][1].Clone()
  for _,g in members[1:]:u=u.Union(g)
  assert u.IsValid() and u.GetArea()>0
  diff=sum(g.GetArea() for _,g in members)-u.GetArea()
  assert abs(diff)/u.GetArea()<.001,(k,diff)
  h,d=render(u);assert h.IsValid() and h.GetArea()>0,k
  x0,x1,y0,y1=h.GetEnvelope();point=lambda g:list(g.GetPoint()[:2])
  out.append(dict(id=k,county=county,townOfficial=name,districtNumber=bytown[name],memberIds=sorted(i for i,g in members),d=d,box=[x0,y0,x1,y1],center=point(h.Centroid()),labelAnchor=point(h.PointOnSurface()),historicalReferenceDate='2011-01-01',exactElectionDayBoundary=False));gg[k]=h
 for i,k in enumerate(gg):
  for j in list(gg)[i+1:]:
   ratio=gg[k].Intersection(gg[j]).GetArea()/min(gg[k].GetArea(),gg[j].GetArea())
   assert ratio<1e-7,(k,j,ratio)
 target=Path('assets/village-history/2011-01-01')/(id+'-former-county-1991-town-reference.json')
 target.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
 print(id, len(out), sum(len(x['memberIds']) for x in out),repairs,hashlib.sha256(target.read_bytes()).hexdigest())
