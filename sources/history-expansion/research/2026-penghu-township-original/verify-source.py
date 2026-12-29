import json,hashlib,pathlib,sys,re,gzip,xlrd
from html.parser import HTMLParser
from collections import defaultdict
here=pathlib.Path(__file__).resolve().parent
ROOT=here.parents[3]
expected=json.load(open(here/'proof.json'))
raw=json.load(open(ROOT/'assets/history-2026.json'))
official=json.load(open(here/'candidate-results.json'))['10_016_00_000_0000']
h=lambda b:hashlib.sha256(b).hexdigest()
external={k:pathlib.Path(v) for k,v in zip(['registration.pdf','incumbent.pdf','winners.pdf'],sys.argv[1:])}
g=(here/'official-precinct-workbook-10016.xls.gz').read_bytes()
def b(f):
 if f=='original.xls':return gzip.decompress(g)
 if f in external:return external[f].read_bytes()
 return (here/f).read_bytes()
assert h(g)==expected['workbook']['gzipSha256'] and len(g)==expected['workbook']['gzipBytes']
assert h(b('original.xls'))==expected['workbook']['sha256'] and len(b('original.xls'))==expected['workbook']['bytes']
assert len(sys.argv)==4
D='sources/history-expansion/research/2026-penghu-township-original/'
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
 x=H();x.feed(b(f).decode());return x.rows
party=lambda p:{'中國國民黨':'中国国民党','民主進步黨':'民主进步党','無黨籍及未經政黨推薦':'无党籍','無':'无党籍'}[p]
num=lambda x:int(str(x).replace(',',''))
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
signedNames=[['黃健忠','洪棟霖'],['洪添英','楊昭武','盧春田'],['吳龍河','吳良添','涂順清'],['李添進'],['蔡月嬌'],['張德文','夏建成','呂明廣']]
signedWins=[['黃健忠','男','民主進步黨',15073],['楊昭武','男','民主進步黨',3718],['吳良添','男','無',2486],['李添進','男','無',3423],['蔡月嬌','女','中國國民黨',1957],['夏建成','男','無',1814]]
# Registration on 2026-09-04 is independently explicit and uses registration order, not ballot number.
signedRegistration=[['馬公市','黃健忠','男','民主進步黨','是'],['馬公市','洪棟霖','男','中國國民黨','否'],['湖西鄉','楊昭武','男','民主進步黨','否'],['湖西鄉','洪添英','男','無','否'],['湖西鄉','盧春田','男','中國國民黨','否'],['白沙鄉','吳龍河','男','無','否'],['白沙鄉','吳良添','男','無','否'],['白沙鄉','涂順清','男','無','否'],['西嶼鄉','李添進','男','無','是'],['望安鄉','蔡月嬌','女','中國國民黨','否'],['七美鄉','夏建成','男','無','否'],['七美鄉','張德文','男','無','否'],['七美鄉','呂明廣','男','無','否']]
w=xlrd.open_workbook(file_contents=b('original.xls'));assert len(w.sheets())==6
candidates=[];districts=[];td=[];xls=[];allstations=[];allcells=zero=0
towns=rows('SD.html')[1:]
assert len(towns)==6
for i,z in enumerate(towns,1):
 town=z[0]; cid='township:10016:10016'+str(i).zfill(2)+'0'
 d=next(q for q in raw['contests'] if q['contest_id']==cid);stats=[num(v) for v in z[1:5]];assert stats==[d[k] for k in fields] and d['seats']==1 and d['reserved_seats']==0
 f='TD%d.html'%i;rr=[x for x in rows(f)[1:] if len(x)==7];assert all(x[2] for x in rr)
 assert [x[2] for x in rr]==signedNames[i-1]
 for x in rr:
  mark,no,name,sex,votes,rate,party0=x;no=int(no);votes=num(votes);rate=float(rate);a=next(q for q in official if q['area_name']==town and q['cand_no']==no);c=next(q for q in raw['candidacies'] if q['contest_id']==cid and int(q['ballot_number'])==no)
  assert a['cand_name']==name==c['candidate_name_official'] and a['ticket_num']==votes==c['votes'] and a['ticket_percent']==rate and a['is_current'] in ['Y','N'] and c['incumbent_at_election']==(a['is_current']=='Y') and c['gender']==sex=={'1':'男','2':'女'}[a['cand_sex']] and party(party0)==party(a['party_name'])==c['party_name']==c['party_name_official'] and c['elected_official']==(mark=='◎')==(a['is_victor']=='*')
  emp=next(r for r in signedRegistration if r[:2]==[town,name]); assert [sex,party(party0),a['is_current']=='Y']==[emp[2],party(emp[3]),emp[4]=='是']
  candidates.append(dict(contestId=cid,id=c['candidacy_id'],name=name,display=c['candidate_name'],ballot=no,gender=sex,party=party(party0),votes=votes,rate=rate,incumbent=c['incumbent_at_election'],elected=c['elected_official'],originalCurrent=a['is_current']))
 win=next(c for c in candidates if c['contestId']==cid and c['elected'])
 assert [win['name'],win['gender'],win['party'],win['votes']]==[signedWins[i-1][0],signedWins[i-1][1],party(signedWins[i-1][2]),signedWins[i-1][3]]
 districts.append(dict(contestId=cid,town=town,stats=stats,candidates=len(rr),seats=1))
 td.append(dict(file=D+f,url='https://vote.cec.gov.tw/2026-local/zh-TW/TD/10016000%d00000000.html'%i,sha256=h(b(f)),bytes=len(b(f)),rows=rr))
 s=w.sheets()[i-1];assert s.name==town;heads=s.row_values(2)[3:-8]; assert len(heads)==len(rr)
 for hd,r in zip(heads,rr):
  no,nm,pt=hd.split('\n');assert [int(no),nm,party(pt)]==[int(r[1]),r[2],party(r[6])]
 total=list(map(num,s.row_values(5)[3:-1]));n=len(rr)
 assert sum(total[:n])==total[-7] and [total[-1],total[-5],total[-7],total[-6]]==stats and total[:n]==[num(r[4]) for r in rr]
 acc=[0]*(n+7); st=[];labels=[];seen=set()
 for ri in range(6,s.nrows):
  r=s.row_values(ri)
  if not r[0] and r[1] and not r[2] and all(x=='' for x in r[3:]):labels.append([ri,r[1]]);continue
  assert not r[0] and r[2]
  vals=list(map(num,r[3:-1]));a,v,cast,notcast,issued,unused,registered=vals[-7:]
  assert len(vals)==n+7 and min(vals)>=0 and sum(vals[:n])==a and a+v==cast and cast+notcast==issued and issued+unused==registered
  sta=str(r[2]);assert sta not in seen;seen.add(sta);allstations.append(sta); acc=[a+b for a,b in zip(acc,vals)];st.append([town,r[1],sta,vals[:n],[registered,cast,a,v]]);allcells+=n;zero+=vals[:n].count(0)
 assert acc==total
 xls.append(dict(contestId=cid,town=town,headers=heads,totals=total[:n],stats=stats,stationRows=len(st),labelOnlyRows=labels,stationRowsSha256=h(json.dumps(st,ensure_ascii=False,separators=(',',':')).encode())))
