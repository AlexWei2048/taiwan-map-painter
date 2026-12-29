import json,hashlib,pathlib,re,gzip,xlrd,zipfile,sys,unicodedata
from html.parser import HTMLParser
here=pathlib.Path(__file__).resolve().parent
ROOT=here if (here/'history-2026.json').exists() else here.parents[3]/'assets'
raw=json.load(open(ROOT/'history-2026.json'))
official=json.load(open(here/'candidate-results.json'))['10_015_00_000_0000']
h=lambda b:hashlib.sha256(b).hexdigest()
D='sources/history-expansion/research/2026-hualien-township-original/'
def b(f):return (here/f).read_bytes()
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
party=lambda p:{'中國國民黨':'中国国民党','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','無黨籍及未經政黨推薦':'无党籍','無':'无党籍'}[p]
num=lambda x:int(str(x).replace(',',''))
norm=lambda x: re.sub(r'\s+','',unicodedata.normalize('NFKC',x)).replace('・','·').replace('．','·').replace('.','·')
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
signedNames=[['賴威任','魏嘉彥','戴于文'],['何垂珍','蕭文龍'],['邱顯達','龔文俊'],['陳柏錩','郭彩寶'],['林源富','黃金發','黃馨','邱展謙','高德安'],['劉耀宗','林品仰'],['鍾玉清','吳明修 Kaniu·Namoh','鄭桂鐘','廖翊鈞','鄭萬正Ipay-Kaeti'],['林琨富','陳天高','曾金水','林健正'],['許德志','吳萬德','陳進光'],['江東成'],['程美蓮','胡智民'],['梁光明','蘇勵明'],['田桂花','陳永光']]
signedWins=[['魏嘉彥','男','無',30857],['蕭文龍','男','中國國民黨',3343],['邱顯達','男','無',6033],['郭彩寶','女','無',5742],['黃金發','男','中國國民黨',15180],['林品仰','男','中國國民黨',6650],['廖翊鈞','男','無',3120],['林琨富','男','無',923],['吳萬德','男','無',2941],['江東成','男','無',4684],['程美蓮','女','無',5354],['梁光明','男','中國國民黨',2417],['田桂花','女','中國國民黨',1860]]
if (here/'all.zip').exists():
 z=zipfile.ZipFile(here/'all.zip');member=next(n for n in z.namelist() if '10015' in n and '縣表3-3-' in n)
 original=z.read(member);arc=h(b('all.zip')); (here/'official-precinct-workbook-10015.xls.gz').write_bytes(gzip.compress(original,mtime=0))
else:
 expected=json.load(open(here/'proof.json'));member=expected['workbook']['member'];arc=expected['workbook']['archiveSha256'];original=gzip.decompress(b('official-precinct-workbook-10015.xls.gz'))
g=b('official-precinct-workbook-10015.xls.gz')
w=xlrd.open_workbook(file_contents=original);assert len(w.sheets())==13
candidates=[];districts=[];td=[];xls=[];allstations=[];allcells=zero=0
towns=rows('SD.html')[1:];assert len(towns)==13
for i,z in enumerate(towns,1):
 town=z[0]; cid='township:10015:10015'+str(i).zfill(2)+'0'
 d=next(q for q in raw['contests'] if q['contest_id']==cid);stats=[num(v) for v in z[1:5]];assert stats==[d[k] for k in fields] and d['seats']==1 and d['reserved_seats']==0
 f='TD%d.html'%i;rr=[x for x in rows(f)[1:] if len(x)==7];assert [norm(x[2]) for x in rr]==list(map(norm,signedNames[i-1])),(i,rr,signedNames[i-1])
 for x in rr:
  mark,no,name,sex,votes,rate,party0=x;no=int(no);votes=num(votes);rate=float(rate);a=next(q for q in official if q['area_name']==town and q['cand_no']==no);c=next(q for q in raw['candidacies'] if q['contest_id']==cid and int(q['ballot_number'])==no)
  assert norm(a['cand_name'])==norm(name)==norm(c['candidate_name_official']) and a['ticket_num']==votes==c['votes'] and a['ticket_percent']==rate and a['is_current'] in ['Y','N'] and c['incumbent_at_election']==(a['is_current']=='Y') and c['gender']==sex=={'1':'男','2':'女'}[a['cand_sex']] and party(party0)==party(a['party_name'])==c['party_name']==c['party_name_official'] and c['elected_official']==(mark=='◎')==(a['is_victor']=='*'),(i,a,c)
  candidates.append(dict(contestId=cid,id=c['candidacy_id'],name=c['candidate_name_official'],display=c['candidate_name'],originalName=a['cand_name'],ballot=no,gender=sex,party=party(party0),votes=c['votes'],rate=round(c['vote_share'],2),incumbent=c['incumbent_at_election'],elected=c['elected_official'],originalCurrent=a['is_current']))
 win=next(c for c in candidates if c['contestId']==cid and c['elected'])
 assert [win['name'],win['gender'],win['party'],win['votes']]==[signedWins[i-1][0],signedWins[i-1][1],party(signedWins[i-1][2]),signedWins[i-1][3]]
 districts.append(dict(contestId=cid,town=town,stats=stats,candidates=len(rr),seats=1))
 td.append(dict(file=D+f,url='https://vote.cec.gov.tw/2026-local/zh-TW/TD/1001500%02d00000000.html'%i,sha256=h(b(f)),bytes=len(b(f)),rows=rr))
 s=w.sheet_by_name(town);heads=s.row_values(2)[3:-8]; assert len(heads)==len(rr)
 for hd,r in zip(heads,rr):
  no,nm,pt=hd.split('\n');assert [int(no),norm(nm),party(pt)]==[int(r[1]),norm(r[2]),party(r[6])]
 total=list(map(num,s.row_values(5)[3:-1]));n=len(rr)
 assert sum(total[:n])==total[-7] and [total[-1],total[-5],total[-7],total[-6]]==stats and total[:n]==[num(r[4]) for r in rr]
 acc=[0]*(n+7); st=[];labels=[];seen=set()
 for ri in range(6,s.nrows):
  r=s.row_values(ri)
  if not r[0] and r[1] and not r[2] and all(x=='' for x in r[3:]):labels.append([ri,r[1]]);continue
  assert not r[0] and r[2],(town,ri,r)
  vals=list(map(num,r[3:-1]));a,v,cast,notcast,issued,unused,registered=vals[-7:]
  assert len(vals)==n+7 and min(vals)>=0 and sum(vals[:n])==a and a+v==cast and cast+notcast==issued and issued+unused==registered
  sta=str(r[2]);assert sta not in seen;seen.add(sta);allstations.append(sta);acc=[a+b for a,b in zip(acc,vals)];st.append([town,r[1],sta,vals[:n],[registered,cast,a,v]]);allcells+=n;zero+=vals[:n].count(0)
 assert acc==total,(town,acc,total)
 xls.append(dict(contestId=cid,town=town,headers=heads,totals=total[:n],stats=stats,stationRows=len(st),labelOnlyRows=labels,stationRowsSha256=h(json.dumps(st,ensure_ascii=False,separators=(',',':')).encode())))
