#!/usr/bin/env python3
import json,xlrd,hashlib,gzip,re,collections,pathlib,sys
here=pathlib.Path(__file__).resolve().parent
root=here.parents[3]
proof=json.loads((here/'complete-original-source-replay-20261229.json').read_text())

h=lambda b:hashlib.sha256(b).hexdigest()
rawbytes=(root/'assets/history-2026.json').read_bytes();raw=json.loads(rawbytes); cs={c['contest_id']:c for c in raw['contests'] if c['contest_id'].startswith('council:63000:')}; cand=collections.defaultdict(list)
for c in raw['candidacies']:
 if c['contest_id'] in cs:cand[c['contest_id']].append(c)
assert len(cs)==8 and sum(map(len,cand.values()))==97
spec=[('T1','7b2f866651534cb46df965eb46833293','138c4c59aff9241694d8dfb905102855864b62675fe413bc1a91acb61c58d566'),('T2','3709c6d73552f68548a6630a55e6171e','ec78a42687f4ab0f496db64536671721bb6defa869f99e29d8e823a1dc9fb8f2'),('T3','bdfe8872c2e3e64185a1ce0f2c6c3e19','e8361203867adcda1a6446267f784b83db40db5abdcf8b9483ab623737145b85')]
def norm(s):return re.sub(r'[\s・‧．·•.（）()]','',s).replace('黄','黃')
parties={'中國國民黨':'中国国民党','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','時代力量':'时代力量','勞動黨':'劳动党','台灣綠黨':'台湾绿党','天宙和平統一家庭黨':'天宙和平统一家庭党','左翼聯盟':'左翼联盟','新黨':'新党','永久和平自然法':'永久和平自然法','社會民主黨':'社会民主党','司法改革黨':'司法改革党','小民參政歐巴桑聯盟':'小民参政欧巴桑联盟','台灣基進':'台湾基进','台聯黨':'台联党','無黨籍及未經政黨推薦':'无党籍','無':'无党籍'}
sources=[]; results={}
for typ,theme,sha in spec:
 p=root/next(x['sourceFile'] for x in proof['candidateSources'] if x['kind']==typ);b=p.read_bytes();assert h(b)==sha
 rows=json.loads(b)['63_000_00_000_0000'];sources.append({'kind':typ,'url':f'https://db.cec.gov.tw/static/elections/data/tickets/ELC/T1/{typ}/{theme}/A/63_000_00_000_0000.json','bytes':len(b),'sha256':sha,'rows':[]})
 for r in rows:
  cid=f"council:63000:{r['area_code']}"; c=next(x for x in cand[cid] if int(x['ballot_number'])==r['cand_no'])
  assert r['is_current'] in ['Y','N'] and r['cand_sex'] in ['1','2'] and r['is_victor'] in ['*','!',' ']
  assert norm(c['candidate_name_official'])==norm(r['cand_name']) and c['gender']==('男' if r['cand_sex']=='1' else '女') and c['incumbent_at_election']==(r['is_current']=='Y') and c['elected_official']==(r['is_victor'] in ['*','!']) and c['votes']==r['ticket_num'] and c['party_name_official']==parties[r['party_name']] and abs(c['vote_share']-r['ticket_percent'])<=.00501
  k=c['candidacy_id'];assert k not in results; results[k]=r
  sources[-1]['rows'].append([k,int(r['area_code']),r['cand_no'],r['cand_name'],r['cand_sex'],r['party_name'],r['ticket_num'],r['ticket_percent'],r['is_victor'],r['is_current']])
