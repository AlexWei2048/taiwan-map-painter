import csv,json,collections,hashlib,urllib.parse as u
from pathlib import Path
def rows(p):return [[x[1:] if x.startswith("'") else x for x in r] for r in csv.reader(open(p,encoding='utf-8-sig'))]
def dig(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
codes={('06','005'):('彰化縣','彰化县'),('06','008'):('嘉義縣','嘉义县'),('06','009'):('屏東縣','屏东县')}
town_map={'伸港鄉': '伸港乡', '線西鄉': '线西乡', '和美鎮': '和美镇', '鹿港鎮': '鹿港镇', '福興鄉': '福兴乡', '秀水鄉': '秀水乡', '彰化市': '彰化市', '花壇鄉': '花坛乡', '芬園鄉': '芬园乡', '芳苑鄉': '芳苑乡', '二林鎮': '二林镇', '埔鹽鄉': '埔盐乡', '溪湖鎮': '溪湖镇', '埔心鄉': '埔心乡', '大城鄉': '大城乡', '竹塘鄉': '竹塘乡', '埤頭鄉': '埤头乡', '北斗鎮': '北斗镇', '溪州鄉': '溪州乡', '大村鄉': '大村乡', '員林鎮': '员林镇', '永靖鄉': '永靖乡', '社頭鄉': '社头乡', '田尾鄉': '田尾乡', '田中鎮': '田中镇', '二水鄉': '二水乡', '六腳鄉': '六脚乡', '東石鄉': '东石乡', '朴子市': '朴子市', '太保市': '太保市', '布袋鎮': '布袋镇', '義竹鄉': '义竹乡', '鹿草鄉': '鹿草乡', '水上鄉': '水上乡', '溪口鄉': '溪口乡', '大林鎮': '大林镇', '梅山鄉': '梅山乡', '新港鄉': '新港乡', '民雄鄉': '民雄乡', '竹崎鄉': '竹崎乡', '中埔鄉': '中埔乡', '番路鄉': '番路乡', '阿里山鄉': '阿里山乡', '大埔鄉': '大埔乡', '里港鄉': '里港乡', '高樹鄉': '高树乡', '三地門鄉': '三地门乡', '霧臺鄉': '雾台乡', '九如鄉': '九如乡', '鹽埔鄉': '盐埔乡', '長治鄉': '长治乡', '內埔鄉': '内埔乡', '瑪家鄉': '玛家乡', '泰武鄉': '泰武乡', '竹田鄉': '竹田乡', '萬巒鄉': '万峦乡', '潮州鎮': '潮州镇', '屏東市': '屏东市', '麟洛鄉': '麟洛乡', '萬丹鄉': '万丹乡', '新園鄉': '新园乡', '崁頂鄉': '崁顶乡', '南州鄉': '南州乡', '新埤鄉': '新埤乡', '來義鄉': '来义乡', '東港鎮': '东港镇', '林邊鄉': '林边乡', '佳冬鄉': '佳冬乡', '枋寮鄉': '枋寮乡', '春日鄉': '春日乡', '枋山鄉': '枋山乡', '獅子鄉': '狮子乡', '牡丹鄉': '牡丹乡', '車城鄉': '车城乡', '滿州鄉': '满州乡', '恆春鎮': '恒春镇', '琉球鄉': '琉球乡'}
kindtitle={'regional':'區域立委','party':'立委不分區政黨票','plains':'平地原住民立委','mountain':'山地原住民立委'}
party_order=['台湾国民会议','人民最大党','民主进步党','台湾团结联盟','中国国民党','新党','健保免费连线','绿党','亲民党','中华民国台湾基本法连线','台湾主义党']
s=json.load(open('history-legislative-2012.json'));turn=json.load(open('history-legislative-turnout-2012.json'))
z={'schemaVersion':1,'year':2012,'office':'legislative','scope':'southcentral_three_nine_district_counties_four_ballots_complete_source_only','pollingDate':'2012-01-14','officialArchive':{'url':'https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip','bytes':110316470,'centralDirectorySha256':dig('central.bin'),'range':[42282718,47258285],'rangeSha256':dig('fourballots.bin')},'nccu':{'candidateUrl':'https://vote.nccu.edu.tw/cec/vote3.asp?pass1=J%3A89%3AI8888888888iii%28%28','profileUrl':'https://vote.nccu.edu.tw/cec/vote421.asp?pass1=J%3A89%3AI8888888888','candidateSha256':dig('nccu.html'),'profileSha256':dig('nccu-profile.html'),'access':'2027-01-01 两项NCCU官方HTML实际HTTP200，逐行解析同县候选和概况原表。'},'announcement':{'url':'https://web.cec.gov.tw/api/file/5f9e141a-5b9e-459c-99c7-104cef7177c8.pdf','signedSha256':dig('announcement.pdf'),'notice':'1013150027','page':'3–4','printedPage':'3–4','issued':'2012-01-19','documentType':'CEC正式電子公告第8屆立法委員選舉當選人，PDF1公告頭、3彰化、4嘉義及屏東；未宣稱濕印簽章。','winners':[['彰化縣','01','王惠美','女','中國國民黨',63084],['彰化縣','02','林滄敏','男','中國國民黨',96108],['彰化縣','03','鄭汝芬','女','中國國民黨',101352],['彰化縣','04','魏明谷','男','民主進步黨',92085],['嘉義縣','01','翁重鈞','男','中國國民黨',73481],['嘉義縣','02','陳明文','男','民主進步黨',86828],['屏東縣','01','蘇震清','男','民主進步黨',94538],['屏東縣','02','王進士','男','中國國民黨',80696],['屏東縣','03','潘孟安','男','民主進步黨',93685]]},'files':{},'counties':{}}
ids={'彰化县':'4e77b6b1aa2b18af8ccf7c07','嘉义县':'836ff36c324187a9010a82f7','屏东县':'757405c8a2788e4966889e02'}
for code,(traditional,county) in codes.items():z['counties'][county]={'taskId':ids[county],'officialCode':list(code),'towns':{},'ballots':{},'candidates':[]}
for k in ['party','plains','mountain']:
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
  tvfile=kindtitle[k]+'_2012_'+traditional+'.csv';tvs=collections.Counter()
  for x in csv.DictReader(open(tvfile,encoding='utf-8-sig')):
   town=town_map[x['鄉鎮市區']];key=x['政黨'] if k=='party' else x['號次'];number=order.index(key)+1 if k=='party' else int(key);tvs[town,number]+=int(x['得票數'])
  # 2016 non-old indigenous ballot tables use original whole reporting-group village codes while ELPROF may retain station's original village code.
  # Join only the unique same administrative town + original station number. Preserve both raw village codes. Never use this as a village boundary join.
  bystation={}
  for g in {k[:6] for k in vv if k[5]!='0'}:
   key=g[:4]+(g[5],);assert key not in bystation;bystation[key]=g
   assert all(g+(i,) in vv for i in range(1,n+1))
  statstation={}
  for g in (g for g in gp if g[5]!='0'):
   key=g[:4]+(g[5],);assert key not in statstation;statstation[key]=g
  assert set(bystation)<=set(statstation)
  for key,g in statstation.items():
   if key not in bystation:assert gp[g]==[0,0,0,0],(county,k,g,gp[g])
  station=[];summaries=[];noVoteRows=[]
  for ck,town in [('000',''),*towns.items()]:
   a=(*code,'00' if not town and k!='regional' else '01',ck,'0000','0');assert a in gp
   votes=[vv[a+(i,)] for i in range(1,n+1)];st=gp[a]
   assert sum(votes)==st[2] and st[1]==st[2]+st[3] and st[0]>=st[1]
   assert votes==([tvs[town,i] for i in range(1,n+1)] if town else [sum(tvs[t,i] for t in towns.values()) for i in range(1,n+1)]),(county,k,town,'TV',votes)
   actual=turn['ballots'][k]['town'][county][town] if town else turn['ballots'][k]['county'][county]
   assert st==actual,(county,k,town,'stats',st,actual)
   rr=[r for r in s['rows'] if r['county']==county and r['electorate']==k and r['level']==('town' if town else 'county') and r['town']==town]
   assert len(rr)==n
   assert votes==[next(r for r in rr if (r['party'] if k=='party' else r['number'])==j)['votes'] for j in projectOrder],(county,k,town,'project')
   stations=sorted((key,g) for key,g in statstation.items() if g[3]==ck if town) if town else sorted(statstation.items())
   printed=[(key,g,bystation[key]) for key,g in stations if key in bystation]
   if town:
    for key,g,vkey in printed:
     v=[vv[vkey+(i,)] for i in range(1,n+1)];p=gp[g];assert sum(v)==p[2] and p[1]==p[2]+p[3] and p[0]>=p[1];station.append([town,vkey[4],vkey[5],v,p,g[4]])
    for key,g in stations:
     if key not in bystation:noVoteRows.append([town,g[4],g[5],gp[g]])
   assert votes==[sum(vv[vkey+(i,)] for key,g,vkey in printed) for i in range(1,n+1)] and st==[sum(gp[g][i] for key,g in stations) for i in range(4)],(county,k,town,'station')
   summaries.append([town,votes,st])
  if k=='regional':
   cs=sorted([x for x in s['candidacies'] if county in x['contest_id']],key=lambda x:int(x['ballot_number']));parties=dict((p[0],p[1]) for p in fs['elpaty'])
   for c,x in zip(cs,candidates):obj['candidates'].append([c['candidacy_id'],c['candidate_name'],x[6],str(int(x[5])),c['party_name'],parties[x[7]] if x[7]!='999' else '無黨籍及未經政黨推薦','男' if x[8]=='1' else '女',x[13]=='Y',x[14]=='*',summaries[0][1][int(x[5])-1]])
  obj['ballots'][k]={'officialOrder':order,'projectOrder':projectOrder,'taiwanVotes':{'file':tvfile,'url':'https://www.taiwanvotes.tw/data/csv/'+u.quote(tvfile)+'?v=20261222132123','sha256':dig(tvfile),'rows':len(rows(tvfile))-1},'summaries':summaries,'stations':station,'noVoteRows':noVoteRows}
  print(county,k,len(station),len(noVoteRows),len(summaries)*n,len(summaries)*4,summaries[0])

from html.parser import HTMLParser
class Table(HTMLParser):
 def __init__(self):super().__init__();self.rows=[];self.row=None;self.cell=None
 def handle_starttag(self,t,a):
  if t=='tr':self.row=[]
  if t=='td' and self.row is not None:self.cell=''
 def handle_data(self,d):
  if self.cell is not None:self.cell+=d
 def handle_endtag(self,t):
  if t=='td' and self.cell is not None:self.row.append(self.cell.strip());self.cell=None
  if t=='tr' and self.row is not None:self.rows.append(self.row);self.row=None
def table(path):
 parser=Table();parser.feed(Path(path).read_text());return parser.rows

for code,(traditional,county) in codes.items():
 obj=z['counties'][county];k='regional'
 fs={f:rows(k+'-'+f+'.csv') for f in ['elbase','elcand','elctks','elprof','elpaty']}
 z['files'][k]={f:{'sha256':dig(k+'-'+f+'.csv'),'bytes':Path(k+'-'+f+'.csv').stat().st_size,'rows':len(a)} for f,a in fs.items()}
 vv={tuple(x[:6])+(int(x[6]),):int(x[7]) for x in fs['elctks'] if tuple(x[:2])==code}
 gp={tuple(x[:6]):[int(x[i]) for i in [9,8,6,7]] for x in fs['elprof'] if tuple(x[:2])==code}
 assert len(vv)==sum(1 for x in fs['elctks'] if tuple(x[:2])==code)
 tvfile='區域立委_2012_'+traditional+'.csv'
 tvs=collections.Counter()
 tvrows=list(csv.DictReader(open(tvfile,encoding='utf-8-sig')))
 for x in tvrows:
  assert x['選區'] in [traditional+'第'+str(i).zfill(2)+'選區' for i in range(1,{'彰化县':4,'嘉义县':2,'屏东县':3}[county]+1)]
  tvs[x['選區'][-4:-2],town_map[x['鄉鎮市區']],int(x['號次'])]+=int(x['得票數'])
 # Verify independently each legal district and its towns, without aggregating candidate numbers across districts.
 obj['regionalDistricts']={};total=[];alltowns={};parties=dict((p[0],p[1]) for p in fs['elpaty'])
 for d,nccuname in [(str(i).zfill(2),traditional+'第'+'一二三四'[i-1]+'選區') for i in range(1,{'彰化县':4,'嘉义县':2,'屏东县':3}[county]+1)]:
  district=county+'第'+d+'选区'
  towns={x[3]:town_map[x[5]] for x in fs['elbase'] if tuple(x[:2])==code and x[2]==d and x[3]!='000' and x[4]=='0000'}
  assert not set(towns)&set(alltowns);alltowns.update(towns)
  cand=sorted([x for x in fs['elcand'] if tuple(x[:2])==code and x[2]==d],key=lambda x:int(x[5])); n=len(cand);assert n>0
  order=[x[6] for x in cand];projectOrder=[str(i) for i in range(1,n+1)]
  ds=[x for x in s['contests'] if x['county_name']==county and x['electorate']=='regional' and x['district_name']==district];assert len(ds)==1 and ds[0]['seats']==1
  cs=sorted([x for x in s['candidacies'] if x['contest_id']==ds[0]['contest_id']],key=lambda x:int(x['ballot_number']));assert len(cs)==n
  station=[];summaries=[]
  for ck,town in [('000',''),*towns.items()]:
   a=(*code,d,ck,'0000','0');assert a in gp
   votes=[vv[a+(i,)] for i in range(1,n+1)];st=gp[a]
   assert sum(votes)==st[2] and st[1]==st[2]+st[3] and st[0]>=st[1]
   assert votes==([tvs[d,town,i] for i in range(1,n+1)] if town else [sum(tvs[d,t,i] for t in towns.values()) for i in range(1,n+1)])
   actual=turn['ballots']['regional']['town'][county][town] if town else turn['ballots']['regional']['district'][county][str(int(d))]
   assert st==actual,(county,d,town,'stats',st,actual)
   rr=[r for r in s['rows'] if r['county']==county and r['electorate']==k and r['district']==district and r['level']==('town' if town else 'county') and r['town']==town]
   assert len(rr)==n and votes==[next(r for r in rr if r['number']==j)['votes'] for j in projectOrder]
   stations=sorted(x for x in gp if x[2]==d and x[5]!='0' and (x[3]==ck if town else True))
   if town:
    for g in stations:
     v=[vv[g+(i,)] for i in range(1,n+1)];p=gp[g];assert sum(v)==p[2] and p[1]==p[2]+p[3] and p[0]>=p[1];station.append([town,g[4],g[5],v,p,g[4]])
   assert votes==[sum(vv[g+(i,)] for g in stations) for i in range(1,n+1)] and st==[sum(gp[g][i] for g in stations) for i in range(4)]
   summaries.append([town,votes,st])
  assert ds[0]['valid_votes']==summaries[0][2][2]
  dr=[r for r in s['rows'] if r['county']==county and r['electorate']==k and r['district']==district and r['level']=='district'];assert len(dr)==n and summaries[0][1]==[next(r for r in dr if r['number']==j)['votes'] for j in projectOrder]
  candidates=[]
  for c,x in zip(cs,cand):candidates.append([c['candidacy_id'],c['candidate_name'],x[6],str(int(x[5])),c['party_name'],parties[x[7]] if x[7]!='999' else '無黨籍及未經政黨推薦','男' if x[8]=='1' else '女',x[13]=='Y',x[14]=='*',summaries[0][1][int(x[5])-1]])
  nr=[r for r in table('nccu.html') if len(r)==10 and r[0]==nccuname]
  pr=[r for r in table('nccu-profile.html') if len(r)==15 and r[0]==nccuname]
  assert len(nr)==n and len(pr)==1
  nc=[[r[1],str(int(r[2])),'男' if r[3]=='M' else '女',r[5],r[9]=='Y',r[8]=='Y',int(r[6])] for r in nr]
  np=[int(pr[0][i]) for i in [2,9,10,11]]
  assert nc==[[x[2],x[3],x[6],x[5],x[7],x[8],x[9]] for x in candidates] and np==summaries[0][2]
  for tv in tvrows:
   if tv['選區']!=traditional+'第'+d+'選區':continue
   c=candidates[int(tv['號次'])-1];assert (tv['候選人'],tv['政黨'],tv['當選註記']=='*')==(c[2],c[5],c[8]),(district,tv,c)
  obj['regionalDistricts'][d]={'district':district,'officialOrder':order,'projectOrder':projectOrder,'towns':towns,'summaries':summaries,'stations':station,'candidates':candidates,'nccuCandidateRows':nc,'nccuProfileRow':np};obj['candidates']+=candidates;total.append(np)
  print(district,len(station),len(summaries)*n,len(summaries)*4,summaries[0])
 assert alltowns==obj['towns']
 assert set((r[0],r[1],r[2]) for r in tvs)=={(d,t,i) for d,b in obj['regionalDistricts'].items() for t in b['towns'].values() for i in range(1,len(b['projectOrder'])+1)}
 assert [sum(x[i] for x in total) for i in range(4)]==turn['ballots']['regional']['county'][county]==gp[(*code,'00','000','0000','0')]
 obj['regionalCountyStats']=gp[(*code,'00','000','0000','0')]
 obj['regionalTaiwanVotes']={'file':tvfile,'url':'https://www.taiwanvotes.tw/data/csv/'+u.quote(tvfile)+'?v=20261222132123','sha256':dig(tvfile),'rows':len(rows(tvfile))-1}
z['recount']={'county':'彰化县','district':'01','formalNotice':'1013150059','issued':'2012-02-10','officialUrl':'https://web.cec.gov.tw/api/file/f003b0be-34af-48c8-bba4-23d79ff7a08c.pdf','noticeSha256':dig('recount-announcement.pdf'),'noticePage':1,'minutesUrl':'https://web.cec.gov.tw/api/file/2995c4c5-bb1c-43da-bd9f-450d4c933c1b.pdf','minutesSha256':dig('recount-minutes.pdf'),'minutesPages':[2,3],'meeting':426,'courtNotice':'101年2月3日彰院賢民數101年度選聲字第1號函','initialWinnerVotes':63084,'initialRunnerUpVotes':62664,'initialValid':179078,'finalWinnerVotes':63026,'finalCECPrintedCandidateVotes':[62640,2717,50615,63026],'finalCECPrintedStatistics':[239563,181975,178998,2977],'stations':192,'limits':'正式更正原公告王惠美得票63084至63026。426次會議第2頁列原王63084、陳進丁62664、有效179078；第3頁192所重計，審定四候選人資料均配合修正。會議原件未逐列其餘候選人初或終數；終全四票及四統計只按CEC正式非old ZIP和同值NCCU/TV，未以差額推算；原公告和终值版本分列。'}
r=z['counties']['彰化县']['regionalDistricts']['01'];assert len(r['stations'])==z['recount']['stations'] and r['summaries'][0][1]==z['recount']['finalCECPrintedCandidateVotes'] and r['summaries'][0][2]==z['recount']['finalCECPrintedStatistics']
for c,d,name,gender,party,votes in z['announcement']['winners']:
 obj=z['counties'][next(v[1] for v in codes.values() if v[0]==c)]
 win=next(r for r in obj['regionalDistricts'][d]['candidates'] if r[8])
 if (c,d)==('彰化縣','01'):
  assert (name,votes)==('王惠美',z['recount']['initialWinnerVotes']);votes=z['recount']['finalWinnerVotes']
 assert [win[2],win[6],win[5],win[9]]==[name,gender,party,votes]
z['scopeLimits']=['2012彰化嘉义县屏东三个县各4/2/3合法选区，共77乡镇唯一归属；保留原票原值及历史地理。','逐选区、县乡、四票种和原投所统计精确；原候选号次不同地区不互加，不估算或拆分。','NCCU实际原件、TV基于CEC原表及CEC原公告1013150027 PDF第3/4页真实复验。']
json.dump(z,open('proof.json','w'),ensure_ascii=False,separators=(',',':'));print('PROOF',Path('proof.json').stat().st_size)

