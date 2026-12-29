import unicodedata,json,hashlib,pathlib,sys,re,gzip,xlrd
from html.parser import HTMLParser
from collections import defaultdict
here=pathlib.Path(__file__).resolve().parent
root=here.parents[3]
assert len(sys.argv)==6, 'provide signed registration, winners, MOI mayor, MOI rep, current bulletin originals'
external=dict(zip(['registration.pdf','winners.pdf','moi-former.html','moi-rep.html','taima-bulletin.pdf'],map(pathlib.Path,sys.argv[1:])))
actual=json.load(open(here/'proof.json'))
raw=json.load(open(root/'assets/history-2026.json'))
official=json.load(open(here/'candidate-results.json'))['10_014_00_000_0000']
h=lambda b:hashlib.sha256(b).hexdigest()
b=lambda f:external[f].read_bytes() if f in external else gzip.decompress((here/'official-precinct-workbook-10014.xls.gz').read_bytes()) if f=='original.xls' else (here/f).read_bytes()
D='sources/history-expansion/research/2026-taitung-township-original/'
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
signedNames=[["翁聖惠","陳銘風"],["謝淑貞","吳全德"],["彭成豐"],["郭宗益","許文獻"],["李維順"],["林建宏","魏瑞廷"],["田國義","葉啓煒"],["潘經裕","嚴惠美 Simoy．Sapod","李光蘭 Coko'·Ufad"],["雷明聖"],["王景昌","潘美緣"],["何富祥","王姷力"],["張全馨嵐","許耀光","余秀芳"],["胡黃廣文","胡秋琴","余光雄","胡忠義","伊藍．明基努安"],["呂聖傑","呂朝強 Simelanga．Djungacu","高勤書"],["黃漢忠","呂美惠","蔡玉玲"],["吳清美","廖金龍"]]
signedWins=[["陳銘風","男","中國國民黨",34668],["謝淑貞","女","中國國民黨",3419],["彭成豐","男","中國國民黨",3695],["郭宗益","男","中國國民黨",4718],["李維順","男","無",3341],["林建宏","男","無",2653],["葉啓煒","男","中國國民黨",2996],["李光蘭 Coko'·Ufad","女","中國國民黨",1768],["雷明聖","男","無",5551],["王景昌","男","無",1986],["王姷力","女","中國國民黨",1474],["張全馨嵐","女","中國國民黨",1500],["余光雄","男","中國國民黨",775],["高勤書","男","中國國民黨",1275],["蔡玉玲","女","中國國民黨",1247],["吳清美","女","無",1204]]
norm=lambda x:''.join(x.split()).replace('．','·').replace('・','·').replace('’',"'")
# Registration on 2026-09-04 is independently explicit and uses registration order, not ballot number.

