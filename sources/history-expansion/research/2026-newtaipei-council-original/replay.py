#!/usr/bin/env python3
import json,xlrd,hashlib,gzip,re,collections,pathlib,sys
here=pathlib.Path(__file__).resolve().parent
root=here.parents[3]
proof=json.loads((here/'complete-original-source-replay-20261229.json').read_text())

h=lambda b:hashlib.sha256(b).hexdigest()
rawbytes=(root/'assets/history-2026.json').read_bytes();raw=json.loads(rawbytes); cs={c['contest_id']:c for c in raw['contests'] if c['contest_id'].startswith('council:65000:')}; cand=collections.defaultdict(list)
for c in raw['candidacies']:
 if c['contest_id'] in cs:cand[c['contest_id']].append(c)
assert len(cs)==13 and sum(map(len,cand.values()))==111
spec=[('T1','7b2f866651534cb46df965eb46833293','6ae73ce58d0a14fad5f92ac86d449595f55697cb6036d25a0dcc30e50bd418bc'),('T2','3709c6d73552f68548a6630a55e6171e','df94baee1a474440d9adb6f0dc4a65a45c1eb6014dd4e8f7a08dabd866be5833'),('T3','bdfe8872c2e3e64185a1ce0f2c6c3e19','fa24001979f1c240191e5cd6fcd5500ca62246a2013950c44ab061d36784a8cf')]
def norm(s):return re.sub(r'[\s・‧．·•.（）()]','',s).replace('黄','黃')
parties={'愛民黨':'爱民党','親民黨':'亲民党','中國國民黨':'中国国民党','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','時代力量':'时代力量','勞動黨':'劳动党','台灣綠黨':'台湾绿党','天宙和平統一家庭黨':'天宙和平统一家庭党','左翼聯盟':'左翼联盟','新黨':'新党','永久和平自然法':'永久和平自然法','社會民主黨':'社会民主党','司法改革黨':'司法改革党','小民參政歐巴桑聯盟':'小民参政欧巴桑联盟','台灣基進':'台湾基进','台聯黨':'台联党','無黨籍及未經政黨推薦':'无党籍','無':'无党籍'}
sources=[]; results={}
for typ,theme,sha in spec:
 p=root/next(x['sourceFile'] for x in proof['candidateSources'] if x['kind']==typ);b=p.read_bytes();assert h(b)==sha
 rows=json.loads(b)['65_000_00_000_0000'];sources.append({'kind':typ,'url':f'https://db.cec.gov.tw/static/elections/data/tickets/ELC/T1/{typ}/{theme}/A/65_000_00_000_0000.json','bytes':len(b),'sha256':sha,'rows':[]})
 for r in rows:
  cid=f"council:65000:{r['area_code']}"; c=next(x for x in cand[cid] if int(x['ballot_number'])==r['cand_no'])
  assert r['is_current'] in ['Y','N'] and r['cand_sex'] in ['1','2'] and r['is_victor'] in ['*','!',' ']
  assert norm(c['candidate_name_official'])==norm(r['cand_name']) and c['gender']==('男' if r['cand_sex']=='1' else '女') and c['incumbent_at_election']==(r['is_current']=='Y') and c['elected_official']==(r['is_victor'] in ['*','!']) and c['votes']==r['ticket_num'] and c['party_name_official']==parties[r['party_name']] and abs(c['vote_share']-r['ticket_percent'])<=.00501
  k=c['candidacy_id'];assert k not in results; results[k]=r
  sources[-1]['rows'].append([k,int(r['area_code']),r['cand_no'],r['cand_name'],r['cand_sex'],r['party_name'],r['ticket_num'],r['ticket_percent'],r['is_victor'],r['is_current']])
