#!/usr/bin/env python3
import json,xlrd,hashlib,gzip,re,collections,pathlib,sys
here=pathlib.Path(__file__).resolve().parent
root=here.parents[3]
proof=json.loads((here/'complete-original-source-replay-20261229.json').read_text())

h=lambda b:hashlib.sha256(b).hexdigest()
rawbytes=(root/'assets/history-2026.json').read_bytes();raw=json.loads(rawbytes); cs={c['contest_id']:c for c in raw['contests'] if c['contest_id'].startswith('council:64000:')}; cand=collections.defaultdict(list)
for c in raw['candidacies']:
 if c['contest_id'] in cs:cand[c['contest_id']].append(c)
assert len(cs)==15 and sum(map(len,cand.values()))==101
spec=[('T1','7b2f866651534cb46df965eb46833293','c484bc0529aa45e58d0380d505f53eeb00c7c0218f254ded5517e40046c69c9d'),('T2','3709c6d73552f68548a6630a55e6171e','8f58780b388c365e4e3d69f44babdcebb467f4c1039eb572ede8a9b973b9f742'),('T3','bdfe8872c2e3e64185a1ce0f2c6c3e19','4a186e99e6200b04203641521aa3e1110458021887098a979f46bcb641cb2f5d')]
def norm(s):return re.sub(r'[\s・‧．·•.（）()]','',s).replace('黄','黃')
parties={'中國國民黨':'中国国民党','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','時代力量':'时代力量','勞動黨':'劳动党','司法改革黨':'司法改革党','小民參政歐巴桑聯盟':'小民参政欧巴桑联盟','台灣基進':'台湾基进','台聯黨':'台联党','無黨籍及未經政黨推薦':'无党籍','無':'无党籍'}
sources=[]; results={}
for typ,theme,sha in spec:
 p=root/next(x['sourceFile'] for x in proof['candidateSources'] if x['kind']==typ);b=p.read_bytes();assert h(b)==sha
 rows=json.loads(b)['64_000_00_000_0000'];sources.append({'kind':typ,'url':f'https://db.cec.gov.tw/static/elections/data/tickets/ELC/T1/{typ}/{theme}/A/64_000_00_000_0000.json','bytes':len(b),'sha256':sha,'rows':[]})
 for r in rows:
  cid=f"council:64000:{r['area_code']}"; c=next(x for x in cand[cid] if int(x['ballot_number'])==r['cand_no'])
  assert r['is_current'] in ['Y','N'] and r['cand_sex'] in ['1','2'] and r['is_victor'] in ['*','!',' ']
  assert norm(c['candidate_name_official'])==norm(r['cand_name']) and c['gender']==('男' if r['cand_sex']=='1' else '女') and c['incumbent_at_election']==(r['is_current']=='Y') and c['elected_official']==(r['is_victor'] in ['*','!']) and c['votes']==r['ticket_num'] and c['party_name_official']==parties[r['party_name']] and abs(c['vote_share']-r['ticket_percent'])<=.00501
  k=c['candidacy_id'];assert k not in results; results[k]=r
  sources[-1]['rows'].append([k,int(r['area_code']),r['cand_no'],r['cand_name'],r['cand_sex'],r['party_name'],r['ticket_num'],r['ticket_percent'],r['is_victor'],r['is_current']])
