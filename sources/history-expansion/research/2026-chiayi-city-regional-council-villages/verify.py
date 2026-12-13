"""Verify 2026 Chiayi City regional council precinct and village returns."""
import gzip,json,re,sys
from pathlib import Path
from hashlib import sha256
from collections import Counter,defaultdict
from queries import T,path,read
ROOT='https://raw.githubusercontent.com/AlexWei2048/taiwan-map-painter/aa3f424764bd212121e396469a25fccc49179d86/sources/history-expansion/research/2026-chiayi-city-mayor-village-returns/'
FIELDS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
source={}
def get(p,record=False):
 b=Path(p).read_bytes()
 if record: source[p]={'url':ROOT+p,'sha256':sha256(b).hexdigest(),'role':'pinned scope or reference from PR #763; no mayor returns reused'}
 return json.loads(b)
def hx(k,d,t,s='0000'):
 p,title,rows=read(k,d,t,s)
 assert ('選舉概況' if k=='ST' else '候選人得票數') in title
 source[p.name]={'url':'https://vote.cec.gov.tw/2026-local/zh-TW/'+path(k,d,t,s),'sha256':sha256(p.read_bytes()).hexdigest(),'table':title}
 return p.name,rows
def num(n): return int(n.replace(',',''))
def votes(r):
 assert r and all(len(x)==7 for x in r)
 out={x[1]:{'name':x[2],'gender':x[3],'party':x[6],'votes':num(x[4])} for x in r}
 assert len(r)==len(out)
 return out
def stats(r):return dict(zip(FIELDS,map(num,r[1:5])))
def add(seq):
 c=Counter()
 for x in seq:c.update(x)
 return dict(c)
def roll(rows):return add(x['statistics'] for x in rows),add(x['candidateVotes'] for x in rows)
def check(s,v):
 a,b,e,i=map(s.get,FIELDS)
 assert a>=b==e+i and e==sum(v.values()),(s,v)
assert {x['voterCode']:x['voterName'] for x in get('voter.json',1)['voters']}['01']=='一般選舉人'
loc={d['deptCode']:d['deptName'] for d in get('10020_deptLi.json',1)['depts']}
li={(d['deptCode'],v['liCode']):v['liName'] for d in get('10020_deptLi.json')['depts'] for v in d['lis']}
nr={(d['deptCode'],v['liCode']):(v['liName'],v['neighbors']) for d in get('0110020_deptLiNeighbor.json',1)['depts'] for v in d['lis']}
ref={(v['townCecId'],v['villageCecId']):v for v in get('reference-match.json',1)['rows']}
scope={};overlap=[]
for d in get('0110020.json',1)['depts']:
 for v in d['lis']:
  key=d['deptCode'],v['liCode']
  assert nr[key]==(li[key],[x['neighbor'] for x in v['tboxs']])
  assert li[key]==v['liName']==ref[key]['cecVillage'] and ref[key]['cecTown']==loc[key[0]]
  assert ref[key]['referenceMapId']=='10020'+key[0]+key[1]
  seen=defaultdict(list)
  for s in v['tboxs']:
   sid=s['tboxNo']
   assert sid not in scope and s['ScopeLiName']==v['liName']
   scope[sid]=(key,s['neighbor'])
   for a in s['neighbor'].split(','):
    z=re.fullmatch(r'(\d+)(?:-(\d+))?',a.strip())
    if z:
     lo,hi=z.groups()
     for x in range(int(lo),int(hi or lo)+1):seen[x].append(sid)
  overlap.extend({'village':li[key],'neighbor':n,'stations':a} for n,a in seen.items() if len(a)>1)
assert set(scope)=={f'{i:04d}' for i in range(1,222)}
assert len(li)==len(ref)==84
legal=get('sources.json')['legalDistricts']['rows']
assert {int(r['district'][1]):r['townCecId'] for r in legal}==T
assert all(r['scope']==loc[r['townCecId']] for r in legal)
main=get(sys.argv[1])
if len(sys.argv)>2:
 maprows={r['id']:r for r in get(sys.argv[2]) if r['county']=='嘉义市'}
 assert set(maprows)=={v['referenceMapId'] for v in ref.values()}
 for v in ref.values():
  assert (maprows[v['referenceMapId']]['town'],maprows[v['referenceMapId']]['name'])==(v['referenceTown'],v['referenceVillage'])