assert len(results)==111 and sum(r['is_current']=='Y' for r in results.values())==52 and sum(r['is_current']=='N' for r in results.values())==59
names=[["呂鈞鴻","游明諺","鄭宇恩","陳偉杰","陳家琪"],["陳明義","戴翎育","鄭丞宏","李宇翔","蔡佩呈","蔡淑君","張昭隆"],["甘崇緯","林秉宥","蕭夙玲","簡麗花","蔣根煌","吳奕萱","蔡健棠","陳世軒","陳岱吟","王珮宇","陳茂嘉","翁震州"],["黃桂蘭","彭佳芸","蔡政呈","李余典","陳彥廷","陳俊維","李倩萍","劉成謙","董俊良","李翁月娥","陳東雲","許宏平","邱婷蔚","王威元","顏蔚慈","陳宛毓","蕭告"],["周韋翰","山田摩衣","黃淑君","戴瑋姗","曾煥嘉","林子宇","劉美芳","林國春","陳俊諺","黃淑珍","鄧凱勛","李昆穎"],["邱烽堯","林達","陳錦錠","張志豪","金瑞龍","陳怡君","游輝宂","張嘉玲","張維倩"],["許昭興","陳以樂","蘇昭龍","羅文崇","陳鴻源"],["彭一書","呂家愷","吳昇翰","林金結","黃永昌","高乃芸","廖宜琨","洪佳君","卓冠廷","蘇泓欽","陳膺涵","吳亞倫"],["黃心華","張柏詠","游皓麟","劉哲彰","陳韋任","陳儀君","陳乃瑜","張佑輔","邸聖德"],["林裔綺"],["郭書成","何元楷","張錦豪","黃瑞傳","白珮茹","蔡美華","陳語倢","陳竹音","劉財鑫"],["忠仁‧達祿斯","吳建智咖啡哥","楊春妹","連祐崧","宋雨蓁Nikar‧Falong","吳國譽La‧Is‧Amid","蘇錦雄Paylang‧Caya"],["羅美菁","布落‧馬信","王珍珍","馬見Lahuy‧Ipin","林啟明","何應明"]]
for i,names0 in enumerate(names,1):
 cc=sorted(cand[f'council:65000:{i:02d}'],key=lambda c:int(c['ballot_number']))
 assert len(cc)==len(names0) and [norm(c['candidate_name_official']) for c in cc]==list(map(norm,names0)),(i,names0,[c['candidate_name_official'] for c in cc])
wins=[[1,"鄭宇恩","女","民主進步黨",44734],[1,"陳偉杰","男","中國國民黨",35262],[1,"呂鈞鴻","男","中國國民黨",25871],[1,"陳家琪","女","中國國民黨",21432],[2,"李宇翔","男","民主進步黨",37345],[2,"蔡淑君","女","中國國民黨",31660],[2,"戴翎育","女","民主進步黨",27186],[2,"陳明義","男","中國國民黨",25279],[2,"蔡佩呈","女","中國國民黨",20175],[3,"陳世軒","男","台灣民眾黨",59540],[3,"吳奕萱","女","民主進步黨",31807],[3,"蔣根煌","男","中國國民黨",28217],[3,"翁震州","男","民主進步黨",23674],[3,"蔡健棠","男","中國國民黨",18618],[3,"陳岱吟","女","民主進步黨",18490],[3,"林秉宥","男","民主進步黨",18269],[4,"顏蔚慈","女","民主進步黨",34856],[4,"黃桂蘭","女","中國國民黨",31069],[4,"彭佳芸","女","民主進步黨",28575],[4,"王威元","男","中國國民黨",28160],[4,"李翁月娥","女","無",24694],[4,"李倩萍","女","民主進步黨",24127],[4,"李余典","男","民主進步黨",22733],[4,"陳俊維","男","民主進步黨",22307],[4,"蔡政呈","男","中國國民黨",21499],[5,"戴瑋姗","女","民主進步黨",42731],[5,"林國春","男","中國國民黨",37286],[5,"山田摩衣","女","民主進步黨",31880],[5,"林子宇","女","台灣民眾黨",27017],[5,"黃淑君","女","民主進步黨",25031],[5,"周韋翰","男","中國國民黨",25008],[5,"鄧凱勛","男","中國國民黨",24987],[5,"曾煥嘉","男","中國國民黨",24832],[5,"陳俊諺","男","民主進步黨",24139],[6,"金瑞龍","男","中國國民黨",40469],[6,"張志豪","男","民主進步黨",29653],[6,"張維倩","女","民主進步黨",29319],[6,"張嘉玲","女","民主進步黨",28271],[6,"陳怡君","女","台灣民眾黨",28082],[6,"陳錦錠","女","中國國民黨",25776],[7,"陳以樂","男","中國國民黨",35649],[7,"羅文崇","男","民主進步黨",25912],[7,"陳鴻源","男","中國國民黨",23844],[8,"林金結","男","中國國民黨",41110],[8,"高乃芸","女","民主進步黨",35767],[8,"廖宜琨","男","民主進步黨",33489],[8,"洪佳君","女","中國國民黨",31444],[8,"彭一書","男","民主進步黨",29924],[8,"卓冠廷","男","民主進步黨",28315],[8,"吳昇翰","男","民主進步黨",28197],[8,"蘇泓欽","男","無",24908],[8,"黃永昌","男","中國國民黨",24129],[9,"陳韋任","男","民主進步黨",36846],[9,"陳乃瑜","女","民主進步黨",33727],[9,"劉哲彰","男","中國國民黨",28878],[9,"黃心華","男","中國國民黨",28835],[9,"陳儀君","女","中國國民黨",24512],[10,"林裔綺","女","民主進步黨",26162],[11,"蔡美華","女","民主進步黨",28694],[11,"何元楷","男","中國國民黨",28590],[11,"白珮茹","女","中國國民黨",26704],[11,"張錦豪","男","民主進步黨",23804],[12,"楊春妹","女","中國國民黨",5097],[12,"宋雨蓁Nikar‧Falong","女","無",3085],[12,"蘇錦雄Paylang‧Caya","男","民主進步黨",2785],[12,"吳國譽La‧Is‧Amid","男","中國國民黨",1979],[13,"馬見Lahuy‧Ipin","男","無",2727],[13,"何應明","男","中國國民黨",2319]];assert len(wins)==68
won=set()
for i,n,g,p,v in wins:
 c=next(c for c in cand[f'council:65000:{i:02d}'] if norm(c['candidate_name_official'])==norm(n))
 assert c['elected_official'] and c['gender']==g and c['party_name_official']==parties[p] and c['votes']==v
 assert c['candidacy_id'] not in won;won.add(c['candidacy_id'])
