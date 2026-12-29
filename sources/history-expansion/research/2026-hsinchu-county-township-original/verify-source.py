import json,hashlib,pathlib,sys,gzip
from html.parser import HTMLParser
P=pathlib.Path(__file__).resolve().parent
# Re-run from the repository with the local official signed PDF: python verify-source.py /path/to/winners.pdf
ROOT=P.parents[3]
OLD=P.parent/'2026-hsinchu-county-township-village-returns'
def file(x):
 if x=='history-2026.json':return ROOT/'assets/history-2026.json'
 if x=='notices.json':return ROOT/'assets/history-2026-winner-notices.json'
 if x=='winners.pdf':return pathlib.Path(sys.argv[1])
 if x in ('station-returns.json.gz','village-returns.json.gz','crosscheck.json','sources.json','source-manifest.json.gz'):return OLD/x
 return P/x
h=lambda x:hashlib.sha256(file(x).read_bytes()).hexdigest()
b=lambda x:file(x).stat().st_size
r=lambda x:json.loads(file(x).read_text())
raw=r('history-2026.json'); official=r('candidate-results.json')['10_004_00_000_0000']
old=json.load(gzip.open(file('station-returns.json.gz'),'rt')); villages=json.load(gzip.open(file('village-returns.json.gz'),'rt')); cross=r('crosscheck.json'); src=r('sources.json')
D='sources/history-expansion/research/2026-hsinchu-county-township-original/'
O='sources/history-expansion/research/2026-hsinchu-county-township-village-returns/'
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
def party(x):return {'中國國民黨':'中国国民党','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','無黨籍及未經政黨推薦':'无党籍'}[x]

for i,z in enumerate(towns,1):
 town=z[0];cid='township:10004:10004'+str(i).zfill(2)+'0'
 d=next(q for q in raw['contests'] if q['contest_id']==cid);stats=[num(v) for v in z[1:5]];assert stats==[d[k] for k in fields] and d['seats']==1 and d['reserved_seats']==0
 f='TD%d.html'%i;rr=[x for x in rows(f)[1:] if len(x)==7]; assert all(x[2] for x in rr)
 for x in rr:
  mark,no,name,sex,votes,rate,party0=x;no=int(no);votes=num(votes);rate=float(rate);a=next(q for q in official if q['area_name']==town and q['cand_no']==no);c=next(q for q in raw['candidacies'] if q['contest_id']==cid and int(q['ballot_number'])==no)
  assert a['cand_name']==name==c['candidate_name_official'] and a['ticket_num']==votes==c['votes'] and a['ticket_percent']==rate and a['is_current'] in ['Y','N'] and c['incumbent_at_election']==(a['is_current']=='Y') and c['gender']==sex=={'1':'男','2':'女'}[a['cand_sex']] and party(party0)==party(a['party_name'])==c['party_name']==c['party_name_official'] and c['elected_official']==(mark=='◎')==(a['is_victor']=='*'),(a,c,x)
  candidates.append(dict(contestId=cid,id=c['candidacy_id'],name=name,display=c['candidate_name'],ballot=no,gender=sex,party=party(party0),votes=votes,rate=rate,incumbent=c['incumbent_at_election'],elected=c['elected_official'],originalCurrent=a['is_current']))
 districts.append(dict(contestId=cid,town=town,stats=stats,candidates=len(rr),seats=1))
 td.append(dict(file=D+f,url='https://vote.cec.gov.tw/2026-local/zh-TW/TD/1000400%02d00000000.html'%i,sha256=h(f),bytes=b(f),rows=rr))
 for dataset in [old,villages]:
  st=[r for r in dataset if r['contestId']==cid];assert [sum(r['statistics'][k] for r in st) for k in fields]==stats
  for c in [c for c in candidates if c['contestId']==cid]:assert sum(r['candidateVotes'][c['id']] for r in st)==c['votes']
 x=next(q for q in cross['contests'] if q['contestId']==cid);assert [x['statistics'][k] for k in fields]==stats
 for c in [c for c in candidates if c['contestId']==cid]:
  raw0=x['candidates'][str(c['ballot'])];assert (raw0['rawName'],raw0['gender'],raw0['votes'],party(raw0['recommendation']),raw0['markRaw']=='◎')==(c['name'],c['gender'],c['votes'],c['party'],c['elected'])
w=next(x for x in r('notices.json')['winnerNotices'] if x['county']=='新竹县' and x['office']=='township');assert h('winners.pdf')==w['sha256'] and len(w['winners'])==13
manual=[('曾聖凱',44937),('范國威',24371),('陳英樓',9600),('陳光彩',9547),('陳美仁',21933),('何智達',14456),('陳星宏',9582),('朱陳源',3714),('徐鏡明',2570),('邱振瑋',5358),('江寧增',1741),('劉建民',2871),('秋維書',2619)]
assert [(x['name'],x['votes']) for x in w['winners']]==manual
for x in w['winners']:
 c=next(c for c in candidates if c['id']==x['candidateId']);assert (c['contestId'],c['name'],c['party'],c['gender'],c['votes'],c['elected'])==(x['contestId'],x['name'],x['party'],x['gender'],x['votes'],True)
assert len(candidates)==len(official)==31 and sum(x['incumbent'] for x in candidates)==7
proof=dict(schemaVersion=1,year=2026,office='township',county='新竹县',taskId='fe0a48853678c10f79c2961f',sourceVerified=True,geographyVerified=False,boundaryVerified=False,candidateSource=dict(path=D+'candidate-results.json',url='https://db.cec.gov.tw/static/elections/data/tickets/ELC/D2/00/963d06082ea06183fbd462d78381dd0a/D/10_004_00_000_0000.json',sha256=h('candidate-results.json'),bytes=b('candidate-results.json')),candidateRows=candidates,sd=dict(file=D+'SD.html',url='https://vote.cec.gov.tw/2026-local/zh-TW/SD/10004000000000000.html',sha256=h('SD.html'),bytes=b('SD.html'),rows=towns,timeLiteral='12/04 13:02'),td=td,districts=districts,oldStationProof=dict(file=O+'station-returns.json.gz',sha256=h('station-returns.json.gz'),villageFile=O+'village-returns.json.gz',villageSha256=h('village-returns.json.gz'),crosscheckFile=O+'crosscheck.json',crosscheckSha256=h('crosscheck.json'),manifestFile=O+'source-manifest.json.gz',manifestSha256=h('source-manifest.json.gz'),stationCount=len(old),villageCount=len(villages),voteCells=sum(len(x['candidateVotes']) for x in old),statisticsCells=len(old)*4,villageVoteCells=sum(len(x['candidateVotes']) for x in villages),villageStatisticsCells=len(villages)*4,originals=[dict(url=src[k]['url'],sha256=src[k]['sha256']) for k in ['scope','taiwanvotes','winners','legalAttachment']]),winningNotice=dict(**w,bytes=b('winners.pdf'),visualReviewedPages=[1,2]),limitations=['CEC正式DB、计票原表、县选委会原件独立复阅；原研究的TaiwanVotes同源村里456票格保留，不宣称三源独立一致。','不更改原票、身份、统计、候选名单或当届法定边界。'])
assert len(old)==492 and len(villages)==193 and proof['oldStationProof']['voteCells']==1206
assert file('proof.json').read_bytes()==(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n').encode()
print('proof',h('proof.json'),b('proof.json'),len(candidates),len(old),len(villages))