town_norm={'010':'东区','020':'西区'}
stations=[];villages=[];checks=[];used=set();used_li=set()
for d,t in T.items():
 cid=f'council:10020:{d:02d}'
 contest=[c for c in main['contests'] if c['contest_id']==cid and c['electorate']=='regional']
 assert len(contest)==1
 c=contest[0]
 f,rr=hx('T1',d,'000')
 official=votes(rr)
 project={}
 for level in ['district','town']:
  p=[r for r in main['rows'] if r['type']=='council' and r['county']=='嘉义市' and r['district']==c['district_name'] and r['electorate']=='regional' and r['level']==level and r['town']==('' if level=='district' else town_norm[t])]
  assert len(p)==len(official) and {str(x['number']):x['votes'] for x in p}=={n:r['votes'] for n,r in official.items()},(cid,level)
  project[level]={str(r['number']):r['candidateId'] for r in p}
 assert project['district']==project['town']
 keyid=project['district']
 tf,tt=hx('T1',d,t)
 assert votes(tt)==official
 cvotes={keyid[n]:r['votes'] for n,r in official.items()}
 sf,sr=hx('ST',d,t)
 assert sr[0][0]=='總計' and all(len(x)==6 for x in sr)
 cb=stats(sr[0])
 assert cb=={k:c[k] for k in FIELDS}
 grouped=defaultdict(list)
 rawv=[]
 for line in sr[1:]:
  sn=line[0]
  assert sn not in used
  used.add(sn)
  key,neighbors=scope[sn]
  assert key[0]==t
  pp=stats(line)
  vf,qr=hx('T1',d,t,sn)
  vals=votes(qr)
  assert {n:{k:v for k,v in r.items() if k!='votes'} for n,r in vals.items()}=={n:{k:v for k,v in r.items() if k!='votes'} for n,r in official.items()},vf
  ss={keyid[n]:r['votes'] for n,r in vals.items()}
  check(pp,ss)
  row={'electionDate':'2026-11-28','office':'council','electorate':'regional','countyCode':'10020','contestId':cid,'town':loc[t],'townCecId':t,'village':li[key],'villageCecId':key[1],'referenceMapId':ref[key]['referenceMapId'],'unit':'precinct','station':sn,'statistics':pp,'candidateVotes':ss,'source':{'votePage':vf,'statsPage':sf,'statsRow':sn,'scopeFile':'0110020.json','voterCode':'01'},'neighborRaw':neighbors}
  rawv.append(row)
  grouped[key].append(row)
 assert len(rawv)==len(sr)-1 and roll(rawv)==(cb,cvotes)
 scope_proj={s for ss in c['scope_names'] for s in ss.split('、')}
 assert scope_proj=={town_norm[t]} and set(grouped)=={key for key in li if key[0]==t},(cid,scope_proj)
 rows=[]
 for key,a in sorted(grouped.items()):
  assert key not in used_li,(cid,key)
  used_li.add(key)
  u,v=roll(a); check(u,v)
  z={k:a[0][k] for k in ('electionDate','office','electorate','countyCode','contestId','town','townCecId','village','villageCecId','referenceMapId')}
  rows.append({**z,'unit':'village','stationNumbers':[r['station'] for r in a],'statistics':u,'candidateVotes':v,'method':'whole-station sum after explicit ballot-district and official village match; geometry is reference only'})
 assert roll(rows)==(cb,cvotes)
 stations+=rawv;villages+=rows
 checks.append({'contestId':cid,'town':loc[t],'stationCount':len(rawv),'villageCount':len(rows),'statistics':cb,'candidates':official,'candidateVotes':cvotes,'upperSource':{'contest':f,'town':tf,'stats':sf},'mainComparedFields':4+2*len(official),'scopeNamesVerified':len(rows)})
assert used==set(scope) and used_li==set(li) and len(stations)==221 and len(villages)==84
def dump(f,x):
 Path(f).write_text(json.dumps(x,ensure_ascii=False,indent=2)+'\n')
for n,out in [('station-returns',stations),('village-returns',villages)]:
 Path(n+'.json.gz').write_bytes(gzip.compress(json.dumps(out,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
metrics={'stations':len(stations),'villages':len(villages),'stationCandidateCells':sum(len(r['candidateVotes']) for r in stations),'villageCandidateCells':sum(len(r['candidateVotes']) for r in villages),'stationStatsCells':4*len(stations),'villageStatsCells':4*len(villages),'mainFieldsCompared':sum(x['mainComparedFields'] for x in checks),'totalRegionalValidVotes':sum(x['statistics']['valid_votes'] for x in checks)}
dump('crosscheck.json',{'metrics':metrics,'districtChecks':checks,'neighborOverlaps':overlap,'sourceReview':{'cec':'record','nccu':'unchecked','taiwanvotes':'unchecked'},'boundary':'Existing 2026-11-26 reference IDs; no new boundary adjudication'})
dump('source-manifest.json',source)
print(metrics)