assert len(candidates)==len(official)==13 and sum(c['incumbent'] for c in candidates)==2 and len(set(c['id'] for c in candidates))==13
archive=json.load(open(ROOT/'assets/history-2026-winner-notices.json'));win=next(x for x in archive['winnerNotices'] if x['county']=='澎湖县' and x['office']=='township');assert len(win['winners'])==6
for x in win['winners']:
 c=next(c for c in candidates if c['id']==x['candidateId']);assert (c['contestId'],c['name'],c['party'],c['gender'],c['votes'],c['elected'])==(x['contestId'],x['name'],x['party'],x['gender'],x['votes'],True)
assert gzip.decompress(g)==b('original.xls')
proof=dict(schemaVersion=1,year=2026,office='township',county='澎湖县',taskId='c4a33256df239d42c56bca7f',sourceVerified=True,geographyVerified=False,boundaryVerified=False,candidateSource=dict(path=D+'candidate-results.json',url='https://db.cec.gov.tw/static/elections/data/tickets/ELC/D2/00/963d06082ea06183fbd462d78381dd0a/D/10_016_00_000_0000.json',sha256=h(b('candidate-results.json')),bytes=len(b('candidate-results.json'))),candidateRows=candidates,sd=dict(file=D+'SD.html',url='https://vote.cec.gov.tw/2026-local/zh-TW/SD/10016000000000000.html',sha256=h(b('SD.html')),bytes=len(b('SD.html')),rows=towns,timeLiteral='12/04 13:02'),td=td,districts=districts,workbook=dict(file=D+'official-precinct-workbook-10016.xls.gz',url='https://vote.cec.gov.tw/home/assets/all.zip',archiveSha256='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d',member='全國投開票所一覽表/計票/10016澎湖縣/縣表3-3-10016(澎湖縣)-115年澎湖縣鄉(鎮、市)長選舉候選人各投開票所得票數一覽表.xls',sha256=h(b('original.xls')),bytes=len(b('original.xls')),gzipSha256=h(g),gzipBytes=len(g),stationCount=len(allstations),distinctStationCount=len(set(allstations)),votesCells=allcells,trueZeroCells=zero,districts=xls),registration=dict(url='https://web.cec.gov.tw/api/file/2a659c78-10c0-4707-aca5-d7888fa290e4.pdf',sha256=h(b('registration.pdf')),bytes=len(b('registration.pdf')),physicalPages=[2],documentNumber='澎選一字第1153150128號',date='2026-11-17',names=signedNames),incumbencyRegistration=dict(url='https://web.cec.gov.tw/api/file/b3810e29-cfdc-4dc1-a21b-43713ff1928f.pdf',sha256=h(b('incumbent.pdf')),bytes=len(b('incumbent.pdf')),date='2026-09-04',rows=signedRegistration),winningNotice=dict(url='https://web.cec.gov.tw/api/file/cf5c7ab3-b2a5-4a9c-a0ed-ec3393c283f2.pdf',sha256=h(b('winners.pdf')),bytes=len(b('winners.pdf')),physicalPage=1,documentNumber='澎選一字第1153150145號',date='2026-12-04',rows=signedWins,existingArchive=win),limitations=['CEC正式DB、正式县级SD/TD表、逐站原全国XLS、签印候选/当选名册和明确登记现任互验；TaiwanVotes 2026-12-22更新索引黄健忠51.91%、杨昭武3718票46.63%、夏建成1814票82.04%与CEC一致（https://www.taiwanvotes.tw/%E5%80%99%E9%81%B8%E4%BA%BA/?n=%E9%BB%83%E5%81%A5%E5%BF%A0；https://www.taiwanvotes.tw/%E5%80%99%E9%81%B8%E4%BA%BA/?n=%E6%A5%8A%E6%98%AD%E6%AD%A6；https://www.taiwanvotes.tw/%E6%BE%8E%E6%B9%96%E7%B8%A3/%E4%B8%83%E7%BE%8E%E9%84%89/），另有旧尚未投票索引；政大未取得同粒度2026原表，不宣称三源全部齐全。','不修改原选举结果、正式地图、地理和法律边界。'])
assert (json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n').encode()==(here/'proof.json').read_bytes()
print(len(candidates),len(districts),len(allstations),allcells,zero,[d['stats'] for d in districts])
