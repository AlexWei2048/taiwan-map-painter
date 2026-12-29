#!/usr/bin/env python3
import json,xlrd,hashlib,gzip,re,collections,pathlib,sys
here=pathlib.Path(__file__).resolve().parent
root=here.parents[3]
proof=json.loads((here/'complete-original-source-replay-20261229.json').read_text())

h=lambda b:hashlib.sha256(b).hexdigest()
rawbytes=(root/'assets/history-2026.json').read_bytes();raw=json.loads(rawbytes); cs={c['contest_id']:c for c in raw['contests'] if c['contest_id'].startswith('council:67000:')}; cand=collections.defaultdict(list)
for c in raw['candidacies']:
 if c['contest_id'] in cs:cand[c['contest_id']].append(c)
assert len(cs)==13 and sum(map(len,cand.values()))==87
spec=[('T1','7b2f866651534cb46df965eb46833293','1c2ec858a91c634a433abed8dd1b1a7e9b6267c51a177bbb6a1c76eac551cf02'),('T2','3709c6d73552f68548a6630a55e6171e','9ed7e56e56774bd39f392e4a51227f22b717d030b7af04e51d92320b24f139b4'),('T3','bdfe8872c2e3e64185a1ce0f2c6c3e19','3a197cb93defeab25e492d2f93fb5ae85a882c7d94558225dc717c6a0e92687f')]
def norm(s):return re.sub(r'[\s・‧．·•.（）()]','',s).replace('黄','黃')
parties={'中國國民黨':'中国国民党','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','時代力量':'时代力量','勞動黨':'劳动党','台灣基進':'台湾基进','台聯黨':'台联党','無黨籍及未經政黨推薦':'无党籍','無':'无党籍'}
sources=[]; results={}
for typ,theme,sha in spec:
 p=root/next(x['sourceFile'] for x in proof['candidateSources'] if x['kind']==typ);b=p.read_bytes();assert h(b)==sha
 rows=json.loads(b)['67_000_00_000_0000'];sources.append({'kind':typ,'url':f'https://db.cec.gov.tw/static/elections/data/tickets/ELC/T1/{typ}/{theme}/A/67_000_00_000_0000.json','bytes':len(b),'sha256':sha,'rows':[]})
 for r in rows:
  cid=f"council:67000:{r['area_code']}"; c=next(x for x in cand[cid] if int(x['ballot_number'])==r['cand_no'])
  assert r['is_current'] in ['Y','N'] and r['cand_sex'] in ['1','2'] and r['is_victor'] in ['*','!',' ']
  assert norm(c['candidate_name_official'])==norm(r['cand_name']) and c['gender']==('男' if r['cand_sex']=='1' else '女') and c['incumbent_at_election']==(r['is_current']=='Y') and c['elected_official']==(r['is_victor'] in ['*','!']) and c['votes']==r['ticket_num'] and c['party_name_official']==parties[r['party_name']] and abs(c['vote_share']-r['ticket_percent'])<=.00501
  k=c['candidacy_id'];assert k not in results; results[k]=r
  sources[-1]['rows'].append([k,int(r['area_code']),r['cand_no'],r['cand_name'],r['cand_sex'],r['party_name'],r['ticket_num'],r['ticket_percent'],r['is_victor'],r['is_current']])
