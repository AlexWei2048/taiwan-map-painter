#!/usr/bin/env python3
import json,xlrd,hashlib,gzip,re,collections,pathlib,sys
here=pathlib.Path(__file__).resolve().parent
root=here.parents[3]
proof=json.loads((here/'complete-original-source-replay-20261229.json').read_text())

h=lambda b:hashlib.sha256(b).hexdigest()
rawbytes=(root/'assets/history-2026.json').read_bytes();raw=json.loads(rawbytes); cs={c['contest_id']:c for c in raw['contests'] if c['contest_id'].startswith('council:10007:')}; cand=collections.defaultdict(list)
for c in raw['candidacies']:
 if c['contest_id'] in cs:cand[c['contest_id']].append(c)
assert len(cs)==10 and sum(map(len,cand.values()))==86
spec=[('T1','af8aa609f3922c09826ebcb168ed305f','08c65c2583aa8820acbc23102cca8ed9601a62acb5f22d2f6c057525156ec85a'),('T2','2f43badcf08a92fee858a8d637b268a4','20cf75efd2e7161ba65f7b990168958b178b570e03099f630485c337b6125078'),('T3','a6b41318d92cf5f8157207739b01910b','5391d2e08a7c7b9388a1f6718e562190e1c3070c3448a866398e7c1a01a5ef61')]
def norm(s):return re.sub(r'[\s・‧．·•.]','',s)
parties={'中國國民黨':'中国国民党','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','時代力量':'时代力量','勞動黨':'劳动党','無黨籍及未經政黨推薦':'无党籍','無':'无党籍'}
sources=[]; results={}
for typ,theme,sha in spec:
 p=root/next(x['sourceFile'] for x in proof['candidateSources'] if x['kind']==typ);b=p.read_bytes();assert h(b)==sha
 rows=json.loads(b)['10_007_00_000_0000'];sources.append({'kind':typ,'url':f'https://db.cec.gov.tw/static/elections/data/tickets/ELC/T2/{typ}/{theme}/A/10_007_00_000_0000.json','bytes':len(b),'sha256':sha,'rows':[]})
 for r in rows:
  cid=f"council:10007:{r['area_code']}"; c=next(x for x in cand[cid] if int(x['ballot_number'])==r['cand_no'])
  assert r['is_current'] in ['Y','N'] and r['cand_sex'] in ['1','2'] and r['is_victor'] in ['*','!',' ']
  assert norm(c['candidate_name_official'])==norm(r['cand_name']) and c['gender']==('男' if r['cand_sex']=='1' else '女') and c['incumbent_at_election']==(r['is_current']=='Y') and c['elected_official']==(r['is_victor'] in ['*','!']) and c['votes']==r['ticket_num'] and c['party_name_official']==parties[r['party_name']] and abs(c['vote_share']-r['ticket_percent'])<=.00501
  k=c['candidacy_id'];assert k not in results; results[k]=r
  sources[-1]['rows'].append([k,int(r['area_code']),r['cand_no'],r['cand_name'],r['cand_sex'],r['party_name'],r['ticket_num'],r['ticket_percent'],r['is_victor'],r['is_current']])