assert len(candidates)==len(official)==35 and sum(c['incumbent'] for c in candidates)==6 and len(set(c['id'] for c in candidates))==35
archive=json.load(open(ROOT/'history-2026-winner-notices.json'));win=next(x for x in archive['winnerNotices'] if x['county']=='花莲县' and x['office']=='township');assert len(win['winners'])==13
for x in win['winners']:
 c=next(c for c in candidates if c['id']==x['candidateId']);assert (c['contestId'],c['name'],c['party'],c['gender'],c['votes'],c['elected'])==(x['contestId'],x['name'],x['party'],x['gender'],x['votes'],True)
registration=pathlib.Path(sys.argv[1]).read_bytes() if len(sys.argv)>1 else b('registration.pdf')
winners=pathlib.Path(sys.argv[2]).read_bytes() if len(sys.argv)>2 else b('winners.pdf')
assert win['sha256']==h(winners)
proof=dict(schemaVersion=1,year=2026,office='township',county='花莲县',taskId='6b7d30c47656893b5be6ee11',sourceVerified=True,geographyVerified=False,boundaryVerified=False,candidateSource=dict(path=D+'candidate-results.json',url='https://db.cec.gov.tw/static/elections/data/tickets/ELC/D2/00/963d06082ea06183fbd462d78381dd0a/D/10_015_00_000_0000.json',sha256=h(b('candidate-results.json')),bytes=len(b('candidate-results.json'))),candidateRows=candidates,sd=dict(file=D+'SD.html',url='https://vote.cec.gov.tw/2026-local/zh-TW/SD/10015000000000000.html',sha256=h(b('SD.html')),bytes=len(b('SD.html')),rows=towns),td=td,districts=districts,workbook=dict(file=D+'official-precinct-workbook-10015.xls.gz',url='https://vote.cec.gov.tw/home/assets/all.zip',archiveSha256=arc,member=member,sha256=h(original),bytes=len(original),gzipSha256=h(g),gzipBytes=len(g),stationCount=len(allstations),distinctStationCount=len(set(allstations)),votesCells=allcells,trueZeroCells=zero,districts=xls),registration=dict(url='https://web.cec.gov.tw/api/file/6bd6ef5c-b17d-464f-9bd9-a6c216f40dd2.pdf',article='https://web.cec.gov.tw/hlec/article/65968',sha256=h(registration),bytes=len(registration),physicalPage=3,printedPage=2,date='2026-11-17',names=signedNames),winningNotice=dict(url=win['pdfUrl'],sha256=h(winners),bytes=len(winners),physicalPage=2,documentNumber=win['documentNumber'],date=win['date'],rows=signedWins,existingArchive=win),corroboration=dict(url='https://udn.com/news/story/124652/9908479',date='2026-11-29',incumbents=['魏嘉彥','吳萬德','江東成','梁光明','田桂花','龔文俊'],taiwanVotes='https://www.taiwanvotes.tw/%E8%8A%B1%E8%93%AE%E7%B8%A3/%E5%90%89%E5%AE%89%E9%84%89/',taiwanVotesResult=['黃金發',15180,35.50]),limitations=['仅核验源、候选身份、得票、乡镇四统计；地理和法定边界仍待核。不更改原票、身份和地图。','县原件及CEC不同数据接口一致，光复乡两名候选人原名换行与符号格式差异保留，选举公告为准。台灣民眾黨按正式推荐党，不按候选人过往党籍。','TaiwanVotes吉安乡结果与CEC相符；政大同粒度2026原表未取得。不宣称三源全部齐全。'])
out=(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n').encode()
if (here/'proof.json').exists():assert out==b('proof.json')
else:(here/'proof.json').write_bytes(out)
print(len(candidates),len(districts),len(allstations),len(set(allstations)),allcells,zero,[d['stats'] for d in districts])

