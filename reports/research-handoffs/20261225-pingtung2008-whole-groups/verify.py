"""Reproduce 2008 Pingtung official returns, dated RIS rosters and two election-specific historical group layers."""
import argparse,csv,ctypes as c,hashlib,io,json,math,re,functools,tarfile,urllib.request,zipfile
from pathlib import Path
H=Path(__file__).resolve().parent;ROOT=H.parents[2];P=json.loads((H/'proof.json').read_text())
args=argparse.ArgumentParser();args.add_argument('--archive-dir',type=Path);args.add_argument('--cec-dir',type=Path);o=args.parse_args()
def sha(b):return hashlib.sha256(b).hexdigest()
def load(p):return json.loads(p.read_bytes())
def loadsource(path,url):
 return path.read_bytes() if path else urllib.request.urlopen(url,timeout=120).read()
ro=P['roster'];whole=None
assert sha((ROOT/ro['contemporaryArchive']).read_bytes())==ro['contemporaryArchiveSHA256']
assert sha((ROOT/ro['laterArchive']).read_bytes())==ro['laterArchiveSHA256']
for archive,snaps in ((ro['contemporaryArchive'],ro['contemporarySnapshots']),(ro['laterArchive'],ro['laterSnapshots'])):
 with tarfile.open(ROOT/archive) as t:
  for n,digest in snaps.items():
   b=t.extractfile(n).read();assert sha(b)==digest
   with zipfile.ZipFile(io.BytesIO(b))as z:
    d={}
    for l in z.read(z.namelist()[0]).splitlines():
     if l.startswith(b'10013010'):
      f=l.split(b',');code=f[0].decode('ascii');d[code]=f[2 if f[1]==code[:8].encode() else 1].decode('cp950').strip()
   assert len(d)==79
   if whole is None:whole=d
   assert d==whole
for groups in ro['membersByElectionKind'].values():
 assert all(whole[k]==v for g in groups for k,v in g)
S={}
for f in P['originalArchiveFiles']:
 b=loadsource(o.archive_dir/(f['blob']+'.csv') if o.archive_dir else None,f['url']);assert sha(b)==f['sha'] and len(b)==f['size']
 rows=[]
 for r in csv.reader(io.StringIO(b.decode('utf-8-sig'))):
  r=[v.removeprefix("'") for v in r]
  if len(r)>5 and r[:2]==['03','013'] and r[3]=='014':rows.append(r)
 S[f['sha']]=rows
D={}
for f in P['directCECFiles']:
 b=loadsource(o.cec_dir/(f['name']+'.json') if o.cec_dir else None,f['url']);assert sha(b)==f['sha'];D[f['name']]=json.loads(b)
replays={(r['path'],r['id']):r for r in P['originalArchiveReplay']};direct={(r['key'],r['id']):r for r in P['directReplay']}
total=st=0
for key,rs in P['cases'].items():
 path='assets/village-elections/2008-'+key+'/10013.json';s=load(ROOT/path);nums={c['id']:int(c['number'])for c in s['candidates']};F={r['url'].split('/')[-1]:S[r['sha256']]for r in s['provenance']if r['url'].endswith(('/elbase.csv','/elctks.csv','/elprof.csv'))}
 for p in rs:
  u=next(x for x in s['units']if x['id']==p['id']);assert all(u[k]==v for k,v in p.items())
  k=u['originalReportingKey'].split(':');matches=lambda r:r[:5]==k
  vmatch=lambda r:matches(r)or(s['ballot']=='party' and r[2]=='01' and [r[0],r[1],'00',r[3],r[4]]==k)
  a=[r for r in F['elbase.csv']if matches(r)];v=[r for r in F['elctks.csv']if vmatch(r)and r[5]in('0','0000')];stt=[r for r in F['elprof.csv']if matches(r)and r[5]in('0','0000')]
  rr=replays[path,u['id']];assert len(a)==len(stt)==1 and a[0]==rr['base']and a[0][5]==u['nameOfficial']and v==rr['voteRows']and stt[0]==rr['statisticsRow']
  expected=sorted((nums[c],n)for c,n in u['votes']);actualstats=[u['statistics'][k]for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]
  assert sorted((int(r[6]),int(r[7]))for r in v)==expected
  assert [int(stt[0][i])for i in (9,8,6,7)]==actualstats
  kk='_'.join(k[:4])+'_0000';dv=[r for r in D[key+'-0'][kk]if r['li_code']==k[-1]];ds=[r for r in D[key+'-1'][kk]if r['li_code']==k[-1]]
  assert len(ds)==1 and all(r['area_name']==u['nameOfficial']for r in dv+ds)
  v2=[r for r in dv if r.get('is_vice')!='Y'];vice=[r for r in dv if r.get('is_vice')=='Y']
  if s['office']=='president':assert sorted((r['cand_no'],r['ticket_num'])for r in vice)==expected
  else:assert not vice
  assert sorted((r['cand_no'],r['ticket_num'])for r in v2)==expected
  assert [ds[0][k]for k in ('votable_population','vote_ticket','valid_ticket','invalid_ticket')]==actualstats
  assert direct[key,u['id']]['name']==u['nameOfficial']
  total+=len(v);st+=4
