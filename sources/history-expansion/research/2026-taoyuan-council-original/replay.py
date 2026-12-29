#!/usr/bin/env python3
import json,xlrd,hashlib,gzip,re,collections,pathlib,sys
here=pathlib.Path(__file__).resolve().parent
root=here.parents[3]
proof=json.loads((here/'complete-original-source-replay-20261229.json').read_text())

h=lambda b:hashlib.sha256(b).hexdigest()
rawbytes=(root/'assets/history-2026.json').read_bytes();raw=json.loads(rawbytes); cs={c['contest_id']:c for c in raw['contests'] if c['contest_id'].startswith('council:68000:')}; cand=collections.defaultdict(list)
for c in raw['candidacies']:
 if c['contest_id'] in cs:cand[c['contest_id']].append(c)
assert len(cs)==14 and sum(map(len,cand.values()))==108
spec=[('T1','7b2f866651534cb46df965eb46833293','d4b897703716917606966bd54414b25bf48e4a86b18f550c7f18863a61b84190'),('T2','3709c6d73552f68548a6630a55e6171e','cb957a0fcd4bfa243335e1188231f0a04124dcb7e0a1bda0d67b7e913d1c6d88'),('T3','bdfe8872c2e3e64185a1ce0f2c6c3e19','5c74fea4918695d80cb2466637934e96e8bd7bf2168ff09ccbd8270dc6bce08c')]
def norm(s):return re.sub(r'[\s・‧．·•.（）()]','',s).replace('黄','黃')
parties={'親民黨':'亲民党','中國國民黨':'中国国民党','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','時代力量':'时代力量','勞動黨':'劳动党','台灣綠黨':'台湾绿党','天宙和平統一家庭黨':'天宙和平统一家庭党','左翼聯盟':'左翼联盟','新黨':'新党','永久和平自然法':'永久和平自然法','社會民主黨':'社会民主党','司法改革黨':'司法改革党','小民參政歐巴桑聯盟':'小民参政欧巴桑联盟','台灣基進':'台湾基进','台聯黨':'台联党','無黨籍及未經政黨推薦':'无党籍','無':'无党籍'}
sources=[]; results={}
for typ,theme,sha in spec:
 p=root/next(x['sourceFile'] for x in proof['candidateSources'] if x['kind']==typ);b=p.read_bytes();assert h(b)==sha
 rows=json.loads(b)['68_000_00_000_0000'];sources.append({'kind':typ,'url':f'https://db.cec.gov.tw/static/elections/data/tickets/ELC/T1/{typ}/{theme}/A/68_000_00_000_0000.json','bytes':len(b),'sha256':sha,'rows':[]})
 for r in rows:
  cid=f"council:68000:{r['area_code']}"; c=next(x for x in cand[cid] if int(x['ballot_number'])==r['cand_no'])
  assert r['is_current'] in ['Y','N'] and r['cand_sex'] in ['1','2'] and r['is_victor'] in ['*','!',' ']
  assert norm(c['candidate_name_official'])==norm(r['cand_name']) and c['gender']==('男' if r['cand_sex']=='1' else '女') and c['incumbent_at_election']==(r['is_current']=='Y') and c['elected_official']==(r['is_victor'] in ['*','!']) and c['votes']==r['ticket_num'] and c['party_name_official']==parties[r['party_name']] and abs(c['vote_share']-r['ticket_percent'])<=.00501
  k=c['candidacy_id'];assert k not in results; results[k]=r
  sources[-1]['rows'].append([k,int(r['area_code']),r['cand_no'],r['cand_name'],r['cand_sex'],r['party_name'],r['ticket_num'],r['ticket_percent'],r['is_victor'],r['is_current']])
assert len(results)==108 and sum(r['is_current']=='Y' for r in results.values())==55 and sum(r['is_current']=='N' for r in results.values())==53
names=[["徐千晴","余信憲","張碩芳","凌濤","陳美梅","林政賢","黃瓊慧","沈佩玲","于北辰","黃家齊","詹江村","王妃天崩開局穿越整頓霸凌者佀廣洋","李凱倫","佀廣洋","李光達","李柏瑟","黃婉如","朱永煇","許孟祥"],["呂學記","陳泓維","李宗豪","孫韻璇","高華駿","周曉芸","林明義","江冠妤","陳雅倫"],["劉茂羣","許家睿","段林淑婷","林晏良","蔡永芳","楊朝偉","呂林小鳳","朱珍瑤"],["郭麗華","許清順","錢龍","張桂綿","劉勝全","胡家智"],["游吾和","吳文凱","徐其萬"],["徐慈檉","陳治文","李柏坊","劉儲禎","江國輝"],["彭俊豪","劉安祺","葉明月","魏筠","張曉昀","吳睿霖","劉曾玉春","梁為超","徐盛揚","張兆恩","李欣","邱奕勝","謝美英","張仲方","彭康傑","黃崇真","毛嘉慶"],["舒翠玲","黃敬平","吳正吉","羅文欽","彭柏霖","陳韋曄","劉仁照","王珮毓","白丞堯","高宇彥"],["黃盈淇","鄭淑方","周玉琴","古振豐","劉定唐","項柏翰","李家興"],["吳平娥","徐玉樹","張贊聞","劉熒隆","林昭賢"],["陳睿生","邱文威"],["許更生","張佩芸","吳進昌"],["林志強","王仙蓮","李鴻志","楊進福","陳卉蓁","張秀菊"],["邱伯倫","張倉豪","簡志偉","謝卓儒","曾庭筠","陳瑛","蘇偉恩","林秋霖"]]
for i,names0 in enumerate(names,1):
 cc=sorted(cand[f'council:68000:{i:02d}'],key=lambda c:int(c['ballot_number']))
 assert len(cc)==len(names0) and [norm(c['candidate_name_official']) for c in cc]==list(map(norm,names0)),(i,names0,[c['candidate_name_official'] for c in cc])
