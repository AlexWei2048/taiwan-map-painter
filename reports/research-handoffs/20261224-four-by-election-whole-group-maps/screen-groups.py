import json,re,math,hashlib
from pathlib import Path
from shapely.geometry import Polygon,MultiPolygon
from shapely.ops import transform,unary_union
from shapely.strtree import STRtree
from pyproj import Transformer
load=lambda p:json.load(open(p))
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
cases=load('cases.json')['cases']
allmembers={'春日鄉各村':'春日村 古華村 士文村 七佳村 歸崇村 力里村'.split(),'獅子鄉各村':'楓林村 丹路村 草埔村 內文村 竹坑村 獅子村 內獅村 南世村'.split()}
spec=[('2009-nantou-d1','10008','10012'),('2015-miaoli-d2','10005','10309'),('2015-pingtung-d3','10013','10309'),('2010-hualien','10015','10012')]
def pr(x,y):
 l,p,d=map(math.radians,(x-120.97,y,-23.60));xx,yy,z=math.cos(l)*math.cos(p),math.sin(l)*math.cos(p),math.sin(p)
 return 275+10000*math.atan2(yy,xx*math.cos(d)-z*math.sin(d)),300-10000*math.atanh(z*math.cos(d)+xx*math.sin(d))
def decode(t,geo):
 s=t['transform']['scale'];tr=t['transform']['translate'];arcs=[]
 for a in t['arcs']:
  x=y=0;pts=[]
  for u,v in a:x+=u;y+=v;pts.append((x*s[0]+tr[0],y*s[1]+tr[1]))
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
 return [poly(geo['arcs'])] if geo['type']=='Polygon' else [poly(x) for x in geo['arcs']]
