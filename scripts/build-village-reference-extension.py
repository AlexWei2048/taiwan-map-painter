"""Pass the pinned twVillage1982.topo.json path. Python 3.10+, Shapely 2."""
from pathlib import Path
import hashlib,json
from collections import Counter
from shapely import Polygon,union_all
root=Path(__file__).resolve().parents[1]
read=lambda p:json.loads((root/p).read_bytes())
sha=lambda path:hashlib.sha256((root/path).read_bytes()).hexdigest()
def shard(key):return 'assets/village-elections/'+key[:-6]+'/'+key[-5:]+'.json'
def geometry(d):
 p=Polygon()
 for ring in d.split('M')[1:]:
  p=p.symmetric_difference(Polygon([tuple(map(float,pair.split(','))) for pair in ring.strip(' Z').split('L')]))
 assert p.is_valid and p.area>0
 return p
def svg(p):
 return ''.join('M'+'L'.join(f'{x},{y}' for x,y in ring.coords)+'Z' for poly in ([p] if p.geom_type=='Polygon' else p.geoms) for ring in [poly.exterior,*poly.interiors])
def write(path,x):
 (root/path).write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
# Use the historical Institute of Transportation mirror for the whole of An-Nan.
# Same projection as the 2006 Chiayi proof. Input is pinned below, no execution of external code.
import math,sys
url='https://raw.githubusercontent.com/g0v/twgeojson/85212c5cff73b706730e624024120b134c15f861/json/twVillage1982.topo.json'
source=Path(sys.argv[1])
assert sha(source)=='905f82136350864978c17edde3eb495aa96eefc748d236e8be93e3ac4f794d64'
a=read(source)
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

annan={}
for r in a['objects']['layer1']['geometries']:
 prop=r['properties']
 if prop['COUNTYNAME']!='台南市' or prop['TOWNNAME']!='安南區':continue
 assert r['type']=='Polygon'
 path=[ring(ar) for ar in r['arcs']]
 geo=Polygon(path[0],path[1:]);assert geo.is_valid and geo.area>0
 name=prop['VILLAGENAM']
 assert name not in annan
 annan[name]=(prop['VILLAGEID'],geo)
assert len(annan)==51

# target selections are independent of any generated reports
chiayi=['1992-legislative','1993-mayor','1994-governor','1994-provincial-council','1995-legislative','1996-president','1996-national-assembly','1997-mayor','1998-legislative','1998-council','2000-president','2001-legislative','2001-mayor','2002-council','2004-legislative','2005-mayor','2005-council']
targets={
 '10020':[k+'-regional' for k in chiayi]+['2005-national-assembly-party','2008-legislative-plains','2008-legislative-mountain'],
 '10019':['1993-mayor-regional','1997-mayor-regional','2001-mayor-regional','2002-council-regional','2002-council-plains'],
 '10017':['1997-mayor-regional','2001-mayor-regional','2002-council-regional','2002-council-plains'],
 '10003':['1993-mayor-regional','2002-council-regional','2004-president-regional'],
 '10018':['1993-mayor-regional','2002-council-regional','2004-president-regional'],
 '10021':['1993-mayor-regional','2002-council-regional']+[k[:-6] for k in read('assets/reverse-split-references.json')['cases'] if k.endswith('-10021')],
 '09020':['1993-mayor-regional']
}
# Only these two source-only identifiers have unambiguous parent rows in both independent returns.
alias={'source:1992:ec3c8e41924c03':('東區','10020010'),'source:1993:f4d4dac844457b912515':('烈嶼鄉','09020050')}
def townid(code,t):
 if code in alias:
  assert t==alias[code][0]
  return alias[code][1]
 return code.removeprefix('source:')
