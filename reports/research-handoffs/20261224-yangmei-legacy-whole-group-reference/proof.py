from pathlib import Path
from collections import Counter
from hashlib import sha256
from unicodedata import normalize
import json,re,math
from shapely.geometry import Polygon,MultiPolygon
from shapely.ops import unary_union,transform
from shapely.strtree import STRtree
from pyproj import Transformer
P=Path
H=lambda p:sha256(P(p).read_bytes()).hexdigest()
L=lambda p:json.loads(P(p).read_text())
N=lambda s:normalize('NFKC',s)
assert H('election.pdf')=='c5e1550eb18d6682a5ebfc2bbab2aece42719d075f31744b33069e6e16d0661e'
assert H('population.pdf')=='455e42d38188ce49b5226cdf2706823b18e5e0a5dd1c941565b256370d3b1574'
assert H('atlas.json')=='c652a60688c4a31959966678bbd4f637d97d2b583248eccb255724a77ff928c7'
split={'梅溪里':'瑞溪里','金溪里':'三民里','裕成里':'裕新里','富岡里':'富豐里','三湖里':'頭湖里','高山里':'高上里'}
old=L('2010-01-09-taoyuan-d2-legacy-label-groups.json')
sing=L('2010-01-09-taoyuan-d2-village-results.json')
assert old['contestId']==sing['contestId'] and old['ballotOrder']==sing['ballotOrder']
townform=[u for u in sing['units'] if u['townNameAsPrinted']=='楊梅鎮']
assert len(townform)==29
raw=L('atlas.json')
scale=raw['transform']['scale'];tr=raw['transform']['translate'];arcs=[]
for a in raw['arcs']:
 x=y=0;pts=[]
 for u,v in a:x+=u;y+=v;pts.append((x*scale[0]+tr[0],y*scale[1]+tr[1]))
 arcs.append(pts)
def ring(ls):
 out=[]
 for i in ls:
  a=arcs[i] if i>=0 else arcs[~i][::-1]
  assert not out or out[-1]==a[0]
  out+=a if not out else a[1:]
 assert out[0]==out[-1]
 return out
def poly(ls):return Polygon(ring(ls[0]),[ring(x) for x in ls[1:]])
def geom(g):
 return poly(g['arcs']) if g['type']=='Polygon' else MultiPolygon([poly(x) for x in g['arcs']])
def pr(x,y):
 l,p,d=map(math.radians,(x-120.97,y,-23.60));xx,yy,z=math.cos(l)*math.cos(p),math.cos(l)*math.sin(p),math.sin(p)
 return 275+10000*math.atan2(yy,xx*math.cos(d)-z*math.sin(d)),300-10000*math.atanh(z*math.cos(d)+xx*math.sin(d))
def svg(p):
 def path(r):return 'M'+'L'.join(f'{x:.8f},{y:.8f}' for x,y in list(r.coords)[:-1])+'Z'
 return path(p.exterior)+''.join(path(r) for r in p.interiors)
rawg=raw['objects']['68000']['geometries'];meta=[g['properties'] for g in rawg];polys=[geom(g) for g in rawg]
metric=Transformer.from_crs('EPSG:4326','EPSG:3826',always_xy=True).transform
metricpolys=[transform(metric,g) for g in polys];idx=STRtree(metricpolys)
names=[x['name'] for x in meta if x['town']=='68000040']
assert Counter(names)==Counter([u['villageNameAsPrinted'] for u in townform]+list(split)+list(split.values()))
scope=N(P('roster.txt').read_text()).splitlines()
votes=N(P('return.txt').read_text()).splitlines()
pop=N(P('population.txt').read_text()).splitlines()
out=[]; held=[]; seen=set()
for row in old['rows']:
 name=row['labelAsPrinted'];child=split[name]
 ids=[x['sourceRow'] for x in row['officialReferences']]
 assert not seen.intersection(ids);seen.update(ids)
 p=[x for x in pop if re.match(r'^\s*'+name+r'\s+\d+',x)];assert len(p)==1
 n=int(p[0].split()[1]);nn=[]
 assignment=[]
 source=[]
 for i in ids:
  matches=[l for l in scope if re.match(r'^\s*'+f'{i:04}'+r'\s',l)];assert len(matches)==1
  m=re.search(name+r'([\d,-]+)鄰\s*$',matches[0]);assert m,(name,matches)
  ns=[]
  for a in m[1].split(','):
   q=list(map(int,a.split('-')));ns+=list(range(q[0],q[-1]+1))
  nn+=ns;assignment.append({'station':i,'neighbors':ns,'line':matches[0].strip()})
  v=[l for l in votes if re.match(r'^\s*'+name+r'\s+'+str(i)+r'\s',l)];assert len(v)==1
  vals=list(map(int,v[0].replace(',','').split()[2:11]));assert len(vals)==9
  assert sum(vals[:3])==vals[3] and vals[3]+vals[4]==vals[5] and vals[5]+vals[6]==vals[7]
  e=int(v[0].replace(',','').split()[11]);assert vals[7]+vals[8]==e
  source.append({'station':i,'ballotVotes':vals[:3],'valid':vals[3],'invalid':vals[4],'ballots':vals[5],'electorate':e})
 assert sorted(nn)==list(range(1,n+1)),(name,n,nn)
 totals=[sum(v['ballotVotes'][j] for v in source) for j in range(3)]
 stats={k:sum(v[k] for v in source) for k in ('electorate','ballots','valid','invalid')}
 assert totals==row['ballotVotes'] and stats==row['turnout']
 assert not set(ids)&{x['id'] for u in townform for x in u['originalRowReferences']}
 members=[next(i for i,x in enumerate(meta) if x['town']=='68000040' and x['name']==name2) for name2 in (name,child)]
 bad=[];overlap=[];invalidNeighbors=[]
 for i in members:
  if not polys[i].is_valid or not metricpolys[i].is_valid:
   bad.append([meta[i],__import__('shapely').is_valid_reason(polys[i])]);continue
  for j in idx.query(metricpolys[i],predicate='intersects'):
   if i==j:continue
   if not metricpolys[j].is_valid:invalidNeighbors.append(meta[j]);continue
   if metricpolys[i].intersection(metricpolys[j]).area>=0.0001:overlap.append([meta[i],meta[j]])
 if bad or overlap or invalidNeighbors:
  held.append({'labelAsPrinted':name,'members':[[meta[i]['id'],meta[i]['name']] for i in members],'stations':ids,'neighborsAsOf200912':n,'assignment':assignment,'originalRows':source,'ballotVotes':totals,'turnout':stats,'invalid':bad,'invalidNeighbors':invalidNeighbors,'overlaps':overlap});continue
 u=unary_union([polys[i] for i in members]);assert u.is_valid and u.geom_type=='Polygon',(name,u.geom_type)
 def projring(r):return [tuple(round(v,8) for v in pr(x,y)) for x,y in r.coords]
 render=Polygon(projring(u.exterior),[projring(r) for r in u.interiors]);assert render.is_valid
 anchor=render.representative_point()
 out.append({'labelAsPrinted':name,'members':[[meta[i]['id'],meta[i]['name']] for i in members],'stations':ids,'neighborsAsOf200912':n,'assignment':assignment,'originalRows':source,'ballotVotes':totals,'turnout':stats,'render':{'d':svg(render),'box':list(render.bounds),'center':[render.centroid.x,render.centroid.y],'labelAnchor':[anchor.x,anchor.y]}})
