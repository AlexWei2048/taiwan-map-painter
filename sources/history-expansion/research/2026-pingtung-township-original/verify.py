import json,hashlib,pathlib,re,gzip,xlrd,zipfile,sys,unicodedata
from html.parser import HTMLParser
here=pathlib.Path(__file__).resolve().parent
ROOT=here if (here/'history-2026.json').exists() else here.parents[3]/'assets'
raw=json.load(open(ROOT/'history-2026.json'))
official=json.load(open(here/'candidate-results.json'))['10_013_00_000_0000']
h=lambda b:hashlib.sha256(b).hexdigest()
D='sources/history-expansion/research/2026-pingtung-township-original/'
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
oldnorm=norm
norm=lambda x: {'藍@2F97F@信':'藍聰信','藍\ue018信':'藍聰信','洪啓能':'洪啟能'}.get(oldnorm(x),oldnorm(x))
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
signedNames=[["周佳琪","梁育慈"],["張王惠雪","王建元","潘素霞","洪明江"],["黃禎祥","洪志明","陳春朝"],["尤光暉","尤光彬","盧玟欣","盧玉棟","陳文弘"],["簡天屏","李建霖","李曜丞","李和耿"],["邱佳娟","吳亮慶"],["李慧萍","廖龍依","盧重彰"],["藍聰信"],["陳明達","藍婉茜"],["蔣滿祝","林政男","柯信行","黃智麟"],["梁正翰","王樹圍"],["何秋葺","曾淼祥"],["林吉善","鍾育杰","李明宗","曾健野"],["張志誠","鍾定豪"],["王永豐","曾明輝"],["蘇清波","王立順","洪茂豐"],["阮志光","黃金樹"],["劉惠美","廖國富","蔡和清","郭建清"],["鄭慶堂","郭美妏"],["劉美吟","葉俊緯"],["賴文一"],["鄭源德","李伊展","蔡榮民"],["陳政雄","張春桂"],["余增春","古榮福"],["羅金良","洪啟能"],["謝志鴻 pasulang ruljuan","車牧勒薩以‧拉勒格安 Cemelesai Ljaljegan","謝李雲山","陳忠雄"],["巴正義"],["羅清仁"],["曾大衛","潘明福 Tivoran．Kazangilijan"],["曾譯影","陳文山","許蘭花"],["沈昉禎","柯政平"],["韋忠貞","朱宏恩"],["邵世光","林采穎","詹德行"]]
signedWins=[["周佳琪","女","中國國民黨",50243],["王建元","男","中國國民黨",13599],["黃禎祥","男","無",13394],["陳文弘","男","民主進步黨",6136],["簡天屏","男","無",10349],["邱佳娟","女","民主進步黨",9103],["李慧萍","女","無",2747],["藍聰信","男","民主進步黨",11820],["陳明達","男","民主進步黨",8525],["蔣滿祝","女","無",5535],["梁正翰","男","民主進步黨",7564],["曾淼祥","男","民主進步黨",6410],["李明宗","男","民主進步黨",12395],["張志誠","男","無",4844],["曾明輝","男","無",2895],["洪茂豐","男","無",7639],["黃金樹","男","無",10782],["廖國富","男","無",2961],["郭美妏","女","無",5170],["劉美吟","女","無",4566],["賴文一","男","無",9093],["李伊展","男","無",3806],["陳政雄","男","無",2385],["古榮福","男","無",2564],["羅金良","男","民主進步黨",1784],["車牧勒薩以‧拉勒格安 Cemelesai Ljaljegan","男","無",2527],["巴正義","男","無",2215],["羅清仁","男","中國國民黨",4146],["曾大衛","男","中國國民黨",1903],["許蘭花","女","無",2012],["沈昉禎","女","中國國民黨",1741],["韋忠貞","男","無",1759],["林采穎","女","無",1356]]
if (here/'all.zip').exists():
 z=zipfile.ZipFile(here/'all.zip');member=next(n for n in z.namelist() if '10013' in n and '縣表3-3-' in n)
 original=z.read(member);arc=h(b('all.zip')); (here/'official-precinct-workbook-10013.xls.gz').write_bytes(gzip.compress(original,mtime=0))
else:
 expected=json.load(open(here/'proof.json'));member=expected['workbook']['member'];arc=expected['workbook']['archiveSha256'];original=gzip.decompress(b('official-precinct-workbook-10013.xls.gz'))
