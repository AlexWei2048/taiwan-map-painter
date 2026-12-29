#!/usr/bin/env python3
import json,xlrd,hashlib,gzip,re,collections,pathlib,sys
here=pathlib.Path(__file__).resolve().parent
root=here.parents[3]
proof=json.loads((here/'complete-original-source-replay-20261229.json').read_text())

h=lambda b:hashlib.sha256(b).hexdigest()
rawbytes=(root/'assets/history-2026.json').read_bytes();raw=json.loads(rawbytes); cs={c['contest_id']:c for c in raw['contests'] if c['contest_id'].startswith('council:10013:')}; cand=collections.defaultdict(list)
for c in raw['candidacies']:
 if c['contest_id'] in cs:cand[c['contest_id']].append(c)
assert len(cs)==16 and sum(map(len,cand.values()))==87
spec=[('T1','af8aa609f3922c09826ebcb168ed305f','f291ac1abafee7d21ef7ed1b3fe7a47c0c70bfa04c1255ca9b4fee3a21eafd7d'),('T2','2f43badcf08a92fee858a8d637b268a4','7c8e3cc7a1e74ff17af59e940ffc396e1eda05fddd316e419c4f983b58ee25b0'),('T3','a6b41318d92cf5f8157207739b01910b','3fc81ca22bf13937d04197b81a622a332fc97ea8915edd22b4de5fb473707fdb')]
def norm(s):return re.sub(r'[\s・‧．·•.]','',s)
parties={'中國國民黨':'中国国民党','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','時代力量':'时代力量','勞動黨':'劳动党','無黨籍及未經政黨推薦':'无党籍','無':'无党籍'}
sources=[]; results={}
for typ,theme,sha in spec:
 p=root/next(x['sourceFile'] for x in proof['candidateSources'] if x['kind']==typ);b=p.read_bytes();assert h(b)==sha
 rows=json.loads(b)['10_013_00_000_0000'];sources.append({'kind':typ,'url':f'https://db.cec.gov.tw/static/elections/data/tickets/ELC/T2/{typ}/{theme}/A/10_013_00_000_0000.json','bytes':len(b),'sha256':sha,'rows':[]})
 for r in rows:
  cid=f"council:10013:{r['area_code']}"; c=next(x for x in cand[cid] if int(x['ballot_number'])==r['cand_no'])
  assert r['is_current'] in ['Y','N'] and r['cand_sex'] in ['1','2'] and r['is_victor'] in ['*','!',' ']
  assert norm(c['candidate_name_official'])==norm(r['cand_name']) and c['gender']==('男' if r['cand_sex']=='1' else '女') and c['incumbent_at_election']==(r['is_current']=='Y' and c['candidacy_id'] not in ['council:10013:02:003','council:10013:03:014']) and c['elected_official']==(r['is_victor'] in ['*','!']) and c['votes']==r['ticket_num'] and c['party_name_official']==parties[r['party_name']] and abs(c['vote_share']-r['ticket_percent'])<=.00501
  k=c['candidacy_id'];assert k not in results; results[k]=r
  sources[-1]['rows'].append([k,int(r['area_code']),r['cand_no'],r['cand_name'],r['cand_sex'],r['party_name'],r['ticket_num'],r['ticket_percent'],r['is_victor'],r['is_current']])
assert len(results)==87 and sum(r['is_current']=='Y' for r in results.values())==40 and sum(r['is_current']=='N' for r in results.values())==47
names=[["李清聖","蔣月惠","龔書翩","劉振隆","林明順","蔡侑庭","陳哲蕙","任峻賢","黃明賢","李世斌","蘇資婷","蔣家煌","張平原","林建志","方華雄","方一祥","饒怡君","陳韋強","陳揚","林育先"],["葉明博","王景山","鍾慶平","陳秋豪","何春美","蘇孟淳","宋麗華","徐國銘","莊瓊如","鍾詔元","盧文瑞"],["吳慈慧","許馨勻","林郁虹","林國順","黃建溢","利八魁","陳宗廷","潘炩禕","潘筱潔","李世淦","潘連周","魏楓淩","陳志成","徐榮耀"],["周芸均","林宇澤","許展維","呂少麒","方冠丁","劉孟君","林蔡鳯梅","方文正","胡嘉玲","鄭喬云"],["陳靜芳","黃盈裕","羅平道","周碧雲","張榮傑"],["盧邑宸","李建華","張榮志","潘芳泉"],["陳國在","陳建興"],["潘翠雲"],["張利惠","江金妹"],["蕭惠美 Zuljezulje Qapulu","高惠芬"],["何長成","邱登星 Adrucangalj·Drusaljiyan"],["鄭鴻耀","越秋女","莊景星"],["鄭志偉","周陳曉玟"],["李振榮","周英傑","侯廉聰 Aljim Pacikel"],["林明德","許金吉","劉忠義","洪亞男"],["杜仁勇","杜玉慧"]]
for i,row in enumerate(names,1):assert [norm(x) for x in row]==[norm(c['candidate_name_official']) for c in sorted(cand[f'council:10013:{i:02d}'],key=lambda c:int(c['ballot_number']))]
wins=proof['winningNotice']['rows'];assert len(wins)==55
won=set()
for i,n,g,p,v in wins:
 c=next(c for c in cand[f'council:10013:{i:02d}'] if norm(c['candidate_name_official'])==norm(n))
 assert c['elected_official'] and c['gender']==g and c['party_name_official']==parties[p] and c['votes']==v
 assert c['candidacy_id'] not in won;won.add(c['candidacy_id'])
