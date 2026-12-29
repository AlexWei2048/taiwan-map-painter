import json,hashlib,pathlib,sys,re,gzip,xlrd
from html.parser import HTMLParser
from collections import defaultdict
here=pathlib.Path(__file__).resolve().parent
ROOT=here.parents[3]
expected=json.load(open(here/'proof.json'))
raw=json.load(open(ROOT/'assets/history-2026.json'))
official=json.load(open(here/'candidate-results.json'))['10_002_00_000_0000']
h=lambda b:hashlib.sha256(b).hexdigest()
external={k:pathlib.Path(v) for k,v in zip(['registration.pdf','winners.pdf','acting-bulletin.pdf','correction.pdf','recount-court.html'],sys.argv[1:])}
g=(here/'official-precinct-workbook-10002.xls.gz').read_bytes()
def b(f):
 if f=='original.xls':return gzip.decompress(g)
 if f in external:return external[f].read_bytes()
 return (here/f).read_bytes()
assert h(g)==expected['workbook']['gzipSha256'] and len(g)==expected['workbook']['gzipBytes']
assert h(b('original.xls'))==expected['workbook']['sha256'] and len(b('original.xls'))==expected['workbook']['bytes']
assert len(sys.argv)==6
D='sources/history-expansion/research/2026-yilan-township-original/'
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
signedNames=[["楊仟慧","陳美玲","韓瑩"],["黃適超","陳鴻禧"],["謝正信","陳金麟"],["吳立民","蔡文益"],["吳亞蓁","莊漢銘","杜國生","游見璋"],["張秋香","吳文進","張家豪","游美蘭"],["黃雯如","李筱婷"],["陳鏗芳","林松根","謝燦輝"],["羅淑惠","簡松樹"],["江淳銘","黃錫墉"],["胡文聰 watan silan","賴正蘭"],["江子文","薛秋花","游吉祥"]]
signedWins=[["陳美玲","女","中國國民黨",24741],["黃適超","男","民主進步黨",17977],["謝正信","男","民主進步黨",13852],["蔡文益","男","中國國民黨",9129],["吳亞蓁","女","民主進步黨",10243],["張家豪","男","中國國民黨",6969],["李筱婷","女","民主進步黨",10394],["陳鏗芳","男","民主進步黨",13159],["簡松樹","男","民主進步黨",13031],["黃錫墉","男","民主進步黨",6601],["賴正蘭","女","無",1936],["游吉祥","男","中國國民黨",1860]]
# Registration on 2026-09-04 is independently explicit and uses registration order, not ballot number.

