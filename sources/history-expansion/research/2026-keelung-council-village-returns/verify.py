"""Rebuild station-level research from saved CEC HTML. Requires Python and lxml."""
from roster import *
from collections import defaultdict
from hashlib import sha256
from pathlib import Path
from lxml import html
import gzip,json,sys,tarfile
base='https://vote.cec.gov.tw/2026-local/zh-TW/'
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
scope=roster()
manifest={}
def body(k,d,t,p,expected):
 q=path(k,d,t,p)
 f=Path('raw')/q.replace('/','_')
 b=f.read_bytes()
 h=html.fromstring(b.decode('utf-8-sig'))
 title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
 assert '基隆市 市議員選舉' in title and f'第{d}選舉區' in title and expected in title,(q,title)
 manifest[f.name]={'url':base+q,'sha256':sha256(b).hexdigest(),'table':title}
 return f.name, [[x.text_content().strip() for x in tr.xpath('./td')] for tr in h.xpath('//tbody/tr')]
def num(x):
 return int(x.replace(',',''))
def read_votes(k,d,t,p):
 f,rows=body(k,d,t,p,'候選人得票數')
 assert rows and all(len(r)==7 for r in rows),(f,rows)
 result={r[1]:{'name':r[2],'gender':r[3],'party':r[6],'votes':num(r[4])} for r in rows}
 assert len(result)==len(rows)
 return f,result
def counts(r):
 return tuple(num(x) for x in r[1:5])
def plus(a):
 a=list(a)
 return tuple(map(sum,zip(*a)))
main=json.loads(Path(sys.argv[1]).read_text())
contests={int(c['contest_id'].rsplit(':',1)[1]):c for c in main['contests'] if c['contest_id'].startswith('council:10017:')}
assert set(contests)==set(range(1,10))
out=[]
checks=[]
for d in range(1,10):
 c=contests[d]
 k='T1' if d<8 else 'T2' if d==8 else 'T3'
 officf,offic=read_votes(k,d,0,'0000')
 def project(level,town=''):
  vals=[r for r in main['rows'] if r['type']=='council' and r['county']=='基隆市' and r['district']==c['district_name'] and r['electorate']==c['electorate'] and r['level']==level and r['town']==town]
  assert len(vals)==len(offic) and {str(r['number']) for r in vals}==set(offic),(d,level,town,len(vals),len(offic))
  return {str(r['number']):r for r in vals}
 p=project('district')
 for n in p: assert offic[n]['votes']==p[n]['votes'],(d,n)
 all_stats=[]
 all_votes=defaultdict(int)
 for town,(tc,regional,town_norm) in towns.items():
  if d<8 and d!=regional: continue
  sf,rr=body('ST',d,tc,'0000','選舉概況')
  assert rr[0][0]=='總計' and all(len(r)==6 for r in rr)
  stats={r[0]:counts(r) for r in rr[1:]}
  assert len(stats)==len(rr)-1 and set(stats)=={s for s,v in scope.items() if v==town},(sf,len(stats),set(stats).symmetric_difference({s for s,v in scope.items() if v==town}))
  assert plus(stats.values())==counts(rr[0]),sf
  tf,tvotes=read_votes(k,d,tc,'0000')
  townp=project('town',town_norm)
  assert {n:r['votes'] for n,r in tvotes.items()}=={n:r['votes'] for n,r in townp.items()},tf
  subt=defaultdict(int)
  for s,vs in sorted(stats.items()):
   vf,sv=read_votes(k,d,tc,s)
   assert {n:(r['name'],r['gender'],r['party']) for n,r in sv.items()}=={n:(r['name'],r['gender'],r['party']) for n,r in offic.items()},vf
   a,b,e,i=vs
   assert a>=b==e+i and e==sum(x['votes'] for x in sv.values()),(vf,vs)
   for n,r in sv.items():
    subt[n]+=r['votes']
    all_votes[n]+=r['votes']
   out.append({'electionDate':'2026-11-28','office':'council','countyCode':'10017','contestId':c['contest_id'],'electorate':c['electorate'],'town':town,'townCecId':f'{tc*10:03d}','station':s,'unit':'precinct','village':None,'statistics':dict(zip(fields,vs)),'candidates':[{'ballotNumber':int(n),'candidateId':p[n]['candidateId'],**r} for n,r in sorted(sv.items(),key=lambda pair:int(pair[0]))],'source':{'votes':vf,'statistics':sf,'statisticsRow':s}})
  assert dict(subt)=={n:r['votes'] for n,r in tvotes.items()},tf
  all_stats.append(counts(rr[0]))
  checks.append({'contestId':c['contest_id'],'level':'town','town':town,'statsSource':sf,'voteSource':tf,'registrationThroughInvalid':list(counts(rr[0])),'candidateTotals':dict(subt),'projectTownCandidateVotesMatched':len(subt)})
 assert dict(all_votes)=={n:r['votes'] for n,r in offic.items()},officf
 assert plus(all_stats)==tuple(c[f] for f in fields),(d,plus(all_stats),[c[f] for f in fields])
 checks.append({'contestId':c['contest_id'],'level':'district','registrationThroughInvalid':list(plus(all_stats)),'voteSource':officf,'candidateTotals':dict(all_votes),'projectDistrictCandidateVotesMatched':len(all_votes),'projectDistrictStatisticsMatched':4})
assert len(out)==864 and len(manifest)==915,(len(out),len(manifest))
def emit(path,value):
 Path(path).write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n')
emit('source-manifest.json',{'ods':{'url':'https://web.cec.gov.tw/api/file/85d72681-d26d-4f57-9a75-15837cd70232.ods','sha256':sha256(Path('scope.ods').read_bytes()).hexdigest(),'notice':'https://web.cec.gov.tw/klec/article/65095','role':'station numbers and administrative districts; labels are not voter village assignment'},'html':manifest})
Path('station-returns.json.gz').write_bytes(gzip.compress(json.dumps(out,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
metrics={'stations':len(scope),'stationBallots':len(out),'candidateCells':sum(len(x['candidates']) for x in out),'zeroCandidateCells':sum(r['votes']==0 for x in out for r in x['candidates']),'statisticsCells':4*len(out),'zeroElectorateRows':sum(x['statistics']['registered_voters']==0 for x in out)}
emit('crosscheck.json',{'metrics':metrics,'checks':checks,'sources':{'cec':'record','nccu':'unchecked','taiwanvotes':'unchecked'},'independentVerification':'Project equality and CEC internal concordance are not independent three-source verification.'})
print(metrics)