assert len(results)==97 and sum(r['is_current']=='Y' for r in results.values())==50 and sum(r['is_current']=='N' for r in results.values())==47
names=[["汪志冰","林杏兒","陳怡潔","陳慈慧","林世宗","紀建漢","劉致妤","賴苡任","謝閔弘","陳彥廷","侯漢廷","陳重文","鍾佩玲","張斯綱","李文","黃瀞瑩","林聖峰","林揚庭","林延鳳","陳賢蔚"],["闕枚莎","游淑慧","陳冠安","陳又新","王孝維","何恕懷","吳世正","高嘉瑜","李明賢","陳宥丞","何孟樺","黃啟彬","吳欣岱"],["許淑華","詹為元","秦慧珠","左曉明","洪健益","許甫","許原榮","戴錫欽","鄧樂強","張文潔","郭凡","李明璇","林柏勛"],["柳采葳","黃麗香","李易儒","陳炳甫","林亮君","李惠暄","朱政騏","林珍羽","林子揚","顏若芳","熊羿","陳怡君","賴俊翰","葉林傳"],["張延廷","吳志剛","陳力新","吳怡萱","徐立信","馬郁雯","鍾小平","郭昭巖","譚傳紹","張銘祐","王振庭","洪婉臻","劉耀仁","應佳妤"],["曾獻瑩","王閔生","耿葳","李柏毅","王欣儀","張維學","陳聖文","陳錦祥","陳峙穎","簡舒培","李道翔","楊植斗","張志豪","李奇峯","苗博雅","徐弘庭","鍾沛君","劉品妡"],["林筱薇 Icyang Tamana","李芳儒"],["孔垂崢 Haisul Islituan","林家豪","李傅鈺婷"]]
for i,row in enumerate(names,1):assert [norm(x) for x in row]==[norm(c['candidate_name_official']) for c in sorted(cand[f'council:63000:{i:02d}'],key=lambda c:int(c['ballot_number']))]
wins=[[1,"林延鳳","女","民主進步黨",33975],[1,"鍾佩玲","女","民主進步黨",31513],[1,"黃瀞瑩","女","台灣民眾黨",28739],[1,"張斯綱","男","中國國民黨",25268],[1,"陳慈慧","女","民主進步黨",25023],[1,"侯漢廷","男","新黨",22925],[1,"陳賢蔚","男","民主進步黨",22609],[1,"林世宗","男","民主進步黨",18140],[1,"汪志冰","女","中國國民黨",16217],[1,"陳怡潔","女","無",14575],[1,"林杏兒","女","中國國民黨",13571],[1,"林揚庭","男","中國國民黨",12032],[2,"高嘉瑜","女","民主進步黨",32057],[2,"陳又新","男","民主進步黨",29723],[2,"游淑慧","女","中國國民黨",27298],[2,"陳宥丞","男","台灣民眾黨",26684],[2,"闕枚莎","女","中國國民黨",23808],[2,"李明賢","男","中國國民黨",21229],[2,"何孟樺","女","民主進步黨",17686],[2,"陳冠安","男","中國國民黨",12691],[2,"吳世正","男","中國國民黨",11859],[3,"許淑華","女","民主進步黨",30238],[3,"詹為元","男","中國國民黨",26971],[3,"李明璇","女","中國國民黨",26437],[3,"戴錫欽","男","中國國民黨",24147],[3,"洪健益","男","民主進步黨",24101],[3,"郭凡","男","民主進步黨",23527],[3,"張文潔","女","民主進步黨",23289],[3,"許甫","男","台灣民眾黨",17522],[3,"許原榮","男","中國國民黨",15610],[4,"林亮君","女","民主進步黨",35595],[4,"陳炳甫","男","中國國民黨",25590],[4,"柳采葳","女","中國國民黨",24278],[4,"顏若芳","女","民主進步黨",24109],[4,"林珍羽","女","台灣民眾黨",19868],[4,"葉林傳","男","中國國民黨",16480],[4,"林子揚","男","民主進步黨",13284],[4,"賴俊翰","男","民主進步黨",11386],[5,"洪婉臻","女","民主進步黨",21998],[5,"徐立信","男","無",20001],[5,"吳怡萱","女","台灣民眾黨",19083],[5,"張延廷","男","中國國民黨",18868],[5,"馬郁雯","女","民主進步黨",18321],[5,"郭昭巖","女","中國國民黨",17881],[5,"吳志剛","男","中國國民黨",17353],[5,"劉耀仁","男","民主進步黨",17028],[6,"苗博雅","女","社會民主黨",51397],[6,"李柏毅","男","中國國民黨",28354],[6,"簡舒培","女","民主進步黨",22577],[6,"曾獻瑩","男","中國國民黨",22139],[6,"鍾沛君","女","中國國民黨",21936],[6,"劉品妡","女","民主進步黨",21229],[6,"張志豪","男","台灣民眾黨",19826],[6,"徐弘庭","男","中國國民黨",19360],[6,"王欣儀","女","中國國民黨",19084],[6,"耿葳","女","中國國民黨",16751],[6,"王閔生","男","民主進步黨",16697],[6,"楊植斗","男","中國國民黨",14032],[6,"陳聖文","男","民主進步黨",12936],[7,"李芳儒","男","中國國民黨",3382],[8,"李傅鈺婷","女","中國國民黨",2083]];assert len(wins)==61
won=set()
for i,n,g,p,v in wins:
 c=next(c for c in cand[f'council:63000:{i:02d}'] if norm(c['candidate_name_official'])==norm(n))
 assert c['elected_official'] and c['gender']==g and c['party_name_official']==parties[p] and c['votes']==v
 assert c['candidacy_id'] not in won;won.add(c['candidacy_id'])
assert won=={c['candidacy_id'] for t in cand.values() for c in t if c['elected_official']} and len(won)==61
g=(root/proof['precinctWorkbook']['gzipPath']).read_bytes(); assert len(g)==proof['precinctWorkbook']['gzipBytes'] and h(g)==proof['precinctWorkbook']['gzipSha256']; b=gzip.decompress(g);assert h(b)==proof['precinctWorkbook']['memberSha256']
w=xlrd.open_workbook(file_contents=b);assert len(w.sheets())==8; num=lambda x:int(str(x).replace(',',''))
facts=[];allstations=[];cells=zero=0
for i,s in enumerate(w.sheets(),1):
 cid=f'council:63000:{i:02d}'; cc=sorted(cand[cid],key=lambda c:int(c['ballot_number'])); heads=s.row_values(2)[3:-8];n=len(heads); assert n==len(cc)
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
assert wins==proof['winningNotice']['rows']
for fp,k in zip(sys.argv[1:3],['registration','winningNotice']):
 data=pathlib.Path(fp).read_bytes();assert len(data)==proof[k]['bytes'] and h(data)==proof[k]['sha256']
print('97 official candidate rows, 61 formal winners, 8 district four statistics, exact source flags')

