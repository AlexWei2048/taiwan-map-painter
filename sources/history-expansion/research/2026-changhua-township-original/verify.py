import json,hashlib,pathlib,re,gzip,xlrd,zipfile,sys,unicodedata
from html.parser import HTMLParser
here=pathlib.Path(__file__).resolve().parent
ROOT=here if (here/'history-2026.json').exists() else here.parents[3]/'assets'
raw=json.load(open(ROOT/'history-2026.json'))
official=json.load(open(here/'candidate-results.json'))['10_007_00_000_0000']
h=lambda b:hashlib.sha256(b).hexdigest()
D='sources/history-expansion/research/2026-changhua-township-original/'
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
party=lambda p:{'中國國民黨':'中国国民党','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','嘉意公益黨':'嘉意公益党','無黨籍及未經政黨推薦':'无党籍','無':'无党籍'}[p]
num=lambda x:int(str(x).replace(',',''))
norm=lambda x: re.sub(r'\s+','',unicodedata.normalize('NFKC',x)).replace('・','·').replace('．','·').replace('.','·').replace('‧','·').replace('•','·')
# Only exact known source orthographic variants, no general name conversion.
oldnorm=norm
norm=lambda x: {'黄永欽':'黃永欽','凃俊任':'涂俊任','許豊麟':'許豐麟'}.get(oldnorm(x),oldnorm(x))
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
signedNames=[["陳文賓","黃柏瑜"],["楊妙月","施佩妤"],["葉嘉旭","林庚壬"],["林國華","黃玉郎","鐘帷茲","黃漢皇"],["黃永欽","柯智偉"],["陳文福","黃俊源","黃椿𩃀"],["葉國雄","鄭倫杰"],["葉繼元","沈文盛"],["洪千芸","郭哲榮"],["張政岳","張裕國","涂俊任"],["陳貞妃","何炳樺"],["江宥增","蕭淑芬"],["游盛","賴茂勝","賴志銘"],["施建樑"],["張佩瑩"],["林致安","魏碩衛"],["蕭浚二"],["羅森澤","許敏適"],["顏宏霖","楊麗香"],["許杰霖","吳聰明","陳一惇"],["劉美蘭","許淑美"],["許豐麟","張景舜","張文良"],["林保玲"],["陳玉照","吳井萱"],["戴孟書","林淑女","詹光信"],["劉侑信","巫宛萍"]]
signedWins=[["陳文賓","男","中國國民黨",65785],["施佩妤","女","無",26744],["林庚壬","男","中國國民黨",29708],["黃漢皇","男","中國國民黨",5452],["黃永欽","男","無",11926],["陳文福","男","無",11057],["鄭倫杰","男","中國國民黨",10397],["葉繼元","男","民主進步黨",12374],["洪千芸","女","中國國民黨",6917],["涂俊任","男","中國國民黨",37305],["何炳樺","男","無",17889],["蕭淑芬","女","無",12363],["賴志銘","男","無",10440],["施建樑","男","中國國民黨",15650],["張佩瑩","女","無",17467],["林致安","男","無",10243],["蕭浚二","男","中國國民黨",19876],["許敏適","男","無",4441],["顏宏霖","男","無",9104],["許杰霖","男","無",8992],["劉美蘭","女","無",7939],["許豐麟","男","無",7578],["林保玲","女","無",15314],["吳井萱","女","無",4401],["詹光信","男","無",5036],["劉侑信","男","無",8482]]
if (here/'all.zip').exists():
 z=zipfile.ZipFile(here/'all.zip');member=next(n for n in z.namelist() if '10007' in n and '縣表3-3-' in n)
 original=z.read(member);arc=h(b('all.zip')); (here/'official-precinct-workbook-10007.xls.gz').write_bytes(gzip.compress(original,mtime=0))
else:
 expected=json.load(open(here/'proof.json'));member=expected['workbook']['member'];arc=expected['workbook']['archiveSha256'];original=gzip.decompress(b('official-precinct-workbook-10007.xls.gz'))
