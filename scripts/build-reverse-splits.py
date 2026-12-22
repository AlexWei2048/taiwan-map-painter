"""Build partial historical reference overlays, never write election data. Requires Shapely 2."""
import json, hashlib
from pathlib import Path
from collections import Counter
from shapely import Polygon,union_all
root=Path(__file__).resolve().parents[1]
read=lambda p:json.loads((root/p).read_text())
base='assets/village-history/'
rules={
 '10003030':{'一心里':['田心里'],'仁武里':['仁文里'],'仁愛里':['仁和里'],'員林里':['光明里','三元里']},
 '10003100':{'金星里':['平安里','平南里'],'新富里':['新英里'],'宋屋里':['平興里'],'復旦里':['復興里']},
 '10018020':{'湳雅里':['湳中里','金雅里'],'曲溪里':['台溪里']},
 '10018030':{'頂埔里':['頂福里']},
 '10019060':{'西安里':['至善里'],'上石里':['上安里','上德里'],'逢甲里':['逢福里'],'何厝里':['何明里'],'何南里':['何成里'],'何德里':['何福里'],'福安里':['福和里','福中里','福恩里','福聯里','福瑞里','福林里','福雅里']},
 '10021060':{'溪東里':['國安里','安富里'],'理想里':['大安里']},
 '09007030':{},'09007040':{},
 '10017010':{'碧砂里':['新豐里','新富里']},
 '10017020':{'堵南里':['長安里']},
 '10017030':{'碇和里':['碇祥里']},
 '10017040':{},
 '10017050':{'中和里':['和慶里']},
 '10017060':{'新崙里':['武崙里'],'五福里':['長樂里'],'外寮里':['興寮里'],'鶯歌里':['鶯安里'],'三民里':['壯觀里']},
 '10017070':{'孝深里':['孝賢里','孝德里','孝忠里']},
 '10005110':{}
}
def geometry(d):
 g=Polygon()
 for r in d.split('M')[1:]:
  g=g.symmetric_difference(Polygon([tuple(map(float,v.split(','))) for v in r.strip(' Z').split('L')]))
 assert g.is_valid and g.area>0
 return g
def svg(p):
 rings=[]
 for part in ([p] if p.geom_type=='Polygon' else p.geoms):
  for r in [part.exterior,*part.interiors]:
   rings.append('M'+'L'.join(f'{x},{y}' for x,y in r.coords)+'Z')
 d=''.join(rings)
 assert geometry(d).symmetric_difference(p).area<1e-9
 return d
ACTIVE_CASES=set(['1996-president-regional-09007', '1996-president-regional-10003', '1996-president-regional-10018', '1996-president-regional-10019', '1996-president-regional-10021', '2000-president-regional-10019', '2000-president-regional-10021', '1997-mayor-regional-09007', '1997-mayor-regional-10003', '1997-mayor-regional-10018', '1997-mayor-regional-10021', '2001-mayor-regional-09007', '2001-mayor-regional-10021', '1998-legislative-regional-09007', '1998-legislative-regional-10019', '1998-legislative-regional-10021', '2001-legislative-regional-10019', '2001-legislative-regional-10021', '1995-legislative-regional-09007', '1995-legislative-regional-10003', '1995-legislative-regional-10018', '1995-legislative-regional-10019', '1995-legislative-regional-10021', '2002-township-regional-09007', '2005-township-regional-09007', '1994-governor-regional-10003', '1994-governor-regional-10018', '1994-governor-regional-10019', '1994-governor-regional-10021', '1996-national-assembly-regional-09007', '1996-national-assembly-regional-10003', '1996-national-assembly-regional-10018', '1996-national-assembly-regional-10019', '1996-national-assembly-regional-10021', '1998-township-regional-10003', '1994-provincial-council-regional-10003', '1994-provincial-council-regional-10018', '1994-provincial-council-regional-10019', '1994-provincial-council-regional-10021', '1992-legislative-regional-10003', '1992-legislative-regional-10018', '1992-legislative-regional-10019', '1992-legislative-regional-10021', '1998-council-regional-09007', '1998-council-regional-10003', '1998-council-regional-10017', '1998-council-regional-10018', '1998-council-regional-10019', '1998-council-regional-10021', '1998-council-plains-10003', '1998-council-plains-10005', '1998-council-plains-10017', '1998-council-mountain-10003'])
geos={};sources={};groups={};cases={};totals=Counter()
for tid,changes in rules.items():
 code=tid[:5]
 path=base+('2015-10-01/09007.json' if code=='09007' else f'2011-01-01/{code}-2008-reference.json')
 sources[path]=hashlib.sha256((root/path).read_bytes()).hexdigest()
 names={f['nameOfficial']:f for f in read(path) if f['townId']==tid}
 assert len(names)==dict(zip(rules,[27,46,44,24,39,49,5,2,26,20,13,29,24,25,20,9]))[tid]
 groups[tid]=names