packs={c:'assets/'+n+'.json' for c,n in [('10020','chiayi-pre2010-reference'),('10019','taichung-1996-archive-reference'),('split','reverse-split-references')]}
index={};counts=Counter()
for co,datasets in targets.items():
 refs={};features={};cases={};sources={};extra={}
 def load(p):
  sources[p]=sha(p)
  return read(p)
 if co=='10020':
  proof=load('reports/research-handoffs/20261223-2004-chiayi-stable-reference/proof.json')
  raw=load('assets/by-election-village-reference/chiayi-pre201002/10020.json')
  assert len(raw)==106 and sha('assets/by-election-village-reference/chiayi-pre201002/10020.json')==proof['sourcePins']['map06']['sha256']
  features={f['id']:dict(parts=[f['id']],d=f['d'],printedName=f['nameOfficial']) for f in raw}
  refs={(v['townCode'],v['townOfficial'],v['nameOfficial']):v['mapId'] for v in proof['matches'].values()}
  assert len(refs)==100
 elif co in ('10019','10003','10018','10017'):
  q=load(packs.get(co,packs['split']))
  # Independently linked prior returns, not just a text lookup in today's base map.
  for key,spec in q['cases'].items():
   if key[-5:]!=co:continue
   for _,code,t,n,ty,k,lv in spec['links']:
    if ty!='village' or lv!='village':continue
    v=(townid(code,t),t,n)
    assert refs.setdefault(v,k)==k
  features=q['geos']
 if co=='10021':
  sources[url]=sha(source)
  splitProof=load('reports/research-handoffs/20261224-annan-split-correction/proof.json')
  assert [(x['name'],x['parent']) for x in splitProof['authority']]==[('國安里','海佃里'),('安富里','溪東里'),('大安里','理想里')]
 if co not in ('10019','10020','10021'):
  raw=load('assets/village-history/2011-01-01/'+co+'-2008-reference.json')
 for ds in datasets:
  k=ds+'-'+co;s=load(shard(k));d=s['electionDate']
  assert s['countyCode']==co and s['nature']=='regular' and ds==f"{s['year']}-{s['office']}-{s['ballot']}"
  rows=s['units']; links=[];geometries=[];used=set()
  bytown={}
  for u in rows:
   code=townid(u['townCode'],u['townOfficial'])
   bytown.setdefault(code,[]).append(u)
  for code,units in bytown.items():
   if co=='10020' and s['year']==2008:
    # Two whole-district returns. Never allocate any votes to the empty placeholders.
    group=[u for u in units if u['nameOfficial']==u['townOfficial']+'各里原住民']
    assert len(group)==1 and d=='2008-01-12' and len(units)=={'10020010':54,'10020020':56}[code]
    u=group[0];t=u['townOfficial'];n=u['nameOfficial']
    assert u['verification']=='source_and_parent_reconciled'
    assert all(not any(x['statistics'].values()) and all(v==0 for _,v in x['votes']) for x in units if x!=u)
    fs=[f for f in raw if f['townId']==code]
    assert all(f['town']==t for f in fs)
    assert {x['nameOfficial'] for x in units if x!=u}-{f['nameOfficial'] for f in fs}==({'建國里'} if t=='東區' else {'大業里'})
    assert len(fs)==len(units)-2 and all(f['nameOfficial'] in {x['nameOfficial'] for x in units} for f in fs)
    g=union_all([geometry(f['d']) for f in fs]);assert g.is_valid and abs(g.area-sum(geometry(f['d']).area for f in fs))<1e-7
    pt=g.representative_point();fk=code+'-aggregate'
    extra[fk]=[t,n,sorted(f['id'] for f in fs),svg(g),list(g.bounds),[pt.x,pt.y]]
    links.append([u['id'],code,fk]);geometries.append(g)
    continue
   if co=='10021':
    if code!='10021060':continue
    assert d<'2002-02-04'
    children={'理想里':['大安里']}
    if d<='1998-01-24':
     children['溪東里']=['安富里']
     children['海佃里']=['國安里']
    assert Counter(n for u in units for n in [u['nameOfficial']]+children.get(u['nameOfficial'],[]))==Counter(list(annan))
    for u in units:
     assert u['townOfficial']=='安南區' and u['unitType']=='village' and u['verification']=='source_and_parent_reconciled'
     name=u['nameOfficial'];rows0=[annan[x] for x in [name]+children.get(name,[])]
     ids=sorted(code+':IOT-'+q for q,_ in rows0);fk='+'.join(ids)
     g=union_all([p for _,p in rows0]);pt=g.representative_point()
     assert g.is_valid and abs(sum(p.area for _,p in rows0)-g.area)<1e-7
     if name in ('溪東里','海佃里','理想里') and len(rows0)>1:assert g.geom_type=='Polygon',name
     extra[fk]=[u['townOfficial'],name,ids,svg(g),list(g.bounds),[pt.x,pt.y]]
     geometries.append(g);links.append([u['id'],u['townCode'],fk])
    continue
   names=[u['nameOfficial'] for u in units]
   # Use whole-roster equivalence only for the listed towns; missing populations and codes stay missing.
   intact=(co=='09020' and code in ('09020010','09020030','09020050')) or (s['year']==2004 and code in ('10003030','10003100','10018020','10018030')) or (s['year']==2002 and code=='10018030')
   keelung=co=='10017' and s['year'] in (2001,2002)
   if intact or keelung:
    src={f['nameOfficial']:f for f in raw if f['townId']==code}
    # Before 2002-02-01 (and the later 2006-01-02 splits), after the 1998 splits.
    kids={'新豐里':['新富里'],'中和里':['和慶里'],'外寮里':['興寮里'],'鶯歌里':['鶯安里'],'孝深里':['孝德里','孝忠里'],'三民里':['壯觀里'],'堵南里':['長安里']} if keelung else {}
    if keelung:assert '1998-02-09'<d<'2002-02-01'
    assert Counter(n for v in names for n in [v]+kids.get(v,[]))==Counter(list(src)),(k,code)
   for u in units:
    t=u['townOfficial'];n=u['nameOfficial']
    assert u['verification']=='source_and_parent_reconciled' and u['countyCode']==co and u['county']==s['county']
    if u['unitType']!='village' or names.count(n)!=1:continue
    if intact or keelung:
     ff=[src[x] for x in [n]+kids.get(n,[])]
     assert all(f['townOfficial']==t and f['county']==s['county'] for f in ff)
     parts=sorted(f['id'] for f in ff)
     fk='+'.join(parts)
     g=union_all([geometry(f['d']) for f in ff])
     assert g.is_valid and abs(g.area-sum(geometry(f['d']).area for f in ff))<1e-7
     path=ff[0]['d'] if len(ff)==1 else svg(g)
    else:
     if co in ('10003','10018') and s['year']==2004:continue
     fk=refs.get((code,t,n))
     if not fk:continue
     f=features[fk];parts=f['parts'];path=f['d']
     if co=='10020':assert f['printedName']==n
     if co=='10019':assert f['printedTown']==t and (f['printedName']==n or n in f.get('acceptedNames',[]))
    assert code.startswith(co) and all(part.startswith(code) and part not in used for part in parts)
    used.update(parts);g=geometry(path);geometries.append(g)
    pt=g.representative_point()
    v=[t,n,parts,path,list(g.bounds),[pt.x,pt.y]]
    if fk in extra:
     assert extra[fk][:3]==v[:3] and geometry(extra[fk][3]).symmetric_difference(g).area<1e-9
    else:extra[fk]=v
    links.append([u['id'],u['townCode'],fk])
  assert links and len(set(x[0] for x in links))==len(links),k
  assert abs(sum(g.area for g in geometries)-union_all(geometries).area)<1e-7,k
  cases[k]=[d,len(rows),links];counts[co]+=len(links);index[k]=len(links)
 file='assets/village-history/partial-'+co+'.json'
 write(file,dict(county=co,sources=sources,geos=extra,cases=cases))
 print(co,len(cases),counts[co],len(extra),(root/file).stat().st_size,flush=True)
print(len(index),sum(counts.values()),index)