wins=[[1,"王妃天崩開局穿越整頓霸凌者佀廣洋","女","無",29533],[1,"黃瓊慧","女","民主進步黨",21264],[1,"凌濤","男","中國國民黨",16989],[1,"詹江村","男","中國國民黨",16186],[1,"徐千晴","女","台灣民眾黨",15931],[1,"余信憲","男","民主進步黨",15651],[1,"黃家齊","男","民主進步黨",15330],[1,"李柏瑟","女","民主進步黨",12586],[1,"陳美梅","女","中國國民黨",12121],[1,"林政賢","男","中國國民黨",11466],[1,"李凱倫","女","無",11456],[1,"張碩芳","女","中國國民黨",11438],[2,"陳雅倫","女","民主進步黨",27593],[2,"李宗豪","男","民主進步黨",17862],[2,"江冠妤","女","中國國民黨",12365],[2,"孫韻璇","女","中國國民黨",9902],[2,"林明義","男","中國國民黨",5660],[3,"蔡永芳","男","民主進步黨",18232],[3,"許家睿","男","民主進步黨",15902],[3,"朱珍瑤","女","中國國民黨",15870],[3,"楊朝偉","男","中國國民黨",15474],[3,"呂林小鳳","女","民主進步黨",12094],[4,"錢龍","男","中國國民黨",21048],[4,"胡家智","男","民主進步黨",17222],[4,"張桂綿","女","中國國民黨",14355],[4,"許清順","男","民主進步黨",12219],[5,"徐其萬","男","中國國民黨",20574],[5,"游吾和","男","民主進步黨",16353],[6,"李柏坊","男","中國國民黨",22180],[6,"陳治文","女","民主進步黨",14471],[7,"彭俊豪","男","民主進步黨",37730],[7,"邱奕勝","男","中國國民黨",20138],[7,"魏筠","女","民主進步黨",19141],[7,"劉安祺","男","中國國民黨",15509],[7,"黃崇真","男","民主進步黨",15342],[7,"梁為超","男","中國國民黨",15232],[7,"謝美英","女","無",13825],[7,"張曉昀","女","民主進步黨",12745],[7,"吳睿霖","男","中國國民黨",11797],[7,"葉明月","女","中國國民黨",11620],[7,"劉曾玉春","女","無",9886],[8,"王珮毓","女","民主進步黨",22523],[8,"黃敬平","男","中國國民黨",16668],[8,"劉仁照","男","民主進步黨",15504],[8,"舒翠玲","女","中國國民黨",15334],[8,"陳韋曄","男","中國國民黨",15269],[8,"吳正吉","男","台灣民眾黨",7854],[9,"周玉琴","女","中國國民黨",18586],[9,"項柏翰","男","民主進步黨",17695],[9,"黃盈淇","女","無",15251],[9,"鄭淑方","女","民主進步黨",13785],[10,"林昭賢","男","中國國民黨",15257],[10,"徐玉樹","男","中國國民黨",14368],[10,"張贊聞","男","民主進步黨",13623],[11,"邱文威","男","無",13982],[12,"張佩芸","女","民主進步黨",13277],[12,"吳進昌","男","中國國民黨",12241],[13,"林志強","男","民主進步黨",3269],[13,"陳卉蓁","女","中國國民黨",2943],[13,"楊進福","男","無",2855],[13,"王仙蓮","女","中國國民黨",2763],[14,"簡志偉","男","中國國民黨",3736],[14,"陳瑛","女","中國國民黨",2396],[14,"蘇偉恩","男","無",2125],[14,"曾庭筠","女","無",1883]];assert len(wins)==65
won=set()
for i,n,g,p,v in wins:
 c=next(c for c in cand[f'council:68000:{i:02d}'] if norm(c['candidate_name_official'])==norm(n))
 assert c['elected_official'] and c['gender']==g and c['party_name_official']==parties[p] and c['votes']==v
 assert c['candidacy_id'] not in won;won.add(c['candidacy_id'])
assert won=={c['candidacy_id'] for t in cand.values() for c in t if c['elected_official']} and len(won)==65
g=(root/proof['precinctWorkbook']['gzipPath']).read_bytes();assert h(g)==proof['precinctWorkbook']['gzipSha256'];b=gzip.decompress(g);assert h(b)==proof['precinctWorkbook']['memberSha256']
w=xlrd.open_workbook(file_contents=b);assert len(w.sheets())==14; num=lambda x:int(str(x).replace(',',''))
facts=[];allstations=[];cells=zero=0
for i,s in enumerate(w.sheets(),1):
 cid=f'council:68000:{i:02d}'; cc=sorted(cand[cid],key=lambda c:int(c['ballot_number'])); heads=s.row_values(2)[3:-8];n=len(heads); assert n==len(cc)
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
print('LABELS',sum(len(x['labelOnlyRows']) for x in facts))

assert sources==[{k:v for k,v in x.items() if k not in ['sourceFile','gitBlob']} for x in proof['candidateSources']]
assert names==proof['registration']['districtNames']
assert {'districts':facts,'stationRows':len(allstations),'distinctStations':len(set(allstations)),'candidateVoteCells':cells,'trueZeroCells':zero}==proof['precinctWorkbook']['replay']
assert wins==proof['winningNotice']['rows']
for fp,k in zip(sys.argv[1:4],['registration','winningNotice','quotaNotice']):
 data=pathlib.Path(fp).read_bytes();assert len(data)==proof[k]['bytes'] and h(data)==proof[k]['sha256']
print('108 official candidate rows, 65 formal winners, 14 district four statistics, exact source flags')

