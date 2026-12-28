#!/usr/bin/env python3
import json,xlrd,hashlib,gzip,re,collections,pathlib,sys
here=pathlib.Path(__file__).resolve().parent
root=here.parents[3]
proof=json.loads((here/'complete-original-source-replay-20261229.json').read_text())
h=lambda b:hashlib.sha256(b).hexdigest()
raw=json.loads((root/'assets/history-2026.json').read_text()); cs={c['contest_id']:c for c in raw['contests'] if c['contest_id'].startswith('council:10004:')}; cand=collections.defaultdict(list)
for c in raw['candidacies']:
 if c['contest_id'] in cs:cand[c['contest_id']].append(c)
assert len(cs)==14 and sum(map(len,cand.values()))==68
spec=[('T1','af8aa609f3922c09826ebcb168ed305f','58795befcc799f9d713d00800abccc3c6be94a34aa74f69ec632571114a29b1d'),('T2','2f43badcf08a92fee858a8d637b268a4','7c74346769380e7af70bb00f7ccd88e665bd6b827a2761d8980d0f5ba37b84d7'),('T3','a6b41318d92cf5f8157207739b01910b','0a883bf2ed94134fbead05faf182857c40a620130a34c23d29a9dc732d920dc4')]
def norm(s):return re.sub(r'[\s・‧．·•.]','',s)
parties={'中國國民黨':'中国国民党','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','時代力量':'时代力量','勞動黨':'劳动党','無黨籍及未經政黨推薦':'无党籍','無':'无党籍'}
sources=[]; results={}
for typ,theme,sha in spec:
 p=root/next(x['sourceFile'] for x in proof['candidateSources'] if x['kind']==typ);b=p.read_bytes();assert h(b)==sha
 rows=json.loads(b)['10_004_00_000_0000'];sources.append({'kind':typ,'url':f'https://db.cec.gov.tw/static/elections/data/tickets/ELC/T2/{typ}/{theme}/A/10_004_00_000_0000.json','bytes':len(b),'sha256':sha,'rows':[]})
 for r in rows:
  cid=f"council:10004:{r['area_code']}"; c=next(x for x in cand[cid] if int(x['ballot_number'])==r['cand_no'])
  assert r['is_current'] in ['Y','N'] and r['cand_sex'] in ['1','2'] and r['is_victor'] in ['*','!',' ']
  assert norm(c['candidate_name_official'])==norm(r['cand_name']) and c['gender']==('男' if r['cand_sex']=='1' else '女') and c['incumbent_at_election']==(r['is_current']=='Y') and c['elected_official']==(r['is_victor'] in ['*','!']) and c['votes']==r['ticket_num'] and c['party_name_official']==parties[r['party_name']] and abs(c['vote_share']-r['ticket_percent'])<=.00501
  k=c['candidacy_id'];assert k not in results; results[k]=r
  sources[-1]['rows'].append([k,int(r['area_code']),r['cand_no'],r['cand_name'],r['cand_sex'],r['party_name'],r['ticket_num'],r['ticket_percent'],r['is_victor'],r['is_current']])