assert len(results)==101 and sum(r['is_current']=='Y' for r in results.values())==54 and sum(r['is_current']=='N' for r in results.values())==47
names=[["李振豪","林義迪","林慧欣","鍾炳光","林富寶"],["李柏融","李亞築","黃明太","陳琳潔","鄭東元"],["方信淵","張騏晟","宋立彬","蔣黃女","黃秋媖","林志誠","黃韻涵","蔡秉璁"],["黃文志","李雅芬","白喬茵","柳淑芳","李眉蓁","李雅慧","陳玫娟","張以理","陳冠宇","陳麗珍","薛兆基","尹立"],["黃飛鳳","陳惠君","張勝富","江瑞鴻","邱俊憲","陳若翠","吳利成"],["簡煥宗","李喬如","蔡金晏","陳美雅"],["何權峰","童燕珍","林彥","黃香菽","曾俊傑","張博洋","林于凱","康裕成","鄭孟洳","黃柏霖","余聖明","黃淑美"],["黃舜杰","黃裕庭","許采蓁","湯詠瑜","黃文益","黃鈺婷","陳雅敏","鄒約翰","郭建盟"],["林智鴻","張漢忠","鄭安秝","蘇致榮","陳慧文","劉德林","李雅靜","徐尚賢","鍾易仲","鄧巧佩"],["李政憲","湯茹婷","劉仙娥","蔡武宏","張藝璉","于仙玲","鄭光峰","陳麗娜","李順進","李紘毅","吳銘賜","吳昱鋒","黃敬雅"],["洪村銘","黃天煌","邱于軒","王耀裕","李雨庭","張耀中"],["巫振興","宋紹銘","王義雄"],["陳幸富","葛姵瑩"],["洪英雄 Salizan．binkinuan","林錫閔","高忠德 Takiludun．Anu"],["金禾雅","陳奕蓁"]]
for i,row in enumerate(names,1):assert [norm(x) for x in row]==[norm(c['candidate_name_official']) for c in sorted(cand[f'council:64000:{i:02d}'],key=lambda c:int(c['ballot_number']))]
wins=[[1,"林慧欣","女","民主進步黨",16285],[1,"林富寶","男","民主進步黨",15534],[1,"林義迪","男","中國國民黨",14012],[2,"李亞築","女","中國國民黨",25184],[2,"黃明太","男","民主進步黨",22674],[2,"陳琳潔","女","民主進步黨",22154],[3,"黃韻涵","女","中國國民黨",23300],[3,"黃秋媖","女","民主進步黨",23124],[3,"蔡秉璁","男","民主進步黨",20856],[3,"宋立彬","男","中國國民黨",17168],[3,"林志誠","男","民主進步黨",16448],[4,"張以理","男","民主進步黨",28752],[4,"白喬茵","女","中國國民黨",28681],[4,"尹立","男","民主進步黨",26678],[4,"李眉蓁","女","中國國民黨",19358],[4,"李雅慧","女","民主進步黨",17537],[4,"陳麗珍","女","中國國民黨",15976],[4,"黃文志","男","民主進步黨",15172],[4,"陳玫娟","女","中國國民黨",15039],[4,"李雅芬","女","中國國民黨",14687],[5,"陳若翠","女","中國國民黨",22175],[5,"江瑞鴻","男","民主進步黨",20841],[5,"邱俊憲","男","民主進步黨",18807],[5,"張勝富","男","民主進步黨",17689],[5,"黃飛鳳","女","民主進步黨",17160],[6,"李喬如","女","民主進步黨",26306],[6,"陳美雅","女","中國國民黨",25965],[6,"簡煥宗","男","民主進步黨",23646],[6,"蔡金晏","男","中國國民黨",18532],[7,"黃柏霖","男","中國國民黨",25175],[7,"鄭孟洳","女","民主進步黨",23775],[7,"黃香菽","女","中國國民黨",23443],[7,"康裕成","女","民主進步黨",20668],[7,"何權峰","男","民主進步黨",20653],[7,"張博洋","男","無",18894],[7,"童燕珍","女","中國國民黨",12248],[7,"曾俊傑","男","無",12230],[8,"許采蓁","女","中國國民黨",26267],[8,"郭建盟","男","民主進步黨",26005],[8,"湯詠瑜","女","民主進步黨",21373],[8,"黃文益","男","民主進步黨",21234],[8,"黃鈺婷","女","中國國民黨",13547],[9,"鄧巧佩","女","民主進步黨",29382],[9,"鍾易仲","男","中國國民黨",24002],[9,"李雅靜","女","中國國民黨",21982],[9,"林智鴻","男","民主進步黨",20691],[9,"陳慧文","女","民主進步黨",19685],[9,"鄭安秝","女","中國國民黨",19160],[9,"蘇致榮","男","民主進步黨",16158],[9,"劉德林","男","中國國民黨",15145],[10,"黃敬雅","女","民主進步黨",33047],[10,"陳麗娜","女","中國國民黨",27198],[10,"鄭光峰","男","民主進步黨",26908],[10,"李順進","男","無",18053],[10,"吳銘賜","男","無",17493],[10,"湯茹婷","女","中國國民黨",17491],[10,"吳昱鋒","男","民主進步黨",14374],[11,"張耀中","男","民主進步黨",22424],[11,"邱于軒","女","中國國民黨",17012],[11,"李雨庭","女","民主進步黨",15350],[11,"黃天煌","男","中國國民黨",14529],[12,"巫振興","男","民主進步黨",2700],[13,"陳幸富","男","無",2148],[14,"高忠德 Takiludun．Anu","男","無",1412],[15,"陳奕蓁","女","中國國民黨",2384]];assert len(wins)==65
won=set()
for i,n,g,p,v in wins:
 c=next(c for c in cand[f'council:64000:{i:02d}'] if norm(c['candidate_name_official'])==norm(n))
 assert c['elected_official'] and c['gender']==g and c['party_name_official']==parties[p] and c['votes']==v
 assert c['candidacy_id'] not in won;won.add(c['candidacy_id'])