g=b('official-precinct-workbook-10013.xls.gz')
w=xlrd.open_workbook(file_contents=original);assert len(w.sheets())==33
candidates=[];districts=[];td=[];xls=[];allstations=[];allcells=zero=0
towns=rows('SD.html')[1:];assert len(towns)==33
for i,z in enumerate(towns,1):
 town=z[0]; cid='township:10013:10013'+str(i).zfill(2)+'0'
 d=next(q for q in raw['contests'] if q['contest_id']==cid);stats=[num(v) for v in z[1:5]];assert stats==[d[k] for k in fields] and d['seats']==1 and d['reserved_seats']==0
 f='TD%d.html'%i;rr=[x for x in rows(f)[1:] if len(x)==7];assert [norm(x[2]) for x in rr]==list(map(norm,signedNames[i-1])),(i,rr,signedNames[i-1])
 for x in rr:
  mark,no,name,sex,votes,rate,party0=x;no=int(no);votes=num(votes);rate=float(rate);a=next(q for q in official if q['area_name']==town and q['cand_no']==no);c=next(q for q in raw['candidacies'] if q['contest_id']==cid and int(q['ballot_number'])==no)
  assert norm(a['cand_name'])==norm(name)==norm(c['candidate_name_official']) and a['ticket_num']==votes==c['votes'] and a['ticket_percent']==rate and a['is_current'] in ['Y','N'] and c['incumbent_at_election']==(a['is_current']=='Y') and c['gender']==sex=={'1':'男','2':'女'}[a['cand_sex']] and party(party0)==party(a['party_name'])==c['party_name']==c['party_name_official'] and c['elected_official']==(mark=='◎')==(a['is_victor']=='*'),(i,a,c)
  candidates.append(dict(contestId=cid,id=c['candidacy_id'],name=c['candidate_name_official'],display=c['candidate_name'],originalName=a['cand_name'],ballot=no,gender=sex,party=party(party0),votes=c['votes'],rate=round(c['vote_share'],2),incumbent=c['incumbent_at_election'],elected=c['elected_official'],originalCurrent=a['is_current']))
 win=next(c for c in candidates if c['contestId']==cid and c['elected'])
 assert [norm(win['name']),win['gender'],win['party'],win['votes']]==[norm(signedWins[i-1][0]),signedWins[i-1][1],party(signedWins[i-1][2]),signedWins[i-1][3]]
 districts.append(dict(contestId=cid,town=town,stats=stats,candidates=len(rr),seats=1))
 td.append(dict(file=D+f,url='https://vote.cec.gov.tw/2026-local/zh-TW/TD/1001300%02d00000000.html'%i,sha256=h(b(f)),bytes=len(b(f)),rows=rr))
 s=w.sheet_by_name(town);heads=s.row_values(2)[3:-8]; assert len(heads)==len(rr)
 for hd,r in zip(heads,rr):
  no,nm,pt=hd.split('\n');assert [int(no),norm(nm),party(pt)]==[int(r[1]),norm(r[2]),party(r[6])],(town,hd,r)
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
assert len(candidates)==len(official)==83 and sum(c['incumbent'] for c in candidates)==19 and len(set(c['id'] for c in candidates))==83
archive=json.load(open(ROOT/'history-2026-winner-notices.json'));win=next(x for x in archive['winnerNotices'] if x['county']=='屏东县' and x['office']=='township');assert len(win['winners'])==33
for x in win['winners']:
 c=next(c for c in candidates if c['id']==x['candidateId']);assert (c['contestId'],norm(c['name']),c['party'],c['gender'],c['votes'],c['elected'])==(x['contestId'],norm(x['name']),x['party'],x['gender'],x['votes'],True)
