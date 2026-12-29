import json,xlrd,hashlib,gzip,re,collections,pathlib,subprocess,sys
P=pathlib.Path(__file__).resolve().parent
ROOT=P.parents[3]
# usage: python verify-source.py registration.pdf registration-notice.pdf winners.pdf
files={'raw.json':ROOT/'assets/history-2026.json','notices.json':ROOT/'assets/history-2026-winner-notices.json','recount.json':ROOT/'assets/history-2026-readjudicated-results.json','workbook.gz':P.parent/'2026-taichung-council-precinct-votes/cec-66000-council.xls.gz','court.pdf':P.parent/'2026-taichung-d4-judicial-recount/court-115-61.pdf','cec-candidate.json':P.parent/'2026-cec-dec18-recount-readjudication/cec-2026-12-18-recount-candidate.json','registration.pdf':pathlib.Path(sys.argv[1]),'registration-notice.pdf':pathlib.Path(sys.argv[2]),'winners.pdf':pathlib.Path(sys.argv[3])}
h=lambda b:hashlib.sha256(b).hexdigest()
F=lambda p:files.get(p,P/p)
B=lambda p:F(p).read_bytes()
raw=json.loads(B('raw.json'));cs={c['contest_id']:c for c in raw['contests'] if c['contest_id'].startswith('council:66000:')};cand=collections.defaultdict(list)
for c in raw['candidacies']:
 if c['contest_id'] in cs:cand[c['contest_id']].append(c)
assert len(cs)==17 and sum(map(len,cand.values()))==101
def norm(s):return re.sub(r'[\s・‧．·•.（）()]','',s).replace('黄','黃')
parties={'中國國民黨':'中国国民党','民主進步黨':'民主进步党','台灣民眾黨':'台湾民众党','時代力量':'时代力量','勞動黨':'劳动党','台灣基進':'台湾基进','台聯黨':'台联党','無黨籍及未經政黨推薦':'无党籍','無':'无党籍','親民黨':'亲民党','司法改革黨':'司法改革党','小民參政歐巴桑聯盟':'小民参政欧巴桑联盟'}
D='sources/history-expansion/research/2026-taichung-council-original/'
spec=[('T1','7b2f866651534cb46df965eb46833293','regional.json'),('T2','3709c6d73552f68548a6630a55e6171e','plains.json'),('T3','bdfe8872c2e3e64185a1ce0f2c6c3e19','mountain.json')]
sources=[];results={}
for typ,theme,file in spec:
 b=B(file);rows=json.loads(b)['66_000_00_000_0000'];sources.append({'kind':typ,'sourceFile':D+file,'url':f'https://db.cec.gov.tw/static/elections/data/tickets/ELC/T1/{typ}/{theme}/A/66_000_00_000_0000.json','bytes':len(b),'sha256':h(b),'rows':[]})
 for r in rows:
  cid=f"council:66000:{r['area_code']}";c=next(x for x in cand[cid] if int(x['ballot_number'])==r['cand_no'])
  assert norm(c['candidate_name_official'])==norm(r['cand_name']) and c['gender']==('男' if r['cand_sex']=='1' else '女') and c['incumbent_at_election']==(r['is_current']=='Y') and c['elected_official']==(r['is_victor'] in ['*','!']) and c['votes']==r['ticket_num'] and c['party_name_official']==parties[r['party_name']] and abs(c['vote_share']-r['ticket_percent'])<=.00501
  k=c['candidacy_id'];assert k not in results;results[k]=r
  sources[-1]['rows'].append([k,int(r['area_code']),r['cand_no'],r['cand_name'],r['cand_sex'],r['party_name'],r['ticket_num'],r['ticket_percent'],r['is_victor'],r['is_current']])
