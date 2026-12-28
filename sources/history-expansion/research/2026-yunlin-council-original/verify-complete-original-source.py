#!/usr/bin/env python3
import json,xlrd,hashlib,gzip,re,collections,pathlib,sys
here=pathlib.Path(__file__).resolve().parent
root=here.parents[3]
proof=json.loads((here/'complete-original-source-replay-20261229.json').read_text())
h=lambda b:hashlib.sha256(b).hexdigest()
rawbytes=(root/'assets/history-2026.json').read_bytes();raw=json.loads(rawbytes); cs={c['contest_id']:c for c in raw['contests'] if c['contest_id'].startswith('council:10009:')}; cand=collections.defaultdict(list)
for c in raw['candidacies']:
 if c['contest_id'] in cs:cand[c['contest_id']].append(c)
assert len(cs)==8 and sum(map(len,cand.values()))==72
spec=[('T1','af8aa609f3922c09826ebcb168ed305f','3a84d01c690446b46399b19b99f3eb65ffe2fd476bffe98128e11085ff009ec2'),('T2','2f43badcf08a92fee858a8d637b268a4','b9e22b429d9769dbf6e9f7a32b6949370e43525a650f763d2979253c4157693b'),('T3','a6b41318d92cf5f8157207739b01910b','c24a42ada1dd3f5465e8a1b6770d915fc68eb3538bb2d74939e83f1af6953d6e')]
def norm(s):return re.sub(r'[\s・‧．·•.]','',s).replace('林森寶','林森寳').replace('林宜豐','林宜豊')
parties={'中國國民黨':'中国国民党','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','時代力量':'时代力量','勞動黨':'劳动党','無黨籍及未經政黨推薦':'无党籍','無':'无党籍'}
sources=[]; results={}
for typ,theme,sha in spec:
 p=root/next(x['sourceFile'] for x in proof['candidateSources'] if x['kind']==typ);b=p.read_bytes();assert h(b)==sha
 rows=json.loads(b)['10_009_00_000_0000'];sources.append({'kind':typ,'url':f'https://db.cec.gov.tw/static/elections/data/tickets/ELC/T2/{typ}/{theme}/A/10_009_00_000_0000.json','bytes':len(b),'sha256':sha,'rows':[]})
 for r in rows:
  cid=f"council:10009:{r['area_code']}"; c=next(x for x in cand[cid] if int(x['ballot_number'])==r['cand_no'])
  assert r['is_current'] in ['Y','N'] and r['cand_sex'] in ['1','2'] and r['is_victor'] in ['*','!',' ']
  assert norm(c['candidate_name_official'])==norm(r['cand_name']) and c['gender']==('男' if r['cand_sex']=='1' else '女') and c['incumbent_at_election']==(r['is_current']=='Y') and c['elected_official']==(r['is_victor'] in ['*','!']) and c['votes']==r['ticket_num'] and c['party_name_official']==parties[r['party_name']] and abs(c['vote_share']-r['ticket_percent'])<=.00501
  k=c['candidacy_id'];assert k not in results; results[k]=r
  sources[-1]['rows'].append([k,int(r['area_code']),r['cand_no'],r['cand_name'],r['cand_sex'],r['party_name'],r['ticket_num'],r['ticket_percent'],r['is_victor'],r['is_current']])