w=xlrd.open_workbook(file_contents=b('original.xls'));assert len(w.sheets())==12
candidates=[];districts=[];td=[];xls=[];allstations=[];allcells=zero=0
towns=rows('SD.html')[1:]
assert len(towns)==12
for i,z in enumerate(towns,1):
 town=z[0]; cid='township:10002:10002'+str(i).zfill(2)+'0'
 d=next(q for q in raw['contests'] if q['contest_id']==cid);initialStats=[num(v) for v in z[1:5]];stats=[4796,3936,3866,70] if i==11 else initialStats;assert initialStats==[4796,3936,3870,66] if i==11 else True;assert stats==[d[k] for k in fields] and d['seats']==1 and d['reserved_seats']==0
 f='TD%d.html'%i;rr=[x for x in rows(f)[1:] if len(x)==7];assert all(x[2] for x in rr)
 assert [x[2] for x in rr]==signedNames[i-1]
 for x in rr:
  mark,no,name,sex,votes,rate,party0=x;no=int(no);votes=num(votes);rate=float(rate);a=next(q for q in official if q['area_name']==town and q['cand_no']==no);c=next(q for q in raw['candidacies'] if q['contest_id']==cid and int(q['ballot_number'])==no)
  assert a['cand_name']==name==c['candidate_name_official'] and a['ticket_num']==votes and c['votes']==votes-(2 if i==11 else 0) and a['ticket_percent']==rate and a['is_current'] in ['Y','N'] and c['incumbent_at_election']==(a['is_current']=='Y' and not(i==10 and no==1)) and c['gender']==sex=={'1':'男','2':'女'}[a['cand_sex']] and party(party0)==party(a['party_name'])==c['party_name']==c['party_name_official'] and c['elected_official']==(mark=='◎')==(a['is_victor']=='*')
  if i==10 and no==1:assert a['is_current']=='Y' and c['incumbent_at_election'] is False
  candidates.append(dict(contestId=cid,id=c['candidacy_id'],name=name,display=c['candidate_name'],ballot=no,gender=sex,party=party(party0),votes=c['votes'],rate=round(c['vote_share'],2),initialVotes=votes,initialRate=rate,incumbent=c['incumbent_at_election'],elected=c['elected_official'],originalCurrent=a['is_current']))
 win=next(c for c in candidates if c['contestId']==cid and c['elected'])
 assert [win['name'],win['gender'],win['party'],win['votes']]==[signedWins[i-1][0],signedWins[i-1][1],party(signedWins[i-1][2]),signedWins[i-1][3]-(2 if i==11 else 0)]
 districts.append(dict(contestId=cid,town=town,stats=stats,initialStats=initialStats,candidates=len(rr),seats=1))
 td.append(dict(file=D+f,url='https://vote.cec.gov.tw/2026-local/zh-TW/TD/1000200%02d00000000.html'%i,sha256=h(b(f)),bytes=len(b(f)),rows=rr))
 s=w.sheets()[i-1];assert s.name==town;heads=s.row_values(2)[3:-8]; assert len(heads)==len(rr)
 for hd,r in zip(heads,rr):
  no,nm,pt=hd.split('\n');assert [int(no),nm,party(pt)]==[int(r[1]),r[2],party(r[6])]
 total=list(map(num,s.row_values(5)[3:-1]));n=len(rr)
 assert sum(total[:n])==total[-7] and [total[-1],total[-5],total[-7],total[-6]]==initialStats and total[:n]==[num(r[4]) for r in rr]
 acc=[0]*(n+7); st=[];labels=[];seen=set()
 for ri in range(6,s.nrows):
  r=s.row_values(ri)
  if not r[0] and r[1] and not r[2] and all(x=='' for x in r[3:]):labels.append([ri,r[1]]);continue
  assert not r[0] and r[2]
  vals=list(map(num,r[3:-1]));a,v,cast,notcast,issued,unused,registered=vals[-7:]
  assert len(vals)==n+7 and min(vals)>=0 and sum(vals[:n])==a and a+v==cast and cast+notcast==issued and issued+unused==registered
  sta=str(r[2]);assert sta not in seen;seen.add(sta);allstations.append(sta); acc=[a+b for a,b in zip(acc,vals)];st.append([town,r[1],sta,vals[:n],[registered,cast,a,v]]);allcells+=n;zero+=vals[:n].count(0)
 assert acc==total
 xls.append(dict(contestId=cid,town=town,headers=heads,totals=total[:n],stats=initialStats,stationRows=len(st),labelOnlyRows=labels,stationRowsSha256=h(json.dumps(st,ensure_ascii=False,separators=(',',':')).encode())))
assert len(candidates)==len(official)==31 and sum(c['incumbent'] for c in candidates)==2 and len(set(c['id'] for c in candidates))==31
archive=json.load(open(ROOT/'assets/history-2026-winner-notices.json'));win=next(x for x in archive['winnerNotices'] if x['county']=='宜兰县' and x['office']=='township');assert len(win['winners'])==12
for x in win['winners']:
 c=next(c for c in candidates if c['id']==x['candidateId']);assert (c['contestId'],c['name'],c['party'],c['gender'],c['initialVotes'],c['elected'])==(x['contestId'],x['name'],x['party'],x['gender'],x['votes'],True)