assert len(results)==101 and sum(r['is_current']=='Y' for r in results.values())==56
s=subprocess.check_output(['pdftotext','-layout',str(F('registration.pdf')),'-']).decode()
# Names manually read from 3 official pages, then source text checked.
names=[['楊啓邦','吳中源','李文傑','施志昌'],['顏莉敏','陳廷秀','張清照','楊典忠','陳永祥','王立任','陳怡潔'],['林孟令','張家銨','林汝洲','曾威','吳瓊華'],['黃朝淵','連佳振','蔡怡萱','邱愛珊','劉和豐','連小華','謝志忠','王朝坤','陳本添'],['林鈺梅','張烱春','陳映辰','吳呈賢','蔡慧君','蕭隆澤','陳清崧','賴朝國','周永鴻','徐瑄灃'],['林祈烽','楊大鋐','陳淑華','張廖乃綸','黃馨慧','劉芩妤'],['朱暖英','張耀中','何文海','劉士州','吳佩芸'],['彭振芳','賴順仁','楊政昱','陳諭韋','陳信秀','許育璿','段體佩','謝家宜','曾咨耀','沈佑蓮','蔡佩珊','邱于珊','吳宗學'],['陳政顯','陳文政','簡嘉佑','陳俞融'],['黃守達','林靈','張彥彤','江肇國'],['楊寶楨','周啓揚','陳雅惠','林霈涵','鄭功進','何翊綾','李中','林英成'],['蔡耀頡','張書華','許書豪','黃佳恬','張玉嬿','賴義鍠','閻泰利'],['李天生','段中仁','鄒明諺','林碧秀','林德宇','張滄沂','蘇柏興','江和樹','張芬郁'],['吳振嘉','詹智翔'],['楊玉花','吳建德'],['古秀英','黃永光'],['呂秀惠','瓦力司．比尤','朱元宏','柯靜志']]
for i,row in enumerate(names,1):
 assert [norm(x) for x in row]==[norm(c['candidate_name_official']) for c in sorted(cand[f'council:66000:{i:02d}'],key=lambda c:int(c['ballot_number']))],(i,row,cand[f'council:66000:{i:02d}'])
 for n in row:assert norm(n) in norm(s)
w0=next(x for x in json.loads(B('notices.json'))['winnerNotices'] if x['county']=='台中市' and x['office']=='council');assert h(B('winners.pdf'))==w0['sha256']
text=subprocess.check_output(['pdftotext','-f','9','-l','11','-layout',str(F('winners.pdf')),'-']).decode().split('(四)臺中市第 5 屆議員選舉當選人名單：')[1].split('(五)臺南市第 5 屆議員選舉當選人名單：')[0]
wins=[]
for row in text.splitlines():
 m=re.search(r'([^\s]+)\s+(男|女)\s+\d+\.\d+\.\d+\s+(\S+)\s+([\d,]+)\s*$',row)
 if m:wins.append((norm(m[1]),m[2],parties[m[3]],int(m[4].replace(',',''))))
assert len(wins)==65,(len(wins),wins)
expected=[(norm(x['name']),x['gender'],x['party'],x['votes']) for x in w0['winners']];assert wins==expected,(wins,expected)
for x in w0['winners']:
 c=next(c for c in cand[x['contestId']] if c['candidacy_id']==x['candidateId']);assert c['elected_official'] and c['votes']==x['votes'] and c['gender']==x['gender'] and c['party_name_official']==x['party'] and norm(c['candidate_name_official'])==norm(x['name'])
assert {x['candidateId'] for x in w0['winners']}=={c['candidacy_id'] for cc in cand.values() for c in cc if c['elected_official']}
b=gzip.decompress(B('workbook.gz'));assert h(b)=='d6e62ed4176adaf1c61006d09239249cafe8133b2f159565ae55d2b44658a67f'
w=xlrd.open_workbook(file_contents=b);assert len(w.sheets())==17; num=lambda x:int(str(x).replace(',',''))
facts=[];allstations=[];cells=zero=0
for i,s in enumerate(w.sheets(),1):
 cid=f'council:66000:{i:02d}'; cc=sorted(cand[cid],key=lambda c:int(c['ballot_number'])); heads=s.row_values(2)[3:-8];n=len(heads); assert n==len(cc)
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