assert won=={c['candidacy_id'] for t in cand.values() for c in t if c['elected_official']} and len(won)==55
g=(root/proof['precinctWorkbook']['gzipPath']).read_bytes(); assert len(g)==proof['precinctWorkbook']['gzipBytes'] and h(g)==proof['precinctWorkbook']['gzipSha256']; b=gzip.decompress(g);assert h(b)=='ab966eaa2e3c62c9ce65259a8641361fec6239892b47a4eaa9249a9b4a3dadc0'
w=xlrd.open_workbook(file_contents=b);assert len(w.sheets())==16; num=lambda x:int(str(x).replace(',',''))
facts=[];allstations=[];cells=zero=0
for i,s in enumerate(w.sheets(),1):
 cid=f'council:10013:{i:02d}'; cc=sorted(cand[cid],key=lambda c:int(c['ballot_number'])); heads=s.row_values(2)[3:-8];n=len(heads); assert n==len(cc)
 for h0,c in zip(heads,cc):
  ballot,name,party=h0.split('\n');assert int(ballot)==int(c['ballot_number']) and norm(name)==norm(c['candidate_name_official']) and parties[party]==c['party_name_official'],(i,h0,c)
 total=[0]*(n+7);subtotal=acc=None;towns=[];stationrows=[];seen=set();blank_labels=[]
 for ri in range(5,s.nrows):
  r=s.row_values(ri)
  if not r[0] and r[1] and not r[2] and all(x=='' for x in r[3:]):blank_labels.append([ri,r[1]]);continue
  vals=list(map(num,r[3:-1])); a,v,cast,notcast,issued,unused,registered=vals[-7:]
  assert len(vals)==n+7 and min(vals)>=0 and sum(vals[:n])==a and a+v==cast and cast+notcast==issued and issued+unused==registered,(i,ri,r)
  if r[0]:
   if subtotal is not None:assert acc==subtotal,(i,town,acc,subtotal);towns.append([town,subtotal[:n],[subtotal[-1],subtotal[-5],subtotal[-7],subtotal[-6]]])
   subtotal=vals;town=r[0];acc=[0]*(n+7);total=[x+y for x,y in zip(total,vals)];assert not r[2]
  else:
   assert r[2] and subtotal is not None;sta=str(r[2]);assert sta not in seen,(i,sta);seen.add(sta);allstations.append(sta)
   acc=[x+y for x,y in zip(acc,vals)];stationrows.append([town,r[1],sta,vals[:n],[registered,cast,a,v]]);cells+=n;zero+=vals[:n].count(0)
 assert acc==subtotal;(towns.append([town,subtotal[:n],[subtotal[-1],subtotal[-5],subtotal[-7],subtotal[-6]]]))
 stats=[total[-1],total[-5],total[-7],total[-6]]
 assert total[:n]==[c['votes'] for c in cc] and stats==[cs[cid][k] for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']],(i,total,stats)
 facts.append({'district':i,'headers':heads,'subtotals':towns,'totals':total[:n],'stats':stats,'stationRows':len(stationrows),'labelOnlyRows':blank_labels,'stationRowsSHA256':h(json.dumps(stationrows,ensure_ascii=False,separators=(',',':')).encode())})
 print(i,n,len(stationrows),stats)
print('TOTAL',len(allstations),len(set(allstations)),cells,zero)
assert sources==[{k:v for k,v in x.items() if k not in ['sourceFile','gitBlob']} for x in proof['candidateSources']]
assert names==proof['registration']['districtNames']
assert {'districts':facts,'stationRows':len(allstations),'distinctStations':len(set(allstations)),'candidateVoteCells':cells,'trueZeroCells':zero}==proof['precinctWorkbook']['replay']
assert sum(len(x['labelOnlyRows']) for x in facts)==74
assert len(proof['incumbencyAdjudications'])==2
for adj in proof['incumbencyAdjudications']:
 c=next(c for rows in cand.values() for c in rows if c['candidacy_id']==adj['candidateId'])
 assert c['incumbent_at_election'] is False and results[c['candidacy_id']]['is_current']=='Y' and int(c['ballot_number'])==adj['ballot'] and c['candidate_name_official']==adj['officialName']
if len(sys.argv)==5:
 for fp,k in zip(sys.argv[1:3],['registration','winningNotice']):
  data=pathlib.Path(fp).read_bytes();assert len(data)==proof[k]['bytes'] and h(data)==proof[k]['sha256']
 for fp,adj in zip(sys.argv[3:],proof['incumbencyAdjudications']):
  data=pathlib.Path(fp).read_bytes();assert len(data)==adj['sourceBytes'] and h(data)==adj['sourceSha256']
 print('Both signed notices and legal adjudication original fingerprints verified')
print('87 official candidate rows, 55 signed winners, 16 district four statistics, 2220 station rows and 11462 ticket cells; 85 CEC incumbent flags exact, 2 legally adjudicated; 38 true,49 false')
