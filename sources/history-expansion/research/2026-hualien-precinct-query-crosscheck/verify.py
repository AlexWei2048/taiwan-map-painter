"""Reconcile Hualien 2026 public station scope without converting it to a legal boundary."""
import hashlib,json,subprocess,sys,re,io,zipfile
from collections import defaultdict,Counter
from pathlib import Path
import xlrd
here=Path(__file__).resolve().parent
root=Path(sys.argv[1]) if len(sys.argv)>1 else here
src=json.loads((here/'sources.json').read_text())
def get(f):
 p=root/f
 d=p.read_bytes() if p.exists() else subprocess.check_output(['curl','-fsSL','--max-time','60',src[f]['url']])
 assert hashlib.sha256(d).hexdigest()==src[f]['sha256'],f
 return d
def as_json(f):return json.loads(get(f))
def parse(v):
 v=re.sub(r'\s+','',v).strip(',')
 if not re.fullmatch('[0-9]+(?:-[0-9]+)?(?:,[0-9]+(?:-[0-9]+)?)*',v):return None
 a=set()
 for t in v.split(','):
  j=list(map(int,t.split('-')))
  assert j[0]<=j[-1]
  a.update(range(j[0],j[-1]+1))
 return a
def precincts(t):
 raw=as_json(t+'.json')
 out=defaultdict(list)
 for d in raw['depts']:
  for l in d['lis']:
   for x in l['tboxs']:
    out[x['tboxNo']].append(dict(dept=d['deptCode'],villageCode=l['liCode'],village=l['liName'],scope=x['ScopeLiName'],neighbors=x['neighbor']))
 return out
p={r['station']:r for r in as_json('prior.json')['precincts']}
w=precincts('01'); assert len(w)==len(p)==344 and set(p)==set(w)
c=Counter(); seen=defaultdict(set); structured=[]
for station in sorted(p):
 row=p[station]; v=row['village']; wr=w[station]
 assert {r['village'] for r in wr}=={v}
 keys={(q['dept'],q['villageCode']) for q in wr}
 assert len(keys)==1
 dept,li=next(iter(keys))
 a=parse(row['neighborsPrinted']); vals=[parse(q['neighbors']) for q in wr]
 if a is None:
  assert row['neighborsPrinted'] in ('全村','全里') and all(q['neighbors'] in (v,row['neighborsPrinted']) for q in wr)
  c['whole_village_label']+=1
 else:
  assert all(q is not None for q in vals) and set().union(*vals)==a
  for n in a:seen[row['town'],v,n].add(station)
  c['numeric_range_agreement']+=1
 structured.append(dict(station=station,town=row['town'],village=v,cecDepartment=dept,cecVillage=li,
   paperPage=row['page'],paperRange=row['neighborsPrinted'],webRanges=sorted(set(r['neighbors'] for r in wr)),
   status='overlap_remains_unresolved' if station in ('0304','0305') else 'labels_agree_not_legal_boundary'))
assert c=={'numeric_range_agreement':254,'whole_village_label':90}
overlap={k:sorted(v) for k,v in seen.items() if len(v)>1}
assert overlap=={('玉里鎮','泰昌里',14):['0304','0305']}
focus={}
for ballot in ['01','02','03']:
 now=w if ballot=='01' else precincts(ballot)
 rows={n:now[n] for n in ['0304','0305']}
 assert [(x['village'],x['neighbors']) for v in rows.values() for x in v]==[('泰昌里','1-10,14'),('泰昌里','11-20')]
 focus[ballot]=rows
for f,pg in [('c842.pdf',19),('bulletin.pdf',2)]:
 pdf=subprocess.check_output(['pdftotext','-f',str(pg),'-l',str(pg),'-layout','-','-'],input=get(f)).decode()
 for station,expected in [('0304','1-10,14'),('0305','11-20')]:
  line=[line.split(station,1)[-1] for line in pdf.splitlines() if station in line and '泰昌里' in line]
  assert any(re.search(r'泰昌里\s+'+re.escape(expected)+r'\s+泰昌里',r) for r in line),(f,station)
a=zipfile.ZipFile(io.BytesIO(get('returns.zip')))
ballots=[]
for ds,table,sheet in [
 ('2026-mayor-regional',1,'花蓮縣'),('2026-council-regional',2,'第4選舉區'),
 ('2026-council-plains',2,'第7選舉區'),('2026-council-mountain',2,'第10選舉區'),('2026-township-regional',3,'玉里鎮')]:
 member=next(x for x in a.namelist() if f'縣表3-{table}-10015' in x)
 bb=a.read(member)
 sh=xlrd.open_workbook(file_contents=bb).sheet_by_name(sheet)
 candidate=[(re.match(r'^(\d+)\n',v)[1],i) for i,v in enumerate(sh.row_values(2)) if isinstance(v,str) and re.match(r'^(\d+)\n',v)]
 N=len(candidate); rr=[]
 num=lambda x:int(str(x).replace(',',''))
 for i in range(4,sh.nrows):
  q=sh.row_values(i)
  if q[1]=='泰昌里' and str(q[2]).lstrip('0') in ('304','305'):
   vv={j:num(q[k]) for j,k in candidate}
   st={n:num(q[N+s]) for n,s in [('valid_votes',3),('invalid_votes',4),('ballots_cast',5),('registered_voters',9)]}
   assert sum(vv.values())==st['valid_votes'] and st['ballots_cast']==st['valid_votes']+st['invalid_votes']<=st['registered_voters']
   rr.append(dict(station=str(q[2]).zfill(4),physicalRow=i+1,votesByBallotNo=vv,statistics=st))
 assert [r['station'] for r in rr]==['0304','0305']
 j=as_json(ds+'.json'); t=next(u for u in j['units'] if u['townOfficial']=='玉里鎮' and u['nameOfficial']=='泰昌里')
 assert sorted(t['stationIds'])==['0304','0305']
 totals={k:sum(r['statistics'][k] for r in rr) for k in rr[0]['statistics']}
 assert totals==t['statistics']
 nom={c['id']:str(c['number']) for c in j['candidates']}
 counts={nom[k]:v for k,v in t['votes']}
 assert {k:sum(r['votesByBallotNo'][k] for r in rr) for k,_ in candidate}==counts
 ballots.append(dict(dataset=ds,worksheet=sheet,zipMember=member,memberSha256=hashlib.sha256(bb).hexdigest(),stations=rr,unitId=t['id'],publishedVillageAggregate=totals))
assert [r['publishedVillageAggregate']['valid_votes'] for r in ballots]==[509,407,62,27,497]
output={'pollingDate':'2026-11-28','villageScopeComparisons':dict(c),'unresolvedOverlap':{'town':'玉里鎮','village':'泰昌里','neighbor':14,'stations':['0304','0305'],'legalPlacement':None,'sourceCountsNotAllocated':True},'scopedTboxEvidence':focus,'ballots':ballots,'newVotes':0}
for f,s in [('county-scope.tsv','station\ttown\tvillage\tcecDepartment\tcecVillage\tpaperPage\tpaperRange\twebRanges\tstatus\n'+''.join('\t'.join(', '.join(v) if isinstance(v,list) else str(v).replace('\n','') for v in r.values())+'\n' for r in structured)),
 ('yuli-taichang.json',json.dumps(output,ensure_ascii=False,indent=2)+'\n')]:
 if '--generate' in sys.argv:(here/f).write_text(s)
 else:assert (here/f).read_text()==s
print('344 general scope rows corroborated (254 numeric, 90 whole-village labels); sole duplicate stays unresolved; 5 ballot aggregates and every candidate total reconcile.')