g=b('official-precinct-workbook-10007.xls.gz')
w=xlrd.open_workbook(file_contents=original);assert len(w.sheets())==26
candidates=[];districts=[];td=[];xls=[];allstations=[];allcells=zero=0
towns=rows('SD.html')[1:];assert len(towns)==26
for i,z in enumerate(towns,1):
 town=z[0]; cid='township:10007:10007'+str(i).zfill(2)+'0'
 d=next(q for q in raw['contests'] if q['contest_id']==cid);stats=[num(v) for v in z[1:5]];assert stats==[d[k] for k in fields] and d['seats']==1 and d['reserved_seats']==0
 f='TD%d.html'%i;rr=[x for x in rows(f)[1:] if len(x)==7];assert [norm(x[2]) for x in rr]==list(map(norm,signedNames[i-1])),(i,rr,signedNames[i-1])
 for x in rr:
  mark,no,name,sex,votes,rate,party0=x;no=int(no);votes=num(votes);rate=float(rate);a=next(q for q in official if q['area_name']==town and q['cand_no']==no);c=next(q for q in raw['candidacies'] if q['contest_id']==cid and int(q['ballot_number'])==no)
  assert norm(a['cand_name'])==norm(name)==norm(c['candidate_name_official']) and a['ticket_num']==votes==c['votes'] and a['ticket_percent']==rate and a['is_current'] in ['Y','N'] and c['incumbent_at_election']==(a['is_current']=='Y') and c['gender']==sex=={'1':'男','2':'女'}[a['cand_sex']] and party(party0)==party(a['party_name'])==c['party_name']==c['party_name_official'] and c['elected_official']==(mark=='◎')==(a['is_victor']=='*'),(i,a,c)
  candidates.append(dict(contestId=cid,id=c['candidacy_id'],name=c['candidate_name_official'],display=c['candidate_name'],originalName=a['cand_name'],ballot=no,gender=sex,party=party(party0),votes=c['votes'],rate=round(c['vote_share'],2),incumbent=c['incumbent_at_election'],elected=c['elected_official'],originalCurrent=a['is_current']))
 win=next(c for c in candidates if c['contestId']==cid and c['elected'])
 assert [norm(win['name']),win['gender'],win['party'],win['votes']]==[norm(signedWins[i-1][0]),signedWins[i-1][1],party(signedWins[i-1][2]),signedWins[i-1][3]]
 districts.append(dict(contestId=cid,town=town,stats=stats,candidates=len(rr),seats=1))
 td.append(dict(file=D+f,url='https://vote.cec.gov.tw/2026-local/zh-TW/TD/1000700%02d00000000.html'%i,sha256=h(b(f)),bytes=len(b(f)),rows=rr))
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
assert len(candidates)==len(official)==56 and sum(c['incumbent'] for c in candidates)==12 and len(set(c['id'] for c in candidates))==56
archive=json.load(open(ROOT/'history-2026-winner-notices.json'));win=next(x for x in archive['winnerNotices'] if x['county']=='彰化县' and x['office']=='township');assert len(win['winners'])==26
for x in win['winners']:
 c=next(c for c in candidates if c['id']==x['candidateId']);assert (c['contestId'],norm(c['name']),c['party'],c['gender'],c['votes'],c['elected'])==(x['contestId'],norm(x['name']),x['party'],x['gender'],x['votes'],True)