assert won=={c['candidacy_id'] for t in cand.values() for c in t if c['elected_official']} and len(won)==65
g=(root/proof['precinctWorkbook']['gzipPath']).read_bytes(); assert len(g)==proof['precinctWorkbook']['gzipBytes'] and h(g)==proof['precinctWorkbook']['gzipSha256']; b=gzip.decompress(g);assert h(b)=='8470e1739da64e77b00e308355d1f55ac88cfa09e67e8e2da9275e17bc70c350'
w=xlrd.open_workbook(file_contents=b);assert len(w.sheets())==15; num=lambda x:int(str(x).replace(',',''))
facts=[];allstations=[];cells=zero=0
for i,s in enumerate(w.sheets(),1):
 cid=f'council:64000:{i:02d}'; cc=sorted(cand[cid],key=lambda c:int(c['ballot_number'])); heads=s.row_values(2)[3:-8];n=len(heads); assert n==len(cc)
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
for x in [proof['recountReview']['officialReport'],proof['recountReview']['officialSwearing'],proof['recountReview']['officialCurrentRoster']]:
 data=(root/x['sourceFile']).read_bytes();assert len(data)==x['bytes'] and h(data)==x['sha256']
assert '桃源區第4屆直轄市原住民區區長候選人' in (root/proof['recountReview']['officialReport']['sourceFile']).read_text()
assert '65位議員在台灣高雄地方法院庭長' in (root/proof['recountReview']['officialSwearing']['sourceFile']).read_text()
from html.parser import HTMLParser
class P(HTMLParser):
 def __init__(s):super().__init__();s.data=[]
 def handle_data(s,d):s.data.append(d)
p=P();p.feed((root/proof['recountReview']['officialCurrentRoster']['sourceFile']).read_text());t=' '.join(p.data)
r=[x.strip() for x in t.split('請選擇姓名關鍵字',1)[1].split('送出查詢',1)[0].splitlines() if x.strip()]
assert r==proof['recountReview']['officialCurrentRoster']['rows'] and len(r)==65 and {norm(x) for x in r}=={norm(x[1]) for x in wins}
if len(sys.argv)==4:
 b=pathlib.Path(sys.argv[3]).read_bytes();assert len(b)==proof['quotaOriginal']['bytes'] and h(b)==proof['quotaOriginal']['sha256']
print('101 official candidate rows, 65 formal winners, 15 district four statistics, exact source flags')