assert len(results)==68 and sum(r['is_current']=='Y' for r in results.values())==31 and sum(r['is_current']=='N' for r in results.values())==37
names=[['王炳漢','陳凱榮','陳秀玲','李雅芬','鄭美琴','張珈源'],['林禹佑','范揚琪','戴佩如','杜文中','邱靖雅','歐陽霆','游雅婷','朱健銘','蔡志環','邵啟月','蔡蕥鍹','范格菱','張育慈','林碩彥'],['余筱菁','羅美文','陳栢誠','賴寶鈺','戴翊如','楊勝馭','吳菊花','陳岫玫','何建樺','翁紹軒','甄克堅'],['徐勝凌','林茂青','吳傳地','張以聖','何昌臨','徐源發'],['徐瑜新','蔡澄均','羅仕琦'],['呂宛庭','黃路加','陳新源'],['張良印'],['黃正彪'],['鍾心渝','林昭錡','羅俊傑','彭余美玲','黃豪杰','上官秋燕','鄭朝鐘','林裙靜','楊昌德'],['邱坤桶','何時名'],['王辰翔','范文鴻'],['法隆伊佑','林秉君 kaying．kuying．kalang'],['曾國大 Masaw．Moto','范經生','林世偉','羅恩加','高忠正'],['張益生','張雁萍','Laling Yumin']]
for i,row in enumerate(names,1):assert [norm(x) for x in row]==[norm(c['candidate_name_official']) for c in sorted(cand[f'council:10004:{i:02d}'],key=lambda c:int(c['ballot_number']))]
wins=[[1,'張珈源','男','民主進步黨',8602],[1,'王炳漢','男','中國國民黨',7814],[1,'陳凱榮','男','中國國民黨',6638],[1,'李雅芬','女','時代力量',5398],[2,'歐陽霆','男','民主進步黨',8054],[2,'林禹佑','男','中國國民黨',7847],[2,'邱靖雅','女','中國國民黨',6704],[2,'游雅婷','女','台灣民眾黨',6187],[2,'邵啟月','女','民主進步黨',6063],[2,'朱健銘','男','無',5714],[2,'林碩彥','男','台灣民眾黨',5438],[2,'蔡蕥鍹','女','民主進步黨',4410],[2,'張育慈','女','時代力量',3991],[3,'余筱菁','女','民主進步黨',6244],[3,'陳栢誠','男','中國國民黨',4942],[3,'羅美文','男','勞動黨',4445],[3,'吳菊花','女','中國國民黨',4400],[3,'甄克堅','男','中國國民黨',4164],[4,'吳傳地','男','民主進步黨',9272],[4,'徐勝凌','男','台灣民眾黨',7108],[4,'張以聖','男','中國國民黨',7035],[5,'徐瑜新','男','中國國民黨',6092],[5,'羅仕琦','男','中國國民黨',5023],[6,'呂宛庭','女','無',8711],[6,'陳新源','男','勞動黨',6733],[7,'張良印','男','中國國民黨',7315],[8,'黃正彪','男','中國國民黨',9436],[9,'羅俊傑','男','中國國民黨',7450],[9,'鍾心渝','女','台灣民眾黨',6628],[9,'楊昌德','男','民主進步黨',6377],[9,'黃豪杰','男','中國國民黨',6301],[9,'鄭朝鐘','男','無',5849],[10,'邱坤桶','男','中國國民黨',5256],[11,'王辰翔','男','中國國民黨',4866],[12,'林秉君 kaying．kuying．kalang','女','無',998],[13,'曾國大 Masaw．Moto','男','中國國民黨',1848],[14,'張益生','男','無',2092]]
won=set()
for i,n,g,p,v in wins:
 c=next(c for c in cand[f'council:10004:{i:02d}'] if norm(c['candidate_name_official'])==norm(n))
 assert c['elected_official'] and c['gender']==g and c['party_name_official']==parties[p] and c['votes']==v
 assert c['candidacy_id'] not in won;won.add(c['candidacy_id'])
assert won=={c['candidacy_id'] for t in cand.values() for c in t if c['elected_official']} and len(won)==37
g=(root/proof['precinctWorkbook']['gzipPath']).read_bytes();b=gzip.decompress(g);assert h(b)=='c0715b52c21cd655aaa937a56f31b6c06c34fe68f372c16c627f23bf986fa8bd' and h(g)=='0060d691b7c225630619903622a1be489e229cf65b7a9cc2f8198d1de0c712e1' and gzip.decompress(g)==b
w=xlrd.open_workbook(file_contents=b);assert len(w.sheets())==14; num=lambda x:int(str(x).replace(',',''))
facts=[];allstations=[];cells=zero=0
for i,s in enumerate(w.sheets(),1):
 cid=f'council:10004:{i:02d}'; cc=sorted(cand[cid],key=lambda c:int(c['ballot_number'])); heads=s.row_values(2)[3:-8];n=len(heads); assert n==len(cc)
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
assert names==proof['registration']['districtNames'] and wins==proof['winningNotice']['rows']
assert {'districts':facts,'stationRows':len(allstations),'distinctStations':len(set(allstations)),'candidateVoteCells':cells,'trueZeroCells':zero}==proof['precinctWorkbook']['replay']
assert sum(len(x['labelOnlyRows']) for x in facts)==18
if len(sys.argv)==4:
 for f,k in [(sys.argv[1],proof['registration']),(sys.argv[2],proof['registration']['alternateText']),(sys.argv[3],proof['winningNotice'])]:
  b=pathlib.Path(f).read_bytes(); assert len(b)==k['bytes'] and h(b)==k['sha256']
 print('Three original signed/text notice byte fingerprints verified')
else: print('No PDF supplied; pass signed registration, text registration, and official winners PDFs for byte fingerprint replay.')
print('68 exact CEC candidate records/31 Y+37 N, 37 elected, 14 district official Xls 56 statistics, 1476 station rows and 6874 candidate vote cells.')