assert won=={c['candidacy_id'] for t in cand.values() for c in t if c['elected_official']} and len(won)==68
g=(root/proof['precinctWorkbook']['gzipPath']).read_bytes();assert h(g)==proof['precinctWorkbook']['gzipSha256'];b=gzip.decompress(g);assert h(b)==proof['precinctWorkbook']['memberSha256']
w=xlrd.open_workbook(file_contents=b);assert len(w.sheets())==13; num=lambda x:int(str(x).replace(',',''))
facts=[];allstations=[];cells=zero=0
for i,s in enumerate(w.sheets(),1):
 cid=f'council:65000:{i:02d}'; cc=sorted(cand[cid],key=lambda c:int(c['ballot_number'])); heads=s.row_values(2)[3:-8];n=len(heads); assert n==len(cc)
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
for fp,k in zip(sys.argv[1:6],['registration','winningNotice','quotaNotice','registrationAppendix','localResults']):
 data=pathlib.Path(fp).read_bytes();assert len(data)==proof[k]['bytes'] and h(data)==proof[k]['sha256']
print('111 official candidate rows, 68 formal winners, 13 district four statistics, exact source flags')


import subprocess
text=subprocess.check_output(['pdftotext','-f','2','-l','6','-layout',sys.argv[5],'-']).decode();district=0;rows=[]
for l in text.splitlines():
 m=re.fullmatch(r'\s*(?:第(\d+)選舉區\s+)?(\d+)\s+(.+?)\s+(男|女)\s+\d+/\d+/\d+\s+(.+?)\s+([\d,]+)\s+(是|否)\s*',l)
 if m:
  if m[1]:district=int(m[1])
  rows.append([district,int(m[2]),m[3],m[4],m[5],int(m[6].replace(',','')),m[7]=='是'])
assert rows==proof['localResults']['rows'] and len({(r[0],r[1]) for r in rows})==111
for d,n,name,sex,party,v,e in rows:
 c=next(c for c in cand[f'council:65000:{d:02d}'] if int(c['ballot_number'])==n)
 assert norm(name)==norm(c['candidate_name_official']) and sex==c['gender'] and parties[party]==c['party_name_official'] and v==c['votes'] and e==c['elected_official']
print('111 local signed results records independently parsed and reconciled')

