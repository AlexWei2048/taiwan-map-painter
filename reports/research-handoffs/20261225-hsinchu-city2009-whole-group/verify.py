"""Replay original CEC files, historic roster, source topology and Hsinchu City station 124 whole union."""
import argparse, ctypes as c, hashlib, io, json, math, re, functools, tarfile, urllib.request, zipfile
from pathlib import Path
H=Path(__file__).resolve().parent
ROOT=H.parents[2]
P=json.loads((H/'proof.json').read_text())
args=argparse.ArgumentParser()
args.add_argument('--archive-dir',type=Path,help='optional downloaded hash-pinned archive CSVs named <blob>.csv')
o=args.parse_args()
def sha(b):return hashlib.sha256(b).hexdigest()
def load(p):return json.loads(p.read_bytes())
members=dict(x for g in P['roster']['members']for x in g)
wholeRoster=None
with tarfile.open(ROOT/P['roster']['archive']) as t:
 for name,digest in P['roster']['snapshots'].items():
  b=t.extractfile(name).read();assert sha(b)==digest
  with zipfile.ZipFile(io.BytesIO(b))as z:
   d={}
   for l in z.read(z.namelist()[0]).splitlines():
    f=l.split(b',');code=f[0].decode('ascii',errors='ignore').strip()
    if code.startswith('10018020'):d[code]=f[2 if f[1]==code[:8].encode() else 1].decode('cp950').strip()
  assert len(d)==44 and all(d.get(k)==v for k,v in members.items())
  if wholeRoster is None:wholeRoster=d
  assert d==wholeRoster
S={}
for x in P['originalArchiveFiles']:
 b=(o.archive_dir/(x['blob']+'.csv')).read_bytes() if o.archive_dir else urllib.request.urlopen(x['url'],timeout=90).read()
 assert sha(b)==x['sha'] and len(b)==x['size']
 rows=[]
 for line in b.decode('utf-8-sig').splitlines():
  f=[v.strip('"').removeprefix("'") for v in line.split(',')]
  if len(f)>=5 and f[0]=='03' and f[1] in ('004','005','008','014','018'):rows.append(f)
 S[x['blob']]=rows
v=st=0
for rr in P['rawRowReplay']:
 path=rr['path'];d=load(ROOT/path);u=next(x for x in d['units']if x['id']==rr['id'])
 files=next(x['members']for x in d['provenance']if 'members'in x);F={r['file']:S[r['blob']]for r in files if r['file']!='elcand.csv'}
 parts=u['archiveReportingKey'].split(':');county=parts[0][2:];tc=parts[-2];code=parts[-1];area=parts[1]if len(parts)==4 else None
 match=lambda r:r[1]==county and r[3]==tc and r[4]==code and (area is None or r[2]==area)
 a=[r for r in F['elbase.csv']if match(r)];vv=[r for r in F['elctks.csv']if match(r)and r[5]in('0','0000')];stt=[r for r in F['elprof.csv']if match(r)and r[5]in('0','0000')]
 assert len(a)==len(stt)==1 and a[0][5]==u['nameOfficial']
 assert a[0]==rr['base'] and vv==rr['voteRows'] and stt[0]==rr['statisticsRow']
 assert sorted((int(r[6]),int(r[7]))for r in vv)==sorted((int(k.split(':')[-1]),v)for k,v in u['votes'])
 assert [int(stt[0][i])for i in (9,8,6,7)]==[u['statistics'][k]for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]
 v+=len(vv);st+=4
assert (v,st)==(123,128) and len(P['rawRowReplay'])==32
for held in P['held']:
 d=load(ROOT/held['path'])
 for r in held['memberRows']:
  u=next(x for x in d['units']if x['id']==r['id'])
  assert all(u[k]==v for k,v in r.items())
assert len(P['held'])==30
for key,rows in P['cases'].items():
 d=load(ROOT/('assets/village-elections/2009-'+key+'/10018.json'));assert len(d['units'])==119
 p=rows[0];u=next(x for x in d['units']if x['id']==p['id']);assert all(u[k]==v for k,v in p.items());assert u['statistics']['registered_voters']==(967 if key=='mayor-regional'else 960)