for ds in read('assets/village-elections/manifest.json')['datasets']:
 for e in ds['counties']:
  code=e['code']
  if ds['id']+'-'+code not in ACTIVE_CASES:continue
  if ds['year']>2005 or code not in {t[:5] for t in rules} or (ds['ballot']!='regional' and ds['office']!='council'):continue
  if code in ('10017','10005') and ds['id'] not in ('1998-council-regional','1998-council-plains'):continue
  if code=='10005' and ds['ballot']!='plains':continue
  s=read(e['file'])
  if s.get('historicalReferenceScope',{}).get('unitCodes'):continue
  links=[]
  for tid,children in rules.items():
   if not tid.startswith(code):continue
   fs=groups[tid]
   units=[u for u in s['units'] if u['townCode'] in (tid,'source:'+tid)]
   if not units:continue
   if tid=='09007030' and ds['id']!='1998-legislative-regional':continue
   names={n for u in units for n in u['nameOfficial'].split('、')}
   if tid=='10021060':
    # The archive omits two villages in this district. Restrict to
    # explicitly documented parents, never fill the surrounding area.
    units=[u for u in units if u['nameOfficial']=='理想里' or (u['nameOfficial']=='溪東里' and '國安里' not in names and '安富里' not in names)]
   polygons=[];used=set()
   for u in units:
    assert u['verification']=='source_and_parent_reconciled' and u['countyCode']==code
    town=tid=='09007040'
    if town:assert len(units)==1 and u['nameOfficial'] in ('中柳村','中柳村、樂華村')
    name=u['nameOfficial']
    if tid=='10005110':name={'東  村':'東村','西  村':'西村'}.get(name,name)
    ns=list(fs) if town else [n for parent in name.split('、') for n in [parent,*children.get(parent,[])]]
    assert not (set(ns)&used),ns
    used.update(ns)
    parts=[fs[n] for n in ns]
    assert all(f['town']==u['town'] and f['county']==u['county'] for f in parts)
    polys=[geometry(f['d']) for f in parts];g=union_all(polys)
    assert g.is_valid and abs(g.area-sum(p.area for p in polys))<1e-7
    polygons.append(g)
    ids=sorted(f['id'] for f in parts)
    key='+'.join(ids);pt=g.representative_point()
    level='town' if town else 'combined' if u['unitType']=='combined' else 'village'
    if level=='village':assert u['unitType']=='village'
    geos[key]=dict(d=svg(g),box=list(g.bounds),center=[pt.x,pt.y],parts=ids)
    links.append([u['id'],u['townCode'],u['townOfficial'],u['nameOfficial'],u['unitType'],key,level])
    totals[level]+=1
   if tid!='10021060':assert sum(len(x[-2].split('+')) for x in links if x[1].endswith(tid))==len(fs),(tid,ds['id'])
   assert abs(sum(p.area for p in polygons)-union_all(polygons).area)<1e-7
  if links:cases[ds['id']+'-'+code]=dict(date=s['electionDate'],count=len(s['units']),links=links)
print(len(cases),len(geos),totals,Counter(k[-5:] for k in cases))
(root/'assets/reverse-split-references.json').write_text(json.dumps(dict(sources=sources,geos=geos,cases=cases),ensure_ascii=False,separators=(',',':'))+'\n')