assert (total,st)==(334,236)
g=P['sourceGeometry'];raw=(ROOT/g['archivedRawPath']).read_bytes();assert sha(raw)==g['sha256']
t=json.loads(raw);scale,translate=t['transform']['scale'],t['transform']['translate']
old=(ROOT/g['existingRegularAsset']).read_bytes();assert sha(old)==g['existingRegularSHA256'];old=json.loads(old);assert len(old)==437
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
def A(x):
 z=c.c_double();assert area(x,c.byref(z));return z.value
def rawgeom(f):
 pol=[f['arcs']]if f['type']=='Polygon'else f['arcs']
 return rd(('MULTIPOLYGON ('+','.join('('+','.join('('+','.join(f'{x} {y}'for x,y in ring(r))+')'for r in p)+')'for p in pol)+')').encode())
def svg(f):
 rings=[]
 for p in f['d'].split('M')[1:]:
  pts=[f'{x} {y}'for x,y in re.findall(r'([\d.-]+),([\d.-]+)',p)];pts.append(pts[0])if pts[-1]!=pts[0]else None;rings.append('(('+','.join(pts)+'))')
 return rd(('MULTIPOLYGON ('+','.join(rings)+')').encode())
geo={f['properties']['id']:f for f in t['objects']['10013']['geometries']}
city=[f for f in old if f['townId']=='10013010'];assert len(city)==56
for f in city:assert A(diff(rawgeom(geo[f['id']]),svg(f)))<1e-10
for kind,p in g['views'].items():
 data=(ROOT/p['file']).read_bytes();assert sha(data)==p['sha256'];view=json.loads(data);groups=[x for x in view if x.get('wholeGroupOnly')];ids={k for x in groups for k in x['memberIds']}
 assert len(view)==p['features'] and len(groups)==(12 if kind=='legislative'else 11)
 assert [x for x in view if not x.get('wholeGroupOnly')]==[x for x in old if x['id']not in ids]
 assert [x['id']for x in old if x['id']in ids]==p['removedOnlyInactiveMemberPaths']
 for group in groups:
  assert group['wholeGroupOnly']and not group['exactElectionDayBoundary'];ids=group['memberIds'];assert len(ids)in(2,3)and all(geo[k]['properties']['name']==whole[k]for k in ids)
  x=functools.reduce(union,(rawgeom(geo[k])for k in ids));y=svg(group)
  assert valid(x)and valid(y)and A(diff(x,y))<1e-10
  for f in view:
   if f['id']==group['id']:continue
   if f['box'][2]<group['box'][0]or group['box'][2]<f['box'][0]or f['box'][3]<group['box'][1]or group['box'][3]<f['box'][1]:continue
   assert A(inter(y,svg(f)))<1e-10
print('13 electronic originals +10 CEC direct originals, 12 dated RIS rosters, 59 reporting groups, 334 votes, 236 stats, 23 exact projected unions, zero overlap; old matched shapes untouched.')