assert seen|{x['id'] for u in townform for x in u['originalRowReferences']}==set(range(106,178))
assert len(seen)==16
proof={'status':'candidate-only; no election-day legal geometry assertion; no vote split','contestId':old['contestId'],'referenceVersion':'2011-12','electionDayLegalBoundary':False,'scopeBasis':'all pre-split neighborhoods proven by official December 2009 township population table and election-day published precinct roster; January 1 split from official town and household registry; same 2011 reference version','sources':{'officialElectionPDF':{'sha256':H('election.pdf'),'pages':[58,59,60,80,81]},'December2009PopulationPDF':{'sha256':H('population.pdf'),'pages':[25,26]},'referenceAtlas':{'sha256':H('atlas.json')},'formalLegacy':{'sha256':H('2010-01-09-taoyuan-d2-legacy-label-groups.json')},'formalSingles':{'sha256':H('2010-01-09-taoyuan-d2-village-results.json')}},'groups':out,'held':held}
proof['sources']={'officialElectionPDF': {'sha256': 'c5e1550eb18d6682a5ebfc2bbab2aece42719d075f31744b33069e6e16d0661e', 'pages': [58, 59, 60, 80, 81], 'url': 'https://web.cec.gov.tw/api/file/bf2ad3fb-c7b3-4f00-bba5-6d6019a6910b.pdf'}, 'December2009PopulationPDF': {'sha256': '455e42d38188ce49b5226cdf2706823b18e5e0a5dd1c941565b256370d3b1574', 'pages': [25, 26], 'url': 'https://ws.tycg.gov.tw/Download.ashx?n=OTTlubToh7M5OeW5tOS6uuWPo%2Be1seioiOihqC5wZGY%3D&u=LzAwMS9VcGxvYWQvMTU4L1JlbEZpbGUvMTU0MjkvMTA4NTI2MS85NOW5tOiHszk55bm05Lq65Y%2Bj57Wx6KiI6KGoLnBkZg%3D%3D'}, 'referenceAtlas': {'sha256': 'c652a60688c4a31959966678bbd4f637d97d2b583248eccb255724a77ff928c7', 'url': 'https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/10012/villages/68000.json'}, 'formalLegacy': {'sha256': 'b61529c12ef2195f224c23c02742e41d2456021aad0c2bbc000cc2d14935c25f', 'path': 'assets/historical-by-election-returns/2010-01-09-taoyuan-d2-legacy-label-groups.json'}, 'formalSingles': {'sha256': '724d5d3e626dfc6df05e2d72b0322d45e6e6c47664b326ae76db1959ea4464aa', 'path': 'assets/historical-by-election-returns/2010-01-09-taoyuan-d2-village-results.json'}, 'officialTownSplit': {'url': 'https://www.yangmei.tycg.gov.tw/cp.aspx?n=6741', 'effectiveDate': '2010-01-01', 'pairMap': {'梅溪里': '瑞溪里', '金溪里': '三民里', '裕成里': '裕新里', '富岡里': '富豐里', '三湖里': '頭湖里', '高山里': '高上里'}}, 'officialRegistryChronology': {'url': 'https://www.yangmei-hro.tycg.gov.tw/cp.aspx?n=12968', 'effectiveDate': '2010-01-01'}}
P('yangmei-proof.json').write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
print([(x['labelAsPrinted'],x['neighborsAsOf200912'],x['members'],x['turnout']) for x in out],len(seen));print('HELD',[(x['labelAsPrinted'],x['invalid'],x['invalidNeighbors'],x['overlaps']) for x in held])
