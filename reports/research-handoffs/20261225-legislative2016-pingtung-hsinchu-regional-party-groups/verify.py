"""Verify exact original CEC rows, same-day names and pinned historical GIS whole unions."""
import argparse,hashlib,urllib.request,csv,io,math
import json,ctypes as c,re,functools,collections
from pathlib import Path
G=c.CDLL('libgeos_c.so.1');G.initGEOS(None,None)
def fn(n,rt,at):
 f=getattr(G,n);f.restype=rt;f.argtypes=at;return f
V=c.c_void_p;rd=fn('GEOSGeomFromWKT',V,[c.c_char_p]);area=fn('GEOSArea',c.c_int,[V,c.POINTER(c.c_double)]);inter=fn('GEOSIntersection',V,[V,V]);diff=fn('GEOSSymDifference',V,[V,V]);union=fn('GEOSUnion',V,[V,V]);valid=fn('GEOSisValid',c.c_int,[V])
def A(x):
 if not x:return -1
 z=c.c_double();assert area(x,c.byref(z));return z.value
def svg(f):
 rings=[]
 for p in f['d'].split('M')[1:]:
  pts=[f'{x} {y}'for x,y in re.findall(r'([\d.-]+),([\d.-]+)',p)];pts.append(pts[0])if pts[-1]!=pts[0]else None
  if len(pts)<4:return None
  rings.append('(('+','.join(pts)+'))')
 return rd(('MULTIPOLYGON ('+','.join(rings)+')').encode())
def boxover(a,b):
 return a[2]>=b[0]and b[2]>=a[0]and a[3]>=b[1]and b[3]>=a[1]

H=Path(__file__).resolve().parent;ROOT=H.parents[2];P=json.loads((H/'proof.json').read_bytes())
parser=argparse.ArgumentParser();parser.add_argument('--source-dir',type=Path);o=parser.parse_args()
def src(name,url,sha):
 b=(o.source_dir/name).read_bytes()if o.source_dir else urllib.request.urlopen(url,timeout=120).read()
 assert hashlib.sha256(b).hexdigest()==sha,name;return b
def local(path,sha=None):
 b=(ROOT/path).read_bytes()
 if sha:assert hashlib.sha256(b).hexdigest()==sha,path
 return json.loads(b)
D={f['sourceFile']:json.loads(src(f['sourceFile'],f['url'],f['sha256']))for f in P['sourceFiles']}
e=P['sameDayBase'];base=list(csv.reader(io.StringIO(src('same-day-base.csv',e['url'],e['sha256']).decode('utf-8-sig'))))
B={tuple(r[:5]):r[5]for r in base if len(r)>5 and r[:2]in [['10','013'],['10','018']]}
C={}
for source in P['archiveSources']:
 b=src(source['sourceFile'],source['url'],source['sha256'])
 T={}
 for r in csv.reader(io.StringIO(b.decode('utf-8-sig'))):
  if r[5]=='0'and r[0]=='10'and r[1]in ['013','018']:T.setdefault(tuple(r[:5]),[]).append(r)
 C[source['sourceFile']]=T
for f in P['ris']['sources']:
 d={r[0]:r[2]for r in csv.reader(io.StringIO(src(f['name'],f['url'],f['sha256']).decode('utf-8-sig')))if len(r)>2}
 for v in P['views'].values():
  for group in v['groups']:
   for id,name in zip(group['memberIds'],group['memberNames']):
    assert d[id]==name,(f['name'],id,name,d.get(id))
tot=[0,0,0,0]
for k,rows in P['cases'].items():
 ballot,co=k.split('-')
 s=local('assets/village-elections/2016-legislative-'+ballot+'/'+co+'.json');nums={c['id']:int(c['number'])for c in s['candidates']};U={u['id']:u for u in s['units']}
 for row in rows:
  u=U[row['id']];assert all(u[z]==v for z,v in row.items()if z!='shapeId');assert u['unitType']=='combined'and u['sourceCode']is None
  code=u['originalReportingCode'];basekey=(co[:2],co[2:],'00',u['townCode'][-3:],code);assert B[basekey]==u['nameOfficial']
  if ballot=='regional':
   T=D['L1-'+co+'-tickets.json'];S=D['L1-'+co+'-profiles.json'];key='_'.join((co[:2],co[2:],u['districtCode'],u['townCode'][-3:],'0000'))
   v=[r for r in T[key]if r['li_code']==code];p=[r for r in S[key]if r['li_code']==code];assert len(p)==1 and all(r['area_name']==u['nameOfficial']for r in v+p)
   assert sorted((r['cand_no'],r['ticket_num'])for r in v)==sorted((nums[i],n)for i,n in u['votes'])
   assert [p[0][z]for z in ('votable_population','vote_ticket','valid_ticket','invalid_ticket')]==[u['statistics'][z]for z in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]
  else:
   key=(co[:2],co[2:],u['districtCode'],u['townCode'][-3:],code)
   v=C['elctks_T4.csv'][key];p=C['elprof_T4.csv'][key];assert len(p)==1
   assert sorted((int(r[6]),int(r[7]))for r in v)==sorted((nums[i],n)for i,n in u['votes'])
   assert [int(p[0][i])for i in [9,8,6,7]]==[u['statistics'][z]for z in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]
  for n in u['nameOfficial'].split('、'):assert sum(x['townCode']==u['townCode']and n in x['nameOfficial'].split('、')for x in s['units'])==1
  assert not any(id in s['historicalReferenceScope']['unitCodes'].values()for id in next(g['memberIds']for g in P['views'][co]['groups']if g['id']==row['shapeId']))
  tot[0]+=1;tot[1]+=len(v);tot[2]+=4;tot[3]+=bool(u['statistics']['valid_votes'])