scope=P['contemporaryOfficialStationScope'];pdf=(ROOT/scope['file']).read_bytes();assert sha(pdf)==scope['sha256']
import subprocess
txt=subprocess.check_output(['pdftotext','-layout',str(ROOT/scope['file']),'-']).decode()
assert re.search(r'西門里\s*124\s+967\s+492\s+475\s+960\s+490\s+470\s*中央里',txt)
g=P['sourceGeometry'];raw=(H/'source-2011-10015.topo.json').read_bytes();assert sha(raw)==g['sha256']
t=json.loads(raw);scale,translate=t['transform']['scale'],t['transform']['translate']
old=(ROOT/g['existingRegularAsset']).read_bytes();new=(ROOT/g['newGeometryPath']).read_bytes()
assert sha(old)==g['existingRegularSHA256'] and sha(new)==g['newGeometrySHA256']
groups=json.loads(new);old=json.loads(old);assert len(old)==117 and len(groups)==1
def proj(lon,lat):
 l,a,q=map(math.radians,(lon-120.97,lat,-23.60));x,y,z=math.cos(l)*math.cos(a),math.sin(l)*math.cos(a),math.sin(a)
 return round(275+10000*math.atan2(y,x*math.cos(q)-z*math.sin(q)),6),round(300-10000*math.atanh(z*math.cos(q)+x*math.sin(q)),6)
def arc(i):
 x=y=0;out=[]
 for dx,dy in t['arcs'][i if i>=0 else ~i]:
  x+=dx;y+=dy;out.append(proj(x*scale[0]+translate[0],y*scale[1]+translate[1]))
 return out if i>=0 else out[::-1]
def ring(ids):return [p for i,j in enumerate(ids)for p in arc(j)[bool(i):]]
G=c.CDLL('libgeos_c.so.1');G.initGEOS(None,None)
def fn(n,rt,at):
 f=getattr(G,n);f.restype=rt;f.argtypes=at;return f
V=c.c_void_p
rd=fn('GEOSGeomFromWKT',V,[c.c_char_p]);area=fn('GEOSArea',c.c_int,[V,c.POINTER(c.c_double)]);inter=fn('GEOSIntersection',V,[V,V]);diff=fn('GEOSSymDifference',V,[V,V]);union=fn('GEOSUnion',V,[V,V]);valid=fn('GEOSisValid',c.c_int,[V])
def A(g):
 x=c.c_double();assert area(g,c.byref(x));return x.value
def rawgeom(f):
 pol=[f['arcs']]if f['type']=='Polygon'else f['arcs']
 return rd(('MULTIPOLYGON ('+','.join('('+','.join('('+','.join(f'{x} {y}'for x,y in ring(r))+')'for r in p)+')'for p in pol)+')').encode())
def svg(f):
 rings=[]
 for p in f['d'].split('M')[1:]:
  pts=[f'{x} {y}'for x,y in re.findall(r'([\d.-]+),([\d.-]+)',p)];pts.append(pts[0])if pts[-1]!=pts[0]else None;rings.append('(('+','.join(pts)+'))')
 return rd(('MULTIPOLYGON ('+','.join(rings)+')').encode())
geo={f['properties']['id']:f for f in t['objects']['10018']['geometries']}
for f in old:
 if f['townId']=='10018020':assert A(diff(rawgeom(geo[f['id']]),svg(f)))<1e-10
for group in groups:
 assert group['wholeGroupOnly']and not group['exactElectionDayBoundary']
 ids=group['memberIds'];assert len(ids)==2 and all(geo[i]['properties']['name']==members[i]for i in ids)
 x=functools.reduce(union,(rawgeom(geo[i])for i in ids));y=svg(group)
 assert valid(x)and valid(y)and A(diff(x,y))<1e-10
 for f in old+groups:
  if f['id']==group['id']:continue
  if f['box'][2]<group['box'][0]or group['box'][2]<f['box'][0]or f['box'][3]<group['box'][1]or group['box'][3]<f['box'][1]:continue
  assert A(inter(y,svg(f)))<1e-10,(group['id'],f['id'])
print('14 exact electronic sources, 8 RIS rosters, 32 original group rows (123 votes/128 statistics), official station 124 electorate PDF, one exact projected union with zero overlap; 30 conflicting rows held.')