assert len(results)==87 and sum(r['is_current']=='Y' for r in results.values())==47 and sum(r['is_current']=='N' for r in results.values())==40
names=[["陳詩薇","張新斛","侯陸太","沈家鳳","趙昆原","王宣貿","李宗翰","蔡育輝"],["王詩媛","蔡秋蘭","蔡蘇秋金","陳昆和","謝舒凡","方一峰"],["吳通龍","陳秋宏","施朝清","尤淨寬"],["賴懋慶","周奕齊"],["陳碧玉","李文俊","廖俊道","李偉智","林志展","余柷青","李佳蓉"],["蔡麗青","郭信良","林緯","唐儀靜","邱昭勝","黃麗招","郭品辰","李中岑","姚正玉"],["林燕祝","吳依潔","楊中成","卞宗康","朱正軒","林乃立","林冠維","陳秋萍","黄肇輝","李秉倫","周宏昌"],["許至椿","江明宗","鄭方形","蔡宗豪","邱莉莉","謝秉舟","周嘉韋","童小芸","林建南","陳昌輝","沈震南"],["李伯利","林依婷","葉翰勲","蕭漍華","李啓維","周麗津","盧崑福","呂維胤","陳冠諭"],["蔡筱薇","陳金鐘","李宗霖","陳進男","歐政豪","王家貞","曾之婕"],["郭如芳","吳禹寰","翁語含","杜素吟","劉正昌","許又仁","陳皇宇","郭鴻儀","鄭佳欣"],["李美素","吳東明"],["施余興望 Tjakumay Tagaw","辛晴晴 Langui Tamapima"]]
for i,row in enumerate(names,1):assert [norm(x) for x in row]==[norm(c['candidate_name_official']) for c in sorted(cand[f'council:67000:{i:02d}'],key=lambda c:int(c['ballot_number']))]
wins=[[1,"王宣貿","男","民主進步黨",25144],[1,"蔡育輝","男","中國國民黨",19386],[1,"李宗翰","男","民主進步黨",16063],[1,"沈家鳳","女","民主進步黨",13659],[1,"陳詩薇","女","台灣民眾黨",11468],[2,"謝舒凡","女","民主進步黨",18846],[2,"蔡蘇秋金","女","民主進步黨",15791],[2,"方一峰","男","中國國民黨",15189],[2,"陳昆和","男","無",14108],[2,"蔡秋蘭","女","民主進步黨",11026],[3,"陳秋宏","男","民主進步黨",21860],[3,"尤淨寬","女","中國國民黨",21824],[3,"吳通龍","男","民主進步黨",14351],[4,"周奕齊","男","無",12801],[5,"李佳蓉","女","中國國民黨",14923],[5,"余柷青","女","民主進步黨",14743],[5,"李偉智","男","民主進步黨",14050],[5,"林志展","男","民主進步黨",12671],[5,"李文俊","男","無",12341],[6,"李中岑","女","中國國民黨",19139],[6,"郭信良","男","無",17547],[6,"郭品辰","女","民主進步黨",17121],[6,"蔡麗青","女","民主進步黨",16647],[6,"黃麗招","女","無",9910],[6,"邱昭勝","男","無",7736],[7,"林冠維","男","無",26220],[7,"朱正軒","男","民主進步黨",19422],[7,"林燕祝","女","中國國民黨",18572],[7,"黄肇輝","男","民主進步黨",10423],[7,"楊中成","男","台聯黨",10081],[7,"陳秋萍","女","民主進步黨",10008],[7,"卞宗康","男","中國國民黨",6908],[8,"沈震南","男","民主進步黨",21527],[8,"蔡宗豪","男","中國國民黨",14562],[8,"許至椿","男","中國國民黨",13213],[8,"周嘉韋","男","民主進步黨",13125],[8,"邱莉莉","女","民主進步黨",13087],[8,"童小芸","女","中國國民黨",11319],[9,"林依婷","女","民主進步黨",19438],[9,"葉翰勲","男","中國國民黨",14588],[9,"盧崑福","男","中國國民黨",13425],[9,"李啓維","男","民主進步黨",11772],[9,"李伯利","男","無",11391],[9,"周麗津","女","民主進步黨",11322],[10,"歐政豪","男","中國國民黨",20993],[10,"蔡筱薇","女","民主進步黨",19521],[10,"曾之婕","女","無",14592],[10,"李宗霖","男","無",13486],[10,"王家貞","女","中國國民黨",11896],[11,"陳皇宇","男","民主進步黨",15526],[11,"郭鴻儀","男","民主進步黨",15441],[11,"鄭佳欣","女","民主進步黨",15106],[11,"許又仁","男","無",15053],[11,"翁語含","女","中國國民黨",13406],[11,"杜素吟","女","無",12703],[12,"李美素","女","無",1208],[13,"施余興望 Tjakumay Tagaw","男","無",1247]];assert len(wins)==57
won=set()
for i,n,g,p,v in wins:
 c=next(c for c in cand[f'council:67000:{i:02d}'] if norm(c['candidate_name_official'])==norm(n))
 assert c['elected_official'] and c['gender']==g and c['party_name_official']==parties[p] and c['votes']==v
 assert c['candidacy_id'] not in won;won.add(c['candidacy_id'])
assert won=={c['candidacy_id'] for t in cand.values() for c in t if c['elected_official']} and len(won)==57
g=(root/proof['precinctWorkbook']['gzipPath']).read_bytes(); assert len(g)==proof['precinctWorkbook']['gzipBytes'] and h(g)==proof['precinctWorkbook']['gzipSha256']; b=gzip.decompress(g);assert h(b)=='e08697edf977cb6fadb77389332c78cff54d39b0d5a4b3dda2fa3cd29d559047'
w=xlrd.open_workbook(file_contents=b);assert len(w.sheets())==13; num=lambda x:int(str(x).replace(',',''))
facts=[];allstations=[];cells=zero=0
for i,s in enumerate(w.sheets(),1):
 cid=f'council:67000:{i:02d}'; cc=sorted(cand[cid],key=lambda c:int(c['ballot_number'])); heads=s.row_values(2)[3:-8];n=len(heads); assert n==len(cc)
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
for x in [proof['recountReview']['officialReport'],proof['recountReview']['officialSwearingClarification']]:
 data=(root/x['sourceFile']).read_bytes();assert len(data)==x['bytes'] and h(data)==x['sha256']
assert '共計受理2件聲請重新計票事件' in (root/proof['recountReview']['officialReport']['sourceFile']).read_text()
assert '並未影響其當選人之資格' in (root/proof['recountReview']['officialSwearingClarification']['sourceFile']).read_text()
print('87 official candidate rows, 57 formal winners, 13 district four statistics, exact source flags')