registration=pathlib.Path(sys.argv[1]).read_bytes() if len(sys.argv)>1 else b('registration.pdf')
winners=pathlib.Path(sys.argv[2]).read_bytes() if len(sys.argv)>2 else b('winners.pdf')
assert win['sha256']==h(winners)
proof=dict(schemaVersion=1,year=2026,office='township',county='彰化县',taskId='fab608388c1a75d9db6f0b1d',sourceVerified=True,geographyVerified=False,boundaryVerified=False,candidateSource=dict(path=D+'candidate-results.json',url='https://db.cec.gov.tw/static/elections/data/tickets/ELC/D2/00/963d06082ea06183fbd462d78381dd0a/D/10_007_00_000_0000.json',sha256=h(b('candidate-results.json')),bytes=len(b('candidate-results.json'))),candidateRows=candidates,sd=dict(file=D+'SD.html',url='https://vote.cec.gov.tw/2026-local/zh-TW/SD/10007000000000000.html',sha256=h(b('SD.html')),bytes=len(b('SD.html')),rows=towns),td=td,districts=districts,workbook=dict(file=D+'official-precinct-workbook-10007.xls.gz',url='https://vote.cec.gov.tw/home/assets/all.zip',archiveSha256=arc,member=member,sha256=h(original),bytes=len(original),gzipSha256=h(g),gzipBytes=len(g),stationCount=len(allstations),distinctStationCount=len(set(allstations)),votesCells=allcells,trueZeroCells=zero,districts=xls),registration=dict(url='https://web.cec.gov.tw/api/file/0ffb03c0-3647-4522-bca4-f678c25c7c42.pdf',article='https://web.cec.gov.tw/chec/article/66004',sha256=h(registration),bytes=len(registration),physicalPages=[1,2],documentNumber='彰選一字第1153150233號',date='2026-11-17',names=signedNames),winningNotice=dict(url=win['pdfUrl'],sha256=h(winners),bytes=len(winners),physicalPages=[1,2],documentNumber=win['documentNumber'],date=win['date'],rows=signedWins,existingArchive=win),corroboration=dict(url='https://www.cna.com.tw/news/aipl/202611305002.aspx',date='2026-11-30',secondUrl='https://udn.com/story/7325/9913474',incumbents=['林庚壬','黄永欽','何炳樺','蕭淑芬','賴志銘','張佩瑩','魏碩衛','蕭浚二','顏宏霖','許淑美','林保玲','陳玉照'],incumbentCorroboration={"林庚壬":"https://udn.com/vote2026/story/7325/9784485","黄永欽":"https://udn.com/vote2026/story/7325/9784485","何炳樺":"https://tw.news.yahoo.com/%E4%BD%95%E7%82%B3%E6%A8%BA%E9%80%A3%E4%BB%BB%E5%BD%B0%E5%8C%96%E6%BA%AA%E6%B9%96%E9%8E%AE%E9%95%B7%E6%93%98%E7%95%AB%E4%BA%A4%E9%80%9A-%E9%86%AB%E7%99%82-%E6%95%B4%E5%90%88%E6%95%99%E8%82%B2%E8%B3%87%E6%BA%90%E5%8F%8A%E9%AB%98%E9%BD%A1%E7%85%A7%E8%AD%B7%E5%8D%87%E7%B4%9A-064538517.html","蕭淑芬":"https://udn.com/news/story/7325/9820027?from=udn-catelistnews_ch2","賴志銘":"https://www.sdtv.com.tw/videodetail_tw.php?id=29856","張佩瑩":"https://udn.com/news/amp/story/7325/9739422","魏碩衛":"https://www.watchmedia01.com/archives/569023","蕭浚二":"https://www.cna.com.tw/news/aloc/202605220117.aspx","顏宏霖":"https://www.sdtv.com.tw/videodetail_tw.php?id=29734","許淑美":"https://eebulletin.cec.gov.tw/115/09%E5%BD%B0%E5%8C%96%E7%B8%A3/04%E9%84%89%E9%8E%AE%E5%B8%82%E6%B0%91%E4%BB%A3%E8%A1%A8/%E7%94%B0%E5%B0%BE%E9%84%89/%E7%94%B0%E5%B0%BE%E9%84%89%E7%AC%AC03%E9%81%B8%E8%88%89%E5%8D%80.pdf#page=1","林保玲":"https://www.cna.com.tw/news/aloc/202605220117.aspx","陳玉照":"https://udn.com/news/story/7325/9805664?from=udn-catebreaknews_ch2"},taiwanVotes='https://www.taiwanvotes.tw/%E5%BD%B0%E5%8C%96%E7%B8%A3/%E5%BD%B0%E5%8C%96%E5%B8%82/',taiwanVotesResult=['陳文賓',65785,59.01]),limitations=['仅核验源、候选身份、得票、乡镇四统计；地理和法定边界仍待核。不更改原票、身份和地图。','县原件和CEC不同接口一致；三组官方字形差异黄/黃永欽、凃/涂俊任、許豊/豐麟仅以同区、号次、得票及原件证据精确对照，不一般化改名。','TaiwanVotes彰化市结果与CEC相符；政大同粒度2026原表未取得。不宣称三源全部齐全。'])
out=(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n').encode()
if (here/'proof.json').exists():assert out==b('proof.json')
else:(here/'proof.json').write_bytes(out)
print(len(candidates),len(districts),len(allstations),len(set(allstations)),allcells,zero,[d['stats'] for d in districts])

