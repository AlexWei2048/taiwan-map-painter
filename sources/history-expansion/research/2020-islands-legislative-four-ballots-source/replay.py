import csv,json,collections,hashlib,urllib.parse as u
from pathlib import Path
def rows(p):return list(csv.reader(open(p,encoding='utf-8-sig')))
def dig(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
codes={('10','016'):('澎湖縣','澎湖县'),('09','020'):('金門縣','金门县'),('09','007'):('連江縣','连江县')}
town_map={'馬公市':'马公市','湖西鄉':'湖西乡','白沙鄉':'白沙乡','西嶼鄉':'西屿乡','望安鄉':'望安乡','七美鄉':'七美乡','金城鎮':'金城镇','金沙鎮':'金沙镇','金湖鎮':'金湖镇','金寧鄉':'金宁乡','烈嶼鄉':'烈屿乡','烏坵鄉':'乌坵乡','南竿鄉':'南竿乡','北竿鄉':'北竿乡','莒光鄉':'莒光乡','東引鄉':'东引乡'}
kindtitle={'regional':'區域立委','party':'立委不分區政黨票','plains':'平地原住民立委','mountain':'山地原住民立委'}
party_order=['合一行动联盟','中华统一促进党','亲民党','安定力量','台湾基进','时代力量','新党','喜乐岛联盟','中国国民党','一边一国行动党','劳动党','绿党','宗教联盟','民主进步党','台湾民众党','台湾维新','台澎党','国会政党联盟','台湾团结联盟']
s=json.load(open('history-legislative-2020.json'));turn=json.load(open('history-legislative-turnout-2020.json'))
z={'schemaVersion':1,'year':2020,'office':'legislative','scope':'islands_four_ballots_complete_source_only','pollingDate':'2020-01-11','officialArchive':{'url':'https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip','bytes':110316470,'centralDirectorySha256':dig('central.bin'),'range':[76602582,83806868],'rangeSha256':dig('fourballots.bin')},'nccu':{'candidateUrl':'https://vote.nccu.edu.tw/cec/vote3.asp?pass1=J%3A8%3A8I8888888888iii%28%28','profileUrl':'https://vote.nccu.edu.tw/cec/vote421.asp?pass1=J%3A8%3A8I8888888888','access':'2026-12-31 渲染实际表格逐行读取；直接HTML HTTP503，未取得源字节，不声明SHA。'},'announcement':{'url':'https://web.cec.gov.tw/api/file/6ab925ff-d453-4b86-9108-641125a08128.pdf','signedSha256':dig('signed.pdf'),'notice':'1093150021','page':3,'winners':[['澎湖縣','楊曜','男','民主進步黨',26737],['金門縣','陳玉珍','女','中國國民黨',21875],['連江縣','陳雪生','男','中國國民黨',2938]]},'files':{},'counties':{}}
ids={'澎湖县':'34136763f3d5c24863505df2','金门县':'6a7cdceaaeece21fb2ef1ca5','连江县':'5675b465a97ced904afc87a5'}
for code,(traditional,county) in codes.items():z['counties'][county]={'taskId':ids[county],'officialCode':list(code),'towns':{},'ballots':{},'candidates':[]}
for k in kindtitle:
 fs={f:rows(k+'-'+f+'.csv') for f in ['elbase','elcand','elctks','elprof','elpaty']}
 z['files'][k]={f:{'sha256':dig(k+'-'+f+'.csv'),'bytes':Path(k+'-'+f+'.csv').stat().st_size,'rows':len(a)} for f,a in fs.items()}
 for code,(traditional,county) in codes.items():
  obj=z['counties'][county]
  towns={x[3]:town_map[x[5]] for x in fs['elbase'] if tuple(x[:2])==code and x[3]!='000' and x[4]=='0000'}
  if not obj['towns']:obj['towns']=towns
  assert towns==obj['towns']
  candidates=[x for x in fs['elcand'] if (tuple(x[:2])==code if k=='regional' else x[:2]==['00','000'])]
  candidates.sort(key=lambda x:int(x[5]));order=[x[6] for x in candidates];n=len(candidates)
  projectOrder=party_order if k=='party' else [str(i) for i in range(1,n+1)];assert len(projectOrder)==n
  vv={tuple(x[:6])+(int(x[6]),):int(x[7]) for x in fs['elctks'] if tuple(x[:2])==code};gp={tuple(x[:6]):[int(x[i]) for i in [9,8,6,7]] for x in fs['elprof'] if tuple(x[:2])==code}
  assert len(vv)==sum(1 for x in fs['elctks'] if tuple(x[:2])==code)
  tvfile=kindtitle[k]+'_2020_'+traditional+'.csv';tvs=collections.Counter()
  for x in csv.DictReader(open(tvfile,encoding='utf-8-sig')):
   town=town_map[x['鄉鎮市區']];key=x['政黨'] if k=='party' else x['號次'];number=order.index(key)+1 if k=='party' else int(key);tvs[town,number]+=int(x['得票數'])
  station=[];summaries=[]
  for ck,town in [('000',''),*towns.items()]:
   a=(*code,'00' if not town and k!='regional' else '01',ck,'0000','0000');assert a in gp
   votes=[vv[a+(i,)] for i in range(1,n+1)];st=gp[a]
   assert sum(votes)==st[2] and st[1]==st[2]+st[3] and st[0]>=st[1]
   assert votes==([tvs[town,i] for i in range(1,n+1)] if town else [sum(tvs[t,i] for t in towns.values()) for i in range(1,n+1)]),(county,k,town,'TV',votes)
   actual=turn['ballots'][k]['town'][county][town] if town else turn['ballots'][k]['county'][county]
   assert st==actual,(county,k,town,'stats',st,actual)
   rr=[r for r in s['rows'] if r['county']==county and r['electorate']==k and r['level']==('town' if town else 'county') and r['town']==town]
   assert len(rr)==n
   assert votes==[next(r for r in rr if (r['party'] if k=='party' else r['number'])==j)['votes'] for j in projectOrder],(county,k,town,'project')
   stations=sorted(x for x in gp if x[5]!='0000' and (x[3]==ck if town else True))
   if town:
    for g in stations:
     v=[vv[g+(i,)] for i in range(1,n+1)];p=gp[g];assert sum(v)==p[2] and p[1]==p[2]+p[3] and p[0]>=p[1];station.append([town,g[4],g[5],v,p])
   assert votes==[sum(vv[g+(i,)] for g in stations) for i in range(1,n+1)] and st==[sum(gp[g][i] for g in stations) for i in range(4)],(county,k,town,'station')
   summaries.append([town,votes,st])
  if k=='regional':
   cs=sorted([x for x in s['candidacies'] if county in x['contest_id']],key=lambda x:int(x['ballot_number']));parties=dict((p[0],p[1]) for p in fs['elpaty'])
   for c,x in zip(cs,candidates):obj['candidates'].append([c['candidacy_id'],c['candidate_name'],x[6],str(int(x[5])),c['party_name'],parties[x[7]] if x[7]!='999' else '無黨籍及未經政黨推薦','男' if x[8]=='1' else '女',x[13]=='Y',x[14]=='*',summaries[0][1][int(x[5])-1]])
  obj['ballots'][k]={'officialOrder':order,'projectOrder':projectOrder,'taiwanVotes':{'file':tvfile,'url':'https://www.taiwanvotes.tw/data/csv/'+u.quote(tvfile)+'?v=20261222132123','sha256':dig(tvfile),'rows':len(rows(tvfile))-1},'summaries':summaries,'stations':station}
  print(county,k,len(station),len(summaries)*n,len(summaries)*4,summaries[0])
# Read-only transcriptions from NCCU rendered actual rows 377–379,398–412 and profile 74,78,79.
nccu={'澎湖县':[['呂應宏','1','男','喜樂島聯盟',False,False,653],['歐中慨','2','男','中國國民黨',False,False,22332],['楊曜','3','男','民主進步黨',True,True,26737]],'金门县':[['洪志恒','1','男','金門高粱黨',False,False,899],['許丕肯','2','男','中華新住民黨',False,False,428],['陳滄江','3','男','無黨籍及未經政黨推薦',False,False,7303],['林志錦','4','男','無黨籍及未經政黨推薦',False,False,264],['洪正','5','男','台灣基進',False,False,1627],['盧月香','6','女','中國生產黨',False,False,112],['陳福海','7','男','無黨籍及未經政黨推薦',False,False,13801],['洪和成','8','男','無黨籍及未經政黨推薦',False,False,283],['陳玉珍','9','女','中國國民黨',True,True,21875],['程耀德','10','男','中華統一促進黨',False,False,311]],'连江县':[['曹爾忠','1','男','無黨籍及未經政黨推薦',False,False,2198],['李問','2','男','民主進步黨',False,False,706],['陳雪生','3','男','中國國民黨',True,True,2938],['李克焜','4','男','國會政黨聯盟',False,False,6],['王長明','5','男','無黨籍及未經政黨推薦',False,False,152]]}
nccuProfiles={'澎湖县':[87287,51013,49722,1291],'金门县':[119092,47890,46903,987],'连江县':[10583,6069,6000,69]}
for county,obj in z['counties'].items():
 assert nccu[county]==[[x[2].replace("歐中慨","歐中慨"),x[3],x[6],x[5],x[7],x[8],x[9]] for x in obj['candidates']],(county,'NCCU candidate')
 assert nccuProfiles[county]==obj['ballots']['regional']['summaries'][0][2],(county,'NCCU profile')
 obj['nccuCandidateRows']=nccu[county];obj['nccuProfileRow']=nccuProfiles[county]
 if county=='澎湖县':obj['nameGlyphAdjudication']={'printedCEC':'歐中慨','printedNCCU':'歐中慨','display':'欧中慨','number':'2','votes':22332,'reason':'Unicode兼容表意字U+FA3E与同名U+6168标准等价，仅同号同票同身份；保留原印，不改正式姓名。'}
z['scopeLimits']=['县乡四票种原票格与投票统计来源完整；已存在正式票数不新增。','仅区域候选核验三县县级名录；不重复计全国原住民候选或政党席次。','投开票所归属未用于地图或重新分摊；保持地理与法定边界既有状态。','台湾Votes基于CEC原档，非完全独立采集。政大公众网页直接HTTP503，但实际渲染原表18人和3项县概况已逐键查阅，未伪造SHA。']
json.dump(z,open('proof.json','w'),ensure_ascii=False,separators=(',',':'));print('PROOF',Path('proof.json').stat().st_size)