for t in ['1號候選人胡文聰之有效票數為1932票','2號候選人賴正蘭之有效票數為1934票','無效票數為70票','用餘空白票數為860票','已領未投票數為0票']:assert t in b('recount-court.html').decode()
prov=raw['provenance']['datongCourtRecount20261207'];assert prov['countyAmendment']['sha256']==h(b('correction.pdf')) and prov['countyAmendment']['correctedVotes']==1934 and prov['countyAmendment']['fullRevisedReturnAvailable'] is False
assert gzip.decompress(g)==b('original.xls')
proof=dict(schemaVersion=1,year=2026,office='township',county='宜兰县',taskId='8d4bdcff1a5c2c639aff971a',sourceVerified=True,geographyVerified=False,boundaryVerified=False,candidateSource=dict(path=D+'candidate-results.json',url='https://db.cec.gov.tw/static/elections/data/tickets/ELC/D2/00/963d06082ea06183fbd462d78381dd0a/D/10_002_00_000_0000.json',sha256=h(b('candidate-results.json')),bytes=len(b('candidate-results.json'))),candidateRows=candidates,sd=dict(file=D+'SD.html',url='https://vote.cec.gov.tw/2026-local/zh-TW/SD/10002000000000000.html',sha256=h(b('SD.html')),bytes=len(b('SD.html')),rows=towns,timeLiteral='12/04 13:02'),td=td,districts=districts,workbook=dict(file=D+'official-precinct-workbook-10002.xls.gz',url='https://vote.cec.gov.tw/home/assets/all.zip',archiveSha256='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d',member='全國投開票所一覽表/計票/10002宜蘭縣/縣表3-3-10002(宜蘭縣)-115年宜蘭縣鄉(鎮、市)長選舉候選人各投開票所得票數一覽表.xls',sha256=h(b('original.xls')),bytes=len(b('original.xls')),gzipSha256=h(g),gzipBytes=len(g),stationCount=len(allstations),distinctStationCount=len(set(allstations)),votesCells=allcells,trueZeroCells=zero,districts=xls),registration=dict(url='https://web.cec.gov.tw/api/file/0eac43b3-05f8-4437-8ed9-e3371af9655c.pdf',sha256=h(b('registration.pdf')),bytes=len(b('registration.pdf')),physicalPages=[2],documentNumber='宜選一字第1153150209號',date='2026-11-17',names=signedNames),actingAdjudication=dict(url='https://eebulletin.cec.gov.tw/115/16%E5%AE%9C%E8%98%AD%E7%B8%A3/05%E6%9D%91%E9%87%8C%E9%95%B7/10.%E4%B8%89%E6%98%9F%E9%84%89/%E4%B8%89%E6%98%9F%E9%84%89%E7%AC%AC3%E9%81%B8%E8%88%89%E5%8D%80%E6%9D%91%E9%95%B7%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1.pdf',sha256=h(b('acting-bulletin.pdf')),bytes=len(b('acting-bulletin.pdf')),physicalPage=1,candidateId='township:10002:10002100:001',name='江淳銘',originalCurrent='Y',formalIncumbent=False,basis='2026当届官方选举公报第1页候选人经历明确三星乡公所代理乡长；依项目代理不计正式现任规则。',corroboration='https://www.sanshing.gov.tw/cp.aspx?n=5741'),recount=dict(courtUrl='https://www.judicial.gov.tw/tw/cp-1888-1662615-e4bea-1.html',courtSha256=h(b('recount-court.html')),courtBytes=len(b('recount-court.html')),courtDate='2026-12-07',courtCandidateVotes=[1932,1934],courtInvalid=70,courtUnused=860,courtIssuedNotCast=0,correctionUrl='https://web.cec.gov.tw/api/file/45b68c53-821d-41e1-8e43-921e1c436beb.pdf',correctionArticle='https://web.cec.gov.tw/ilec/article/66694',correctionSha256=h(b('correction.pdf')),correctionBytes=len(b('correction.pdf')),correctionDate='2026-12-14',correctionDocumentNumber='宜選一字第1153150248號',physicalPage=1,priorCandidateVotes=[1934,1936],priorStats=[4796,3936,3870,66],finalStats=[4796,3936,3866,70],originalStationReturnsRetained=True,fullRevisedStationReturnsUnavailable=True),winningNotice=dict(url='https://web.cec.gov.tw/api/file/ce512f8c-b815-4334-aa61-dc6541c4fc1b.pdf',sha256=h(b('winners.pdf')),bytes=len(b('winners.pdf')),physicalPage=1,documentNumber='宜選一字第1153150231號',date='2026-12-04',rows=signedWins,existingArchive=win),limitations=['CEC静态DB、正式县级SD/12TD、全县逐站原XLS、签印候选/当选原件、法院重新计票和县选委会12/14更正公告共同核验；代理乡长只按代理证据，原CEC标记Y保留。','大同原始投开票所票表与11/28原票、四统计保留，法院仅公布全乡重新计票，不估算或拆分新村里／站票；县选委会更正当选人票，不宣称完整修订表已取得。','不更改正式票数或原始图、地理及法定边界；TaiwanVotes宜兰市陈美玲24741票50.76%、罗东黄适超17977票52.79%及投票率64.20%/63.97%与CEC一致（https://www.taiwanvotes.tw/%E5%AE%9C%E8%98%AD%E7%B8%A3/%E5%AE%9C%E8%98%AD%E5%B8%82/；https://www.taiwanvotes.tw/%E5%AE%9C%E8%98%AD%E7%B8%A3/%E7%BE%85%E6%9D%B1%E9%8E%AE/）；政大同粒度2026全县表未取得，不宣称三源全部齐全。'])
assert (json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n').encode()==(here/'proof.json').read_bytes()
print(len(candidates),len(districts),len(allstations),allcells,zero,[d['stats'] for d in districts])