rr=json.loads(B('recount.json'))['contests']['council:66000:04'];court=subprocess.check_output(['pdftotext','-layout',str(F('court.pdf')),'-']).decode()
assert h(B('court.pdf'))=='432984f740a4eced0e66adf154da068cd7a58ebdb0471a66d375d88d17711d19' and rr['courtStatistics']['invalidVotes']==1806 and rr['courtStatistics']['actualBallotsCast'] is None and '無效票：1806 票' in court
for c in rr['rows']:
 original=next(x for x in cand['council:66000:04'] if x['candidacy_id']==c['candidateId']);assert original['votes']==c['initialVotes'] and original['elected_official']==c['elected'];assert re.search(c['name']+r'(?:先生|女士)：'+str(c['readjudicatedVotes'])+r' 票',court);assert c['readjudicatedVotes'] in [5139,9791,22816,18428,216,13348,24644,11068,11383]
cecp=json.loads(B('cec-candidate.json'));x=next(y for y in cecp['records'] if y['contestId']=='council:66000:04')
assert cecp['source']=='https://web.cec.gov.tw/central/article/66717' and x['recountedStationsCount']==160 and not x['subscopeRecountAvailable'] and x['publicRecountStats']['invalid_votes']==1806 and x['publicRecountStats']['ballots_cast'] is None
assert [(a['candidateId'],a['name'],a['initialVotes'],a['readjudicatedVotes'],a['elected']) for a in rr['rows']]==[(a['candidacyId'],a['nameOfficial'],a['initialVotes'],a['certifiedRecountVotes'],a['officialElected']) for a in x['candidates']]
assert rr['jurisdictionTurnout'] is None and rr['lowerLevelReturns'] is None
print('recount',len(rr['rows']),[c['readjudicatedVotes'] for c in rr['rows']])
proof={'schemaVersion':1,'year':2026,'office':'council','county':'台中市','taskId':'83bc81174dcac20a5a933595','sourceVerified':True,'geographyVerified':False,'boundaryVerified':False,'candidateSources':sources,'registration':{'url':'https://web.cec.gov.tw/api/file/cd70c8c5-5ce3-43c0-b518-8ea082d4da94.pdf','bytes':len(B('registration.pdf')),'sha256':h(B('registration.pdf')),'noticeUrl':'https://web.cec.gov.tw/api/file/4fd836a0-e523-4b6e-a56e-616e1c950e02.pdf','noticeSha256':h(B('registration-notice.pdf')),'document':'中市選一字第11531502821號','physicalPages':[1,2,3],'districtNames':names},'winningNotice':{**w0,'bytes':len(B('winners.pdf')),'physicalPages':[9,10,11]},'precinctWorkbook':{'path':'sources/history-expansion/research/2026-taichung-council-precinct-votes/cec-66000-council.xls.gz','sha256':h(B('workbook.gz')),'memberSha256':h(b),'memberBytes':len(b),'districts':facts,'stationRows':len(allstations),'distinctStations':len(set(allstations)),'candidateVoteCells':cells,'trueZeroCells':zero},'recountReview':{'officialUrl':'https://web.cec.gov.tw/central/article/66717','officialTranscriptPath':'sources/history-expansion/research/2026-cec-dec18-recount-readjudication/cec-2026-12-18-recount-candidate.json','officialTranscriptSha256':h(B('cec-candidate.json')),'courtUrl':'https://www.judicial.gov.tw/tw/dl-280296-d2f4bc81eb57409a81a5ba14933cbb98.html','courtSha256':h(B('court.pdf')),'overlayPath':'assets/history-2026-readjudicated-results.json','overlaySha256':h(B('recount.json')),'district':rr},'limitations':['仅整市候选及初次合法统计原表和法院/中选会重行审定的第4选区级结果核验。未取得第4选区重计实投、乡镇、村里或逐所重计表；不得以选区差分分摊。','不认证地理/法定边界；政大及TaiwanVotes同届资料未确认独立，不声称三源一致。']}
assert B('proof.json')==(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n').encode(); print('proof',h(B('proof.json')),len(B('proof.json')))