assert len(results)==86 and sum(r['is_current']=='Y' for r in results.values())==40 and sum(r['is_current']=='N' for r in results.values())==46
names=[["許雅琳","許原龍","陳銌銌","温芝樺","莊陞漢","黃玉如","黃千宴","顧勝敏","白玉如","李成濟","林世賢","林世明","吳韋達","楊子賢","謝宗樺"],["楊竣程","凃淑媚","蔣煙燈","藍駿宇","林英嘉","蔡匡威","許志宏","王信筌","郭燕陵"],["蘇智弦","蕭文雄","柯振杯","曾煥燁","周君綾","林明鴻","鍾雅茹","林宗翰","王國忠","林小琪"],["游筑凱","張雪如","陳秋蓉","張愉婕","曹嘉豪","賴澤民","張詩怡","張欣倩","黃正盛","劉惠娟","林俊毅","張詠勝","詹雅婷"],["許文萍","黃佳惠","楊仁彬","陳玉姫","劉珊伶","張春洋"],["蕭妤亘","彭世和","詹琬惠","蕭岳倫","許書維","鄭俊雄"],["鄭朝元","江熊一楓","謝典霖","李浩誠","劉淑芳","杜懿彩","陳世凱","李俊諭"],["張國棟","洪騰明","謝淑如","黄淑儀","洪雅婷","吳淑娟","曾温泉","洪子超","洪健興"],["陳明義","陳榮妹"],["謝秀美","張瑋婷","高采翎","肯當．迪洛安","王昌智 Mac Lunai","高世鴻","金凱傑 Ilia．Nangavulan","吳秋祿"]]
for i,row in enumerate(names,1):assert [norm(x) for x in row]==[norm(c['candidate_name_official']) for c in sorted(cand[f'council:10007:{i:02d}'],key=lambda c:int(c['ballot_number']))]
wins=[[1,"林世賢","男","民主進步黨",14470],[1,"楊子賢","男","民主進步黨",14024],[1,"林世明","男","民主進步黨",13402],[1,"許雅琳","女","民主進步黨",12571],[1,"許原龍","男","中國國民黨",12245],[1,"温芝樺","女","中國國民黨",11100],[1,"吳韋達","男","台灣民眾黨",10481],[1,"李成濟","男","民主進步黨",10107],[1,"顧勝敏","男","中國國民黨",8848],[1,"謝宗樺","男","無",7984],[1,"白玉如","女","中國國民黨",7459],[1,"黃千宴","女","中國國民黨",7059],[2,"藍駿宇","男","民主進步黨",14293],[2,"許志宏","男","中國國民黨",12053],[2,"郭燕陵","女","無",11785],[2,"凃淑媚","女","中國國民黨",10664],[2,"林英嘉","男","無",9547],[2,"王信筌","男","中國國民黨",8252],[2,"蔣煙燈","男","民主進步黨",7693],[3,"蘇智弦","男","台灣民眾黨",11556],[3,"周君綾","女","民主進步黨",10405],[3,"林小琪","女","中國國民黨",10090],[3,"林明鴻","男","無",8796],[3,"鍾雅茹","女","中國國民黨",6736],[3,"林宗翰","男","無",6617],[4,"游筑凱","男","中國國民黨",14608],[4,"陳秋蓉","女","民主進步黨",11796],[4,"張愉婕","女","中國國民黨",11408],[4,"張欣倩","女","民主進步黨",11284],[4,"賴澤民","男","民主進步黨",9849],[4,"詹雅婷","女","無",9532],[4,"曹嘉豪","男","中國國民黨",7435],[4,"張雪如","女","台灣民眾黨",7258],[4,"張詠勝","男","中國國民黨",6264],[5,"劉珊伶","女","民主進步黨",15379],[5,"許文萍","女","無",14793],[5,"陳玉姫","女","中國國民黨",10582],[5,"黃佳惠","女","中國國民黨",9904],[5,"張春洋","男","無",9241],[6,"蕭妤亘","女","中國國民黨",11167],[6,"鄭俊雄","男","中國國民黨",9829],[6,"詹琬惠","女","民主進步黨",9257],[6,"彭世和","男","中國國民黨",8547],[7,"李俊諭","男","民主進步黨",11736],[7,"謝典霖","男","中國國民黨",11060],[7,"杜懿彩","女","無",9124],[7,"李浩誠","男","中國國民黨",7813],[7,"劉淑芳","女","中國國民黨",7689],[8,"曾温泉","男","中國國民黨",12102],[8,"洪子超","男","民主進步黨",10358],[8,"張國棟","男","中國國民黨",9135],[8,"洪騰明","男","民主進步黨",8058],[8,"吳淑娟","女","無",5870],[9,"陳榮妹","女","中國國民黨",902],[10,"張瑋婷","女","中國國民黨",439]];assert len(wins)==55
won=set()
for i,n,g,p,v in wins:
 c=next(c for c in cand[f'council:10007:{i:02d}'] if norm(c['candidate_name_official'])==norm(n))
 assert c['elected_official'] and c['gender']==g and c['party_name_official']==parties[p] and c['votes']==v
 assert c['candidacy_id'] not in won;won.add(c['candidacy_id'])
assert won=={c['candidacy_id'] for t in cand.values() for c in t if c['elected_official']} and len(won)==55
g=(root/proof['precinctWorkbook']['gzipPath']).read_bytes(); assert len(g)==proof['precinctWorkbook']['gzipBytes'] and h(g)==proof['precinctWorkbook']['gzipSha256']; b=gzip.decompress(g);assert h(b)=='3bf86d6fa07824ed2267536e88fe9e31650b2f91733a5ca3bff3dd2856c5cf10'
w=xlrd.open_workbook(file_contents=b);assert len(w.sheets())==10; num=lambda x:int(str(x).replace(',',''))
facts=[];allstations=[];cells=zero=0
for i,s in enumerate(w.sheets(),1):
 cid=f'council:10007:{i:02d}'; cc=sorted(cand[cid],key=lambda c:int(c['ballot_number'])); heads=s.row_values(2)[3:-8];n=len(heads); assert n==len(cc)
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
print('86 official candidate rows, 55 signed winners, 10 district four statistics, exact source flags')