assert len(results)==72 and sum(r['is_current']=='Y' for r in results.values())==27 and sum(r['is_current']=='N' for r in results.values())==45
names=[['黃勝志', '曾博鴻', '陳永修', '黃釋瑩', '邱世文', '鍾明馨', '楊朝祈', '賴瑪玲', '林岳璋', '陳芳盈', '張光儀', '林靖冠', '王竣毅', '林群力', '廖郁賢', '江文登', '廖昶淳', '許百芳'], ['陳麗蘭', '吳延豐', '高明達', '林森寶', '賴明源', '黃景鴻', '張庭綺', '洪惠玲', '王秋足'], ['黃美瑤', '蔡明水', '陳俊龍', '李明明', '魏順興', '張維心', '沈昱霆', '王鈺齊', '陳乙辰', '黃凱', '林文彬'], ['楊智凱', '王裔迪', '李明哲', '廖子漢', '廖庭輝', '游淑雲', '李泓儀', '張家閎', '廖偉晴', '洪如萍'], ['趙育祥', '蘇國誼', '蔡永順', '郭佩瑄', '許留賓', '蔡梨美', '吳蕙蘭', '吳宗典', '林宜豐', '林建鴻'], ['蔡岳儒', '王承宏', '黃美蘭', '蔡孟真', '陳定鈞', '王新堯', '黃文祥'], ['周志祥 Kacaw‧Kaco', '呂佶娜 Aniu‧Wuhsin', '鄭玫惠'], ['張忠豪', '蔡嘉峻 Pisaw Hakaw', '李丘威達', '高瑛翠']]
for i,row in enumerate(names,1):assert [norm(x) for x in row]==[norm(c['candidate_name_official']) for c in sorted(cand[f'council:10009:{i:02d}'],key=lambda c:int(c['ballot_number']))]
wins=[[1, '陳芳盈', '女', '中國國民黨', 10360], [1, '黃勝志', '男', '中國國民黨', 6682], [1, '林岳璋', '男', '無', 6109], [1, '林靖冠', '男', '民主進步黨', 5781], [1, '江文登', '男', '民主進步黨', 5777], [1, '陳永修', '男', '中國國民黨', 5708], [1, '林群力', '男', '民主進步黨', 5589], [1, '鍾明馨', '男', '無', 5305], [1, '曾博鴻', '男', '無', 5295], [1, '廖郁賢', '女', '民主進步黨', 4513], [2, '張庭綺', '女', '民主進步黨', 8212], [2, '高明達', '男', '民主進步黨', 7540], [2, '王秋足', '女', '中國國民黨', 7400], [2, '賴明源', '男', '無', 6967], [2, '林森寳', '男', '無', 6162], [2, '洪惠玲', '女', '無', 5754], [3, '黃美瑤', '女', '無', 10727], [3, '李明明', '女', '民主進步黨', 9690], [3, '林文彬', '男', '民主進步黨', 8707], [3, '沈昱霆', '男', '無', 8246], [3, '陳乙辰', '男', '台灣民眾黨', 7915], [3, '王鈺齊', '女', '無', 7021], [3, '黃凱', '男', '無', 6722], [3, '蔡明水', '男', '無', 5677], [3, '陳俊龍', '男', '無', 4210], [4, '李明哲', '男', '中國國民黨', 8956], [4, '廖偉晴', '男', '中國國民黨', 8222], [4, '王裔迪', '女', '民主進步黨', 6374], [4, '洪如萍', '女', '民主進步黨', 5421], [4, '楊智凱', '男', '無', 5418], [4, '游淑雲', '女', '無', 5349], [5, '吳蕙蘭', '女', '無', 7712], [5, '郭佩瑄', '女', '民主進步黨', 7223], [5, '吳宗典', '男', '無', 5876], [5, '蘇國誼', '男', '無', 5632], [5, '林建鴻', '男', '中國國民黨', 5621], [5, '林宜豊', '男', '台灣民眾黨', 5435], [5, '蔡梨美', '女', '無', 5357], [6, '蔡岳儒', '男', '民主進步黨', 9310], [6, '蔡孟真', '女', '民主進步黨', 9039], [6, '黃文祥', '男', '無', 8950], [6, '王新堯', '男', '無', 6533], [6, '陳定鈞', '男', '無', 5814], [7, '呂佶娜 Aniu‧Wuhsin', '女', '中國國民黨', 341], [8, '蔡嘉峻 Pisaw Hakaw', '男', '無', 273]]
won=set()
for i,n,g,p,v in wins:
 c=next(c for c in cand[f'council:10009:{i:02d}'] if norm(c['candidate_name_official'])==norm(n))
 assert c['elected_official'] and c['gender']==g and c['party_name_official']==parties[p] and c['votes']==v
 assert c['candidacy_id'] not in won;won.add(c['candidacy_id'])
assert won=={c['candidacy_id'] for t in cand.values() for c in t if c['elected_official']} and len(won)==45
g=(root/proof['precinctWorkbook']['gzipPath']).read_bytes();b=gzip.decompress(g);assert h(b)=='96bac2d7f4f88738c82e32a4435836c7985bc09d4e19f2ae34d2e9b1208224f7' and h(g)=='42e609c7fb9d366e5fd29e92d51a5e488c511d122e0f3e359a3d8820c263c888' and gzip.decompress(g)==b
w=xlrd.open_workbook(file_contents=b);assert len(w.sheets())==8; num=lambda x:int(str(x).replace(',',''))
facts=[];allstations=[];cells=zero=0
for i,s in enumerate(w.sheets(),1):
 cid=f'council:10009:{i:02d}'; cc=sorted(cand[cid],key=lambda c:int(c['ballot_number'])); heads=s.row_values(2)[3:-8];n=len(heads); assert n==len(cc)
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
assert sum(len(x['labelOnlyRows']) for x in facts)==119
f=proof['officialNameCorrection'];new='"candidate_name_official": "呂佶娜 Aniu‧Wuhsin"'.encode();old='"candidate_name_official": "呂佶娜"'.encode();assert rawbytes.count(new)==1
assert len(rawbytes)==f['newBytes'] and h(rawbytes)==f['newSha256']; restored=rawbytes.replace(new,old)
assert len(restored)==f['oldBytes'] and h(restored)==f['oldSha256']
manifest=json.loads((root/'assets/history-2026-availability.json').read_text());assert manifest['sha256']==f['newSha256'] and manifest['candidateCount']==2049 and manifest['districtCount']==447 and manifest['resultStatus']=='provisional'
if len(sys.argv)==3:
 for fp,k in zip(sys.argv[1:],['registration','winningNotice']):
  b=pathlib.Path(fp).read_bytes();assert len(b)==proof[k]['bytes'] and h(b)==proof[k]['sha256']
 print('Two signed original notice byte fingerprints verified')
print('72 exact CEC candidate records/27 Y+45 N, 45 elected, 8 district official Xls 32 statistics, 1914 station rows and 11616 candidate vote cells; restored one-name raw byte hash exact.')
