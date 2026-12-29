import json,hashlib,pathlib,sys
# Usage: python sources/history-expansion/research/2026-kinmen-township-original/verify-source.py /path/to/signed-winners.pdf
from html.parser import HTMLParser
from collections import defaultdict
P=pathlib.Path(__file__).resolve().parent
ROOT=P.parents[3]
files={'history-2026.json':ROOT/'assets/history-2026.json','history-2026-winner-notices.json':ROOT/'assets/history-2026-winner-notices.json','evidence.json':ROOT/'sources/history-expansion/research/2026-kinmen-township-villages/evidence.json','cand-D.json':P/'candidate-results.json','winners.pdf':pathlib.Path(sys.argv[1])}
file=lambda x:files.get(x,P.joinpath(x))
h=lambda x:hashlib.sha256(file(x).read_bytes()).hexdigest()
b=lambda x:file(x).stat().st_size
r=lambda x:json.loads(file(x).read_text())
raw=r('history-2026.json'); official=r('cand-D.json')['09_020_00_000_0000']; old=r('evidence.json')
D='sources/history-expansion/research/2026-kinmen-township-original/'
class H(HTMLParser):
 def __init__(self):super().__init__();self.rows=[];self.r=None;self.cell=None
 def handle_starttag(self,t,a):
  if t=='tr':self.r=[]
  if t in ('td','th'):self.cell=''
 def handle_data(self,x):
  if self.cell is not None:self.cell+=x
 def handle_endtag(self,t):
  if t in ('td','th') and self.cell is not None:
   if self.r is not None:self.r.append(' '.join(self.cell.split()))
   self.cell=None
  if t=='tr' and self.r is not None:self.rows.append(self.r);self.r=None
def rows(f):
 x=H();x.feed(file(f).read_text());return x.rows
num=lambda x:int(x.replace(',',''))
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
districts=[]; candidates=[]; td=[]; towns=rows('SD.html')[1:]
def party(x):return '中国国民党' if x=='中國國民黨' else '无党籍' if x=='無黨籍及未經政黨推薦' else (_ for _ in ()).throw(ValueError(x))
for i,z in enumerate(towns,1):
 town=z[0];cid='township:09020:09020'+str(i).zfill(2)+'0'
 d=next(q for q in raw['contests'] if q['contest_id']==cid);stats=[num(v) for v in z[1:5]];assert stats==[d[k] for k in fields] and d['seats']==1 and d['reserved_seats']==0
 f='TD%d.html'%i;rr=[x for x in rows(f)[1:] if len(x)==7]; blank=[x for x in rr if not x[2]]
 assert blank==([['','2','','','0','0.00','']] if i==3 else [])
 legal=[x for x in rr if x[2]]
 for x in legal:
  mark,no,name,sex,votes,rate,party0=x;no=int(no);votes=num(votes);rate=float(rate);a=next(q for q in official if q['area_name']==town and q['cand_no']==no);c=next(q for q in raw['candidacies'] if q['contest_id']==cid and int(q['ballot_number'])==no)
  assert a['cand_name']==name==c['candidate_name_official'] and a['ticket_num']==votes==c['votes'] and a['ticket_percent']==rate and a['is_current'] in ['Y','N'] and c['incumbent_at_election']==(a['is_current']=='Y') and c['gender']==sex=={'1':'男','2':'女'}[a['cand_sex']] and party(party0)==party(a['party_name'])==c['party_name']==c['party_name_official'] and c['elected_official']==(mark=='◎')==(a['is_victor']=='*')
  candidates.append(dict(contestId=cid,id=c['candidacy_id'],name=name,display=c['candidate_name'],ballot=no,gender=sex,party=party(party0),votes=votes,rate=rate,incumbent=c['incumbent_at_election'],elected=c['elected_official'],originalCurrent=a['is_current']))
 districts.append(dict(contestId=cid,town=town,stats=stats,candidates=len(legal),seats=1))
 td.append(dict(file=D+f,url='https://vote.cec.gov.tw/2026-local/zh-TW/TD/09020000%d00000000.html'%i,sha256=h(f),bytes=b(f),rows=rr))
 st=[r for r in old['precincts'] if r['town']==town];assert [sum(r['statistics'][k] for r in st) for k in fields]==stats
 for c in [c for c in candidates if c['contestId']==cid]:assert sum(r['votes_by_ballot'][str(c['ballot'])] for r in st)==c['votes']
w=next(x for x in r('history-2026-winner-notices.json')['winnerNotices'] if x['county']=='金门县' and x['office']=='township');assert h('winners.pdf')==w['sha256'] and len(w['winners'])==6
for x in w['winners']:
 c=next(c for c in candidates if c['id']==x['candidateId']);assert (c['contestId'],c['name'],c['party'],c['gender'],c['votes'],c['elected'])==(x['contestId'],x['name'],x['party'],x['gender'],x['votes'],True)
proof=dict(schemaVersion=1,year=2026,office='township',county='金门县',taskId='10aa56a87485a8b50b1d18c9',sourceVerified=True,geographyVerified=False,boundaryVerified=False,candidateSource=dict(path=D+'candidate-results.json',url='https://db.cec.gov.tw/static/elections/data/tickets/ELC/D2/00/963d06082ea06183fbd462d78381dd0a/D/09_020_00_000_0000.json',sha256=h('cand-D.json'),bytes=b('cand-D.json')),candidateRows=candidates,sd=dict(file=D+'SD.html',url='https://vote.cec.gov.tw/2026-local/zh-TW/SD/09020000000000000.html',sha256=h('SD.html'),bytes=b('SD.html'),rows=towns,timeLiteral='12/04 13:02'),td=td,districts=districts,oldStationProof=dict(file='sources/history-expansion/research/2026-kinmen-township-villages/evidence.json',sha256=h('evidence.json'),stationCount=101,villageCount=37,voteCells=274,statisticsCells=404,originals=[dict(url=x['url'],sha256=x['sha256']) for x in old['sources']],jinhuUnqualifiedBallot=2),winningNotice=dict(**w,bytes=b('winners.pdf'),visualReviewedPage=2),limitations=['CEC正式DB、计票原表、县选委会原件独立复阅；政大与TaiwanVotes未确认同届独立候选表，不宣称三源一致。','金湖2号未具资格，原统计零栏不当作候选，也不分摊无效票。','不更改原票、身份、统计、候选名单或当届法定边界。'])
assert len(candidates)==16 and sum(x['incumbent'] for x in candidates)==1
assert (json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n').encode()==file('proof.json').read_bytes()
print('proof',h('proof.json'),b('proof.json'))