w=xlrd.open_workbook(file_contents=b('original.xls'));assert len(w.sheets())==16
candidates=[];districts=[];td=[];xls=[];allstations=[];allcells=zero=0
towns=rows('SD.html')[1:]
assert len(towns)==16
for i,z in enumerate(towns,1):
 town=z[0]; cid='township:10014:10014'+str(i).zfill(2)+'0'
 d=next(q for q in raw['contests'] if q['contest_id']==cid);initialStats=[num(v) for v in z[1:5]];stats=initialStats;assert stats==[d[k] for k in fields] and d['seats']==1 and d['reserved_seats']==0
 f='TD%d.html'%i;rr=[x for x in rows(f)[1:] if len(x)==7];assert all(x[2] for x in rr)
 assert [norm(x[2]) for x in rr]==[norm(x) for x in signedNames[i-1]]
 for x in rr:
  mark,no,name,sex,votes,rate,party0=x;no=int(no);votes=num(votes);rate=float(rate);a=next(q for q in official if q['area_name']==town and q['cand_no']==no);c=next(q for q in raw['candidacies'] if q['contest_id']==cid and int(q['ballot_number'])==no)
  assert norm(a['cand_name'])==norm(name)==norm(c['candidate_name_official']) and a['ticket_num']==votes and c['votes']==votes and a['ticket_percent']==rate and a['is_current'] in ['Y','N'] and c['incumbent_at_election']==(a['is_current']=='Y' and not(i==9 and no==1)) and c['gender']==sex=={'1':'男','2':'女'}[a['cand_sex']] and party(party0)==party(a['party_name'])==c['party_name']==c['party_name_official'] and c['elected_official']==(mark=='◎')==(a['is_victor']=='*')
  if i==9 and no==1:assert a['is_current']=='Y' and c['incumbent_at_election'] is False
  candidates.append(dict(contestId=cid,id=c['candidacy_id'],name=c['candidate_name_official'],sourceName=a['cand_name'],display=c['candidate_name'],ballot=no,gender=sex,party=party(party0),votes=c['votes'],rate=round(c['vote_share'],2),initialVotes=votes,initialRate=rate,incumbent=c['incumbent_at_election'],elected=c['elected_official'],originalCurrent=a['is_current']))
 win=next(c for c in candidates if c['contestId']==cid and c['elected'])
 assert [norm(win['name']),win['gender'],win['party'],win['votes']]==[norm(signedWins[i-1][0]),signedWins[i-1][1],party(signedWins[i-1][2]),signedWins[i-1][3]]
 districts.append(dict(contestId=cid,town=town,stats=stats,initialStats=initialStats,candidates=len(rr),seats=1))
 td.append(dict(file=D+f,url='https://vote.cec.gov.tw/2026-local/zh-TW/TD/1001400%02d00000000.html'%i,sha256=h(b(f)),bytes=len(b(f)),rows=rr))
 s=w.sheets()[i-1];assert s.name==town;heads=s.row_values(2)[3:-8]; assert len(heads)==len(rr)
 for hd,r in zip(heads,rr):
  no,*nms,pt=hd.split('\n');assert [int(no),norm(' '.join(nms)),party(pt)]==[int(r[1]),norm(r[2]),party(r[6])]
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
assert len(candidates)==len(official)==36 and len(set(c['id'] for c in candidates))==36
g=b('official-precinct-workbook-10014.xls.gz');assert '王重仁' in b('moi-former.html').decode() and '111年度' in b('moi-former.html').decode() and '雷明聖' in b('moi-rep.html').decode() and '111年度' in b('moi-rep.html').decode()
proof=dict(schemaVersion=1,year=2026,office='township',county='台东县',taskId='4a038094ea0f36473e889e85',sourceVerified=True,geographyVerified=False,boundaryVerified=False,candidateSource=dict(path=D+'candidate-results.json',url='https://db.cec.gov.tw/static/elections/data/tickets/ELC/D2/00/963d06082ea06183fbd462d78381dd0a/D/10_014_00_000_0000.json',sha256=h(b('candidate-results.json')),bytes=len(b('candidate-results.json'))),candidateRows=candidates,sd=dict(file=D+'SD.html',url='https://vote.cec.gov.tw/2026-local/zh-TW/SD/10014000000000000.html',sha256=h(b('SD.html')),bytes=len(b('SD.html')),rows=towns),td=td,districts=districts,workbook=dict(file=D+'official-precinct-workbook-10014.xls.gz',url='https://vote.cec.gov.tw/home/assets/all.zip',archiveSha256=actual['workbook']['archiveSha256'],member='全國投開票所一覽表/計票/10014臺東縣/縣表3-3-10014(臺東縣)-115年臺東縣鄉(鎮、市)長選舉候選人各投開票所得票數一覽表.xls',sha256=h(b('original.xls')),bytes=len(b('original.xls')),gzipSha256=h(g),gzipBytes=len(g),stationCount=len(allstations),distinctStationCount=len(set(allstations)),votesCells=allcells,trueZeroCells=zero,districts=xls),registration=dict(url='https://www.ttypg.gov.tw/home/attachments/article/3800/%E3%80%8C%E8%87%BA%E6%9D%B1%E7%B8%A3%E7%AC%AC20%E5%B1%86%E7%B8%A3%E9%95%B7%E3%80%81%E8%87%BA%E6%9D%B1%E7%B8%A3%E8%AD%B0%E6%9C%83%E7%AC%AC21%E5%B1%86%E8%AD%B0%E5%93%A1%E5%8F%8A%E8%87%BA%E6%9D%B1%E7%B8%A3%E5%90%84%E9%84%89%E9%8E%AE%E5%B8%82%E7%AC%AC20%E5%B1%86%28%E8%87%BA%E6%9D%B1%E5%B8%82%E7%AC%AC14%E5%B1%86%29%E9%84%89%E9%8E%AE%E5%B8%82.pdf',sha256=h(b('registration.pdf')),bytes=len(b('registration.pdf')),physicalPages=[2],documentNumber='東選一字第1153150159號',date='2026-11-17',names=signedNames),incumbencyAdjudication=dict(candidateId='township:10014:10014090:001',name='雷明聖',originalCurrent='Y',formalIncumbent=False,moiMayorUrl='https://www.moi.gov.tw/LocalOfficial_Content.aspx?TYP=KND0006&_PARENT_ID=MYR10712VF0012&_TYP=MYR&n=580',moiMayorSha256=h(b('moi-former.html')),moiMayorBytes=len(b('moi-former.html')),moiRepUrl='https://www.moi.gov.tw/LocalOfficial_Content.aspx?TYP=KND0003&_PARENT_ID=ER11112VC00095&_TYP=REP&n=575',moiRepSha256=h(b('moi-rep.html')),moiRepBytes=len(b('moi-rep.html')),bulletinUrl='https://eebulletin.cec.gov.tw/115/14%E8%87%BA%E6%9D%B1%E7%B8%A3/03%E9%84%89%E9%8E%AE%E5%B8%82%E9%95%B7/%E5%A4%AA%E9%BA%BB%E9%87%8C%E9%84%89%E7%AC%AC20%E5%B1%86%E9%84%89%E9%95%B7%E9%81%B8%E8%89%89%E5%85%AC%E5%A0%B1.pdf',bulletinSha256=h(b('taima-bulletin.pdf')),bulletinBytes=len(b('taima-bulletin.pdf')),basis='内政部111年度正式乡长王重仁、乡民代表雷明圣；当届公报列雷明圣第20、21、22届乡民代表；12月25日新任雷明圣就职，原CEC标志Y保留。'),winningNotice=dict(url='https://web.cec.gov.tw/api/file/f8d7cffc-5e4e-4338-a015-aa4576040d71.pdf',sha256=h(b('winners.pdf')),bytes=len(b('winners.pdf')),physicalPages=[1,2],documentNumber='東選一字第1153150184號',date='2026-12-04',rows=signedWins),limitations=['CEC静态DB、正式全县SD/16TD、全县逐站原XLS、签印候选/当选原件共同核验；太麻里雷明圣现任差异由内政部正式两职名册和当届公报独立裁定，不从上届当选推定。','候选人原印换行与间隔点字形保留，无原名改写；地理和法定边界未验证。政大及TaiwanVotes同粒度完整2026全县表未取得，不宣称三源齐备。'])
assert actual==proof
print(len(candidates),len(districts),len(allstations),allcells,zero,[d['stats'] for d in districts])