def val(r):return r['ballotVotes']+[r[k] for k in ('valid','invalid','ballots','electorate')]
def sumrows(rs):return list(map(sum,zip(*map(val,rs))))
def formalval(r):return r['ballotVotes']+[r['turnout'][k] for k in ('valid','invalid','ballots','electorate')]
proof={}
for (cid,c),(f,code,v) in zip(cases.items(),spec):
 a=load('archive-'+f+'.json');data=load(f+'.json');raw=load('raw-'+code+'.json');towns={x['properties']['name']:x['properties']['id'] for x in next(iter(load('towns-'+v+'.json')['objects'].values()))['geometries'] if x['properties']['county']==code}
 assert sha('archive-'+f+'.json')==c['archiveSHA256'] and sha('form8-'+f+'-legislative.pdf')==c['form8SHA256']
 assert a['ballotOrder']==c['ballotOrder']==data['ballotOrder']
 rawg=raw['objects'][code]['geometries'];meta=[x['properties'] for x in rawg];polys=[]
 for x in rawg:
  ps=decode(raw,x);polys.append(ps[0] if len(ps)==1 else MultiPolygon(ps))
 from shapely import make_valid
 metric=Transformer.from_crs('EPSG:4326','EPSG:3826',always_xy=True).transform
 metricpolys=[transform(metric,x) for x in polys]
 idx=STRtree(metricpolys)
 selected=set();coveredstations=set();out=[];held=[]
 for grp in c['groups']:
  name=grp['printedGroup'];town=grp['town'];names=allmembers.get(name,re.split('[、 ]+',name))
  related=[r for r in a['rows'] if r['townAsPrinted']==town and (r['station'] in grp['stations'] or any(n in r['villageLabelAsPrinted'] for n in names))]
  orig=[r for r in related if r['station'] in grp['stations']]
  assert sumrows(orig)==formalval(grp)
  for r in related:
   assert sum(r['ballotVotes'])==r['valid'] and r['valid']+r['invalid']==r['ballots']<=r['electorate']
  assert not set(r['station'] for r in related)&coveredstations
  coveredstations.update(r['station'] for r in related)
  for u in data['units']:
   assert not (u['townNameAsPrinted']==town and u['villageNameAsPrinted'] in names)
   assert not set(x['id'] for x in u['originalRowReferences'])&set(r['station'] for r in related)
  members=[]
  for n in names:
   match=[i for i,x in enumerate(meta) if x['name']==n and x['town']==towns[town]]
   assert len(match)==1,(town,n,match);members+=match
  assert not selected.intersection(members);selected.update(members)
  if name in allmembers:assert set(members)=={i for i,x in enumerate(meta) if x['town']==towns[town]}
  row={'town':town,'printedGroup':name,'members':names,'stations':[r['station'] for r in related],'originalGroupStations':grp['stations'],'sourceRows':related,'derivedWholeGroup':len(related)>len(orig),'wholeGroupTotals':sumrows(related),'mapCodes':[meta[i]['id'] for i in members]}
  bad=[meta[i]['id'] for i in members if not polys[i].is_valid or not metricpolys[i].is_valid]
  collisions=[];invalid=[]
  for i in members:
   for j in idx.query(metricpolys[i],predicate='intersects') if metricpolys[i].is_valid else []:
    if j==i:continue
    if not metricpolys[j].is_valid:invalid.append(meta[j]['id']);continue
    if metricpolys[i].intersection(metricpolys[j]).area>0.0001:collisions.append([meta[i]['id'],meta[j]['id']])
  if bad or collisions or invalid:
   row.update(invalid=bad,overlaps=collisions,invalidNeighbors=invalid);held.append(row);continue
  u=unary_union([polys[i] for i in members])
  assert u.is_valid and not u.is_empty
  # union projection full precision to preserve shape; different from certified legal boundary
  def ring(r):return [(round(pr(x,y)[0],8),round(pr(x,y)[1],8)) for x,y in r.coords]
  def proj(p):return Polygon(ring(p.exterior),[ring(x) for x in p.interiors])
  render=proj(u) if u.geom_type=='Polygon' else MultiPolygon([proj(p) for p in u.geoms])
  if not render.is_valid:
   row['renderInvalid']=True;held.append(row);continue
  row['referenceAreaM2']=sum(metricpolys[i].area for i in members);row['renderBox']=list(render.bounds)
  def path(r):return 'M'+'L'.join(f'{x:.8f},{y:.8f}' for x,y in list(r.coords)[:-1])+'Z'
  rps=[render] if render.geom_type=='Polygon' else list(render.geoms)
  anchor=render.representative_point()
  row['render']={'d':''.join(path(p.exterior)+''.join(path(r) for r in p.interiors) for p in rps),'box':list(render.bounds),'center':[render.centroid.x,render.centroid.y],'labelAnchor':[anchor.x,anchor.y]}
  out.append(row)
 # all original stations in held towns must be accounted in exact aggregate + already formal single rows.
 for town in {r['town'] for r in c['groups']}:
  form=[u for u in data['units'] if u['townNameAsPrinted']==town];covered={x['id'] for u in form for x in u['originalRowReferences']}|{z for r in out+held if r['town']==town for z in r['stations']};expected={r['station'] for r in a['rows'] if r['townAsPrinted']==town};assert covered==expected,(town,covered^expected)
 proof[cid]={'geometryVersion':v,'electionDayLegalBoundary':False,'sourceGeometryUrl':f'https://raw.githubusercontent.com/Kaz9487/tw-election-atlas/a97be58c2256a15334bcc0c9357bba76489f880e/web/public/data/geo/{v}/villages/{code}.json','sourceGeometrySHA256':sha('raw-'+code+'.json'),'townsSHA256':sha('towns-'+v+'.json'),'formalSinglesSHA256':sha(f+'.json'),'formalSourceArchiveSHA256':sha('archive-'+f+'.json'),'officialForm8SHA256':c['form8SHA256'],'officialForm8Url':c['form8'],'form8RowsReviewed':True,'accepted':out,'held':held}
 print(cid,[(x['printedGroup'],x['wholeGroupTotals'],len(x['members'])) for x in out], 'held',[(x['printedGroup'],x.get('invalid'),x.get('overlaps'),x.get('invalidNeighbors'),x.get('renderInvalid')) for x in held])
Path('whole-group-reference-proof.json').write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