registration=pathlib.Path(sys.argv[1]).read_bytes() if len(sys.argv)>1 else b('registration.pdf')
winners=pathlib.Path(sys.argv[2]).read_bytes() if len(sys.argv)>2 else b('winners.pdf')
assert win['sha256']==h(winners)
proof=dict(schemaVersion=1,year=2026,office='township',county='屏东县',taskId='899cc63b00e8ce7ee2dfcdec',sourceVerified=True,geographyVerified=False,boundaryVerified=False,candidateSource=dict(path=D+'candidate-results.json',url='https://db.cec.gov.tw/static/elections/data/tickets/ELC/D2/00/963d06082ea06183fbd462d78381dd0a/D/10_013_00_000_0000.json',sha256=h(b('candidate-results.json')),bytes=len(b('candidate-results.json'))),candidateRows=candidates,sd=dict(file=D+'SD.html',url='https://vote.cec.gov.tw/2026-local/zh-TW/SD/10013000000000000.html',sha256=h(b('SD.html')),bytes=len(b('SD.html')),rows=towns),td=td,districts=districts,workbook=dict(file=D+'official-precinct-workbook-10013.xls.gz',url='https://vote.cec.gov.tw/home/assets/all.zip',archiveSha256=arc,member=member,sha256=h(original),bytes=len(original),gzipSha256=h(g),gzipBytes=len(g),stationCount=len(allstations),distinctStationCount=len(set(allstations)),votesCells=allcells,trueZeroCells=zero,districts=xls),registration=dict(url='https://web.cec.gov.tw/api/file/7b8e5f95-bb62-40ba-8758-abb0e5f15d74.pdf',article='https://web.cec.gov.tw/ptec/article/65863',sha256=h(registration),bytes=len(registration),physicalPages=[1,3,4],documentNumber='屏選一字第11531502361號',date='2026-11-17',names=signedNames),winningNotice=dict(url=win['pdfUrl'],sha256=h(winners),bytes=len(winners),physicalPages=[1,2],documentNumber=win['documentNumber'],date=win['date'],rows=signedWins,existingArchive=win),corroboration=dict(url='https://tw.news.yahoo.com/%E5%B1%8F%E6%9D%B1%E9%84%89%E9%8E%AE%E7%89%88%E5%9C%96%E6%B6%88%E9%95%B7-%E7%B6%A0%E9%80%B2%E8%97%8D%E9%80%80-%E6%81%86%E6%98%A5-%E9%95%B7%E6%B2%BB%E7%BF%BB%E7%9B%A4-5%E9%A6%96%E9%95%B7%E9%80%A3%E4%BB%BB%E8%90%BD%E9%A6%AC-021622443.html',date='2026-11-29',secondUrl='https://www.cna.com.tw/news/aipl/202611305002.aspx',incumbents=[c['name'] for c in candidates if c['incumbent']],incumbentCorroboration={"周佳琪":"https://tw.news.yahoo.com/%E5%B1%8F%E6%9D%B1%E9%84%89%E9%8E%AE%E7%89%88%E5%9C%96%E6%B6%88%E9%95%B7-%E7%B6%A0%E9%80%B2%E8%97%8D%E9%80%80-%E6%81%86%E6%98%A5-%E9%95%B7%E6%B2%BB%E7%BF%BB%E7%9B%A4-5%E9%A6%96%E9%95%B7%E9%80%A3%E4%BB%BB%E8%90%BD%E9%A6%AC-021622443.html","黃禎祥":"https://tw.news.yahoo.com/%E5%B1%8F%E6%9D%B1%E9%84%89%E9%8E%AE%E7%89%88%E5%9C%96%E6%B6%88%E9%95%B7-%E7%B6%A0%E9%80%B2%E8%97%8D%E9%80%80-%E6%81%86%E6%98%A5-%E9%95%B7%E6%B2%BB%E7%BF%BB%E7%9B%A4-5%E9%A6%96%E9%95%B7%E9%80%A3%E4%BB%BB%E8%90%BD%E9%A6%AC-021622443.html","李建霖":"https://tw.news.yahoo.com/%E5%B1%8F%E6%9D%B1%E9%84%89%E9%8E%AE%E7%89%88%E5%9C%96%E6%B6%88%E9%95%B7-%E7%B6%A0%E9%80%B2%E8%97%8D%E9%80%80-%E6%81%86%E6%98%A5-%E9%95%B7%E6%B2%BB%E7%BF%BB%E7%9B%A4-5%E9%A6%96%E9%95%B7%E9%80%A3%E4%BB%BB%E8%90%BD%E9%A6%AC-021622443.html","吳亮慶":"https://tw.news.yahoo.com/%E5%B1%8F%E6%9D%B1%E9%84%89%E9%8E%AE%E7%89%88%E5%9C%96%E6%B6%88%E9%95%B7-%E7%B6%A0%E9%80%B2%E8%97%8D%E9%80%80-%E6%81%86%E6%98%A5-%E9%95%B7%E6%B2%BB%E7%BF%BB%E7%9B%A4-5%E9%A6%96%E9%95%B7%E9%80%A3%E4%BB%BB%E8%90%BD%E9%A6%AC-021622443.html","藍聰信":"https://tw.news.yahoo.com/%E5%B1%8F%E7%B8%A34%E9%84%89%E9%95%B7%E9%81%B8%E8%88%89-%E7%8F%BE%E4%BB%BB%E5%90%8C%E9%A1%8D%E7%AB%B6%E9%81%B8-201000817.html","梁正翰":"https://money.udn.com/money/story/12622/9899606?from=udnamp-referralnews_ch1001artbottom","曾明輝":"https://www.cdns.com.tw/articles/1474386","洪茂豐":"https://news.tw789.net/news-6990.html","廖國富":"https://www.moi.gov.tw/LocalOfficial_Content.aspx?TYP=KND0006&_PARENT_ID=MYR11112TF0008&_TYP=MYR&n=580","鄭慶堂":"https://tw.news.yahoo.com/%E5%B1%8F%E6%9D%B1%E9%84%89%E9%8E%AE%E7%89%88%E5%9C%96%E6%B6%88%E9%95%B7-%E7%B6%A0%E9%80%B2%E8%97%8D%E9%80%80-%E6%81%86%E6%98%A5-%E9%95%B7%E6%B2%BB%E7%BF%BB%E7%9B%A4-5%E9%A6%96%E9%95%B7%E9%80%A3%E4%BB%BB%E8%90%BD%E9%A6%AC-021622443.html","劉美吟":"https://money.udn.com/money/story/125072/9889062?from=edn_related_storybottom","賴文一":"https://tw.news.yahoo.com/%E5%B1%8F%E7%B8%A34%E9%84%89%E9%95%B7%E9%81%B8%E8%88%89-%E7%8F%BE%E4%BB%BB%E5%90%8C%E9%A1%8D%E7%AB%B6%E9%81%B8-201000817.html","陳政雄":"https://tw.news.yahoo.com/%E5%B1%8F%E5%8D%973%E9%84%89%E6%8E%80-%E5%89%8D%E4%BB%BB%E5%9B%9E%E9%8D%8B-%E6%88%B0-%E8%BB%8A%E5%9F%8E-%E6%9E%8B%E5%B1%B1-012303161.html","古榮福":"https://www.cna.com.tw/news/asoc/202612160371.aspx","羅金良":"https://tw.news.yahoo.com/%E5%B1%8F%E5%8D%973%E9%84%89%E6%8E%80-%E5%89%8D%E4%BB%BB%E5%9B%9E%E9%8D%8B-%E6%88%B0-%E8%BB%8A%E5%9F%8E-%E6%9E%8B%E5%B1%B1-012303161.html","巴正義":"https://tw.news.yahoo.com/%E5%B1%8F%E7%B8%A34%E9%84%89%E9%95%B7%E9%81%B8%E8%88%89-%E7%8F%BE%E4%BB%BB%E5%90%8C%E9%A1%8D%E7%AB%B6%E9%81%B8-201000817.html","羅清仁":"https://tw.news.yahoo.com/%E5%B1%8F%E7%B8%A34%E9%84%89%E9%95%B7%E9%81%B8%E8%88%89-%E7%8F%BE%E4%BB%BB%E5%90%8C%E9%A1%8D%E7%AB%B6%E9%81%B8-201000817.html","潘明福\nTivoran．Kazangilijan":"https://tw.news.yahoo.com/%E5%B1%8F%E6%9D%B1%E9%84%89%E9%8E%AE%E7%89%88%E5%9C%96%E6%B6%88%E9%95%B7-%E7%B6%A0%E9%80%B2%E8%97%8D%E9%80%80-%E6%81%86%E6%98%A5-%E9%95%B7%E6%B2%BB%E7%BF%BB%E7%9B%A4-5%E9%A6%96%E9%95%B7%E9%80%A3%E4%BB%BB%E8%90%BD%E9%A6%AC-021622443.html","朱宏恩":"https://tw.news.yahoo.com/%E5%B1%8F%E6%9D%B1%E9%84%89%E9%8E%AE%E7%89%88%E5%9C%96%E6%B6%88%E9%95%B7-%E7%B6%A0%E9%80%B2%E8%97%8D%E9%80%80-%E6%81%86%E6%98%A5-%E9%95%B7%E6%B2%BB%E7%BF%BB%E7%9B%A4-5%E9%A6%96%E9%95%B7%E9%80%A3%E4%BB%BB%E8%90%BD%E9%A6%AC-021622443.html"},taiwanVotes='https://www.taiwanvotes.tw/%E5%B1%8F%E6%9D%B1%E7%B8%A3/%E5%B1%8F%E6%9D%B1%E5%B8%82/',taiwanVotesResult=['周佳琪',50243,51.13],recountScope='https://udn.com/news/story/125082/9948621',manzhou='https://www.cna.com.tw/news/asoc/202612160371.aspx',manzhouSwornIn='https://udn.com/news/amp/story/7321/9962599',adjudication='滿州鄉古榮福選前羈押、代理，正式當選公告仍有效，媒體確認連任、未宣誓；不把當選視同就任，不因代理或未決官司改寫正式現任及得票。屏東法院六件重新計票屬村里長/鄉民代表，不涉鄉鎮市長，保留正式當選票數。'),limitations=['仅核验源、候选身份、得票、乡镇四统计；地理和法定边界仍待核。不更改原票、身份和地图。','县原件和CEC不同接口一致；原名编码藍@2F97F@信、XLS私用字U+E018与藍聰信，洪啓能与洪啟能，族语双名空白与标点仅精确对应，不一般化改名。满州未宣誓不等于当选公告撤销。','TaiwanVotes屏東市结果与CEC相符；政大同粒度2026原表未取得。不宣称三源全部齐全。'])
out=(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n').encode()
if (here/'proof.json').exists():assert out==b('proof.json')
else:(here/'proof.json').write_bytes(out)
print(len(candidates),len(districts),len(allstations),len(set(allstations)),allcells,zero,[d['stats'] for d in districts])