assert tot==[24,248,96,24]
for h in P['held']:
 s=local('assets/village-elections/2016-legislative-'+h['ballot']+'/'+h['co']+'.json');u=next(x for x in s['units']if x['id']==h['id'])
 assert any(sum(x['townCode']==u['townCode']and m in x['nameOfficial'].split('、')for x in s['units'])>1 for m in u['nameOfficial'].split('、'))
for co,v in P['views'].items():
 old=local(v['oldFile'],v['oldSHA256']);view=local(v['file'],v['sha256']);assert len(old)==v['oldFeatures']and len(view)==v['newFeatures'];groups=[g for g in view if g.get('wholeGroupOnly')];assert groups==v['shapes']
 ids={x for g in groups for x in g['memberIds']};assert ids==set(v['removedIds']);assert [x for x in view if not x.get('wholeGroupOnly')]==[x for x in old if x['id']not in ids]
 t=json.loads(src(co+'-raw.json',v['rawURL'],v['rawSHA256']));scale,translate=t['transform']['scale'],t['transform']['translate']
 def arc(k):
  x=y=0;out=[]
  for dx,dy in t['arcs'][k if k>=0 else ~k]:
   x+=dx;y+=dy;lon,lat=x*scale[0]+translate[0],y*scale[1]+translate[1];l,a,q=map(math.radians,(lon-120.97,lat,-23.60));X,Y,Z=math.cos(l)*math.cos(a),math.sin(l)*math.cos(a),math.sin(a)
   out.append((round(275+10000*math.atan2(Y,X*math.cos(q)-Z*math.sin(q)),2),round(300-10000*math.atanh(Z*math.cos(q)+X*math.sin(q)),2)))
  return out if k>=0 else out[::-1]
 def ring(ks):return [p for i,k in enumerate(ks)for p in arc(k)[bool(i):]]
 def rawgeom(f):
  pol=[f['arcs']]if f['type']=='Polygon'else f['arcs']
  return rd(('MULTIPOLYGON ('+','.join('('+','.join('('+','.join(f'{x} {y}'for x,y in ring(r))+')'for r in p)+')'for p in pol)+')').encode())
 raw={x['properties']['id']:x for x in t['objects'][co]['geometries']};assert len(raw)==v['rawFeatures'] and set(raw)-{x['id'] for x in old}==set(v['rawExcludedIds']) and not ({x['id'] for x in old}-set(raw))
 geo={x['id']:(x,svg(x))for x in old}
 for id in ids:
  x,g=geo[id];r=raw[id];assert r['properties']['name']==x['nameOfficial']and r['properties']['town']==x['townId']
  a=rawgeom(r);assert valid(a)and valid(g)and A(diff(a,g))<1e-8
 for x in groups:
  gs=[geo[k][1]for k in x['memberIds']];u=functools.reduce(union,gs);y=functools.reduce(diff,[svg(dict(d='M'+r))for r in x['d'].split('M')[1:]])
  assert valid(u)and valid(y)and A(diff(u,y))<1e-8 and abs(sum(A(g)for g in gs)-A(u))<1e-8
  assert x['wholeGroupOnly']and not x['exactElectionDayBoundary']
  for id,(f,g) in geo.items():
   if id in x['memberIds']or not boxover(x['box'],f['box']):continue
   assert valid(g)and A(inter(y,g))<1e-8
print('4 direct regional CEC originals, 2 pinned CEC party original archive members and same-day original base; 24 whole group refs, 248 existing votes, 96 statistics, all positive; four official RIS rosters, two raw historical GIS; 26 exact members, 12 valid zero-overlap unions; two Hsinchu overlapping rows held.')
