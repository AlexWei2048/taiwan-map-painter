import csv,json,collections,hashlib,urllib.parse as u
from pathlib import Path
def rows(p):return [[x[1:] if x.startswith("'") else x for x in r] for r in csv.reader(open(p,encoding='utf-8-sig'))]
def dig(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
codes={('06','001'):('宜蘭縣','宜兰县'),('06','003'):('新竹縣','新竹县'),('06','010'):('臺東縣','台东县'),('06','011'):('花蓮縣','花莲县'),('06','013'):('基隆市','基隆市'),('06','014'):('新竹市','新竹市'),('06','015'):('嘉義市','嘉义市')}
town_map={'宜蘭市': '宜兰市', '羅東鎮': '罗东镇', '蘇澳鎮': '苏澳镇', '頭城鎮': '头城镇', '礁溪鄉': '礁溪乡', '壯圍鄉': '壮围乡', '員山鄉': '员山乡', '冬山鄉': '冬山乡', '五結鄉': '五结乡', '三星鄉': '三星乡', '大同鄉': '大同乡', '南澳鄉': '南澳乡', '竹北市': '竹北市', '竹東鎮': '竹东镇', '新埔鎮': '新埔镇', '關西鎮': '关西镇', '湖口鄉': '湖口乡', '新豐鄉': '新丰乡', '芎林鄉': '芎林乡', '橫山鄉': '横山乡', '北埔鄉': '北埔乡', '寶山鄉': '宝山乡', '峨眉鄉': '峨眉乡', '尖石鄉': '尖石乡', '五峰鄉': '五峰乡', '臺東市': '台东市', '成功鎮': '成功镇', '關山鎮': '关山镇', '卑南鄉': '卑南乡', '鹿野鄉': '鹿野乡', '池上鄉': '池上乡', '東河鄉': '东河乡', '長濱鄉': '长滨乡', '太麻里鄉': '太麻里乡', '大武鄉': '大武乡', '綠島鄉': '绿岛乡', '海端鄉': '海端乡', '延平鄉': '延平乡', '金峰鄉': '金峰乡', '達仁鄉': '达仁乡', '蘭嶼鄉': '兰屿乡', '花蓮市': '花莲市', '新城鄉': '新城乡', '秀林鄉': '秀林乡', '吉安鄉': '吉安乡', '壽豐鄉': '寿丰乡', '鳳林鎮': '凤林镇', '光復鄉': '光复乡', '豐濱鄉': '丰滨乡', '萬榮鄉': '万荣乡', '瑞穗鄉': '瑞穗乡', '玉里鎮': '玉里镇', '富里鄉': '富里乡', '卓溪鄉': '卓溪乡', '中正區': '中正区', '信義區': '信义区', '仁愛區': '仁爱区', '中山區': '中山区', '安樂區': '安乐区', '暖暖區': '暖暖区', '七堵區': '七堵区', '東區': '东区', '北區': '北区', '香山區': '香山区', '西區': '西区'}
kindtitle={'regional':'區域立委','party':'立委不分區政黨票','plains':'平地原住民立委','mountain':'山地原住民立委'}
party_order=['台湾国民会议','人民最大党','民主进步党','台湾团结联盟','中国国民党','新党','健保免费连线','绿党','亲民党','中华民国台湾基本法连线','台湾主义党']
s=json.load(open('history-legislative-2012.json'));turn=json.load(open('history-legislative-turnout-2012.json'))
z={'schemaVersion':1,'year':2012,'office':'legislative','scope':'seven_single_district_counties_four_ballots_complete_source_only','pollingDate':'2012-01-14','officialArchive':{'url':'https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip','bytes':110316470,'centralDirectorySha256':dig('central.bin'),'range':[42282718,47258285],'rangeSha256':dig('fourballots.bin')},'nccu':{'candidateUrl':'https://vote.nccu.edu.tw/cec/vote3.asp?pass1=J%3A89%3AI8888888888iii%28%28','profileUrl':'https://vote.nccu.edu.tw/cec/vote421.asp?pass1=J%3A89%3AI8888888888','candidateSha256':dig('nccu.html'),'profileSha256':dig('nccu-profile.html'),'access':'2027-01-01 两项NCCU官方HTML实际HTTP200，逐行解析同县候选和概况原表。'},'announcement':{'url':'https://web.cec.gov.tw/api/file/5f9e141a-5b9e-459c-99c7-104cef7177c8.pdf','signedSha256':dig('announcement.pdf'),'notice':'1013150027','page':"3–4",'printedPage':"3–4",'issued':'2012-01-19','documentType':'中選會官方公告第8屆立委當選人名單正式電子公告原件 PDF1頁公告頭，第3頁新竹縣，第4頁其餘六縣市；未宣稱濕印簽章。','winners':[['宜蘭縣','陳歐珀','男','民主進步黨',127303],['新竹縣','徐欣瑩','女','中國國民黨',171466],['臺東縣','劉櫂豪','男','民主進步黨',31685],['花蓮縣','王廷升','男','中國國民黨',57557],['基隆市','謝國樑','男','中國國民黨',110196],['新竹市','呂學樟','男','中國國民黨',121848],['嘉義市','李俊俋','男','民主進步黨',72343]]},'files':{},'counties':{}}
ids={'宜兰县': '9b05454041daba54c4f84980', '新竹县': '08bf0c94c1e9580648b3900c', '台东县': 'f4fd0b70d183bbbe70b61d9a', '花莲县': '14e6d55b80a86ee9b2ce220c', '基隆市': '0b3bb9363f5c570098e75bef', '新竹市': '52b337d8e856849345aea8d7', '嘉义市': '903725fcce4b14e9b09bbe02'}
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
  tvfile=kindtitle[k]+'_2012_'+traditional+'.csv';tvs=collections.Counter()
  for x in csv.DictReader(open(tvfile,encoding='utf-8-sig')):
   town=town_map[x['鄉鎮市區']];key=x['政黨'] if k=='party' else x['號次'];number=order.index(key)+1 if k=='party' else int(key);tvs[town,number]+=int(x['得票數'])
  # 2012 non-old indigenous ballot tables use original whole reporting-group village codes while ELPROF may retain station's original village code.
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
 obj=z['counties'][county]
 nr=[r for r in table('nccu.html') if len(r)==10 and r[0]==traditional];pr=[r for r in table('nccu-profile.html') if len(r)==15 and r[0]==traditional]
 assert len(nr)==len(obj['candidates']) and len(pr)==1
 nc=[[r[1],str(int(r[2])),'男' if r[3]=='M' else '女',r[5],r[9]=='Y',r[8]=='Y',int(r[6])] for r in nr]
 np=[int(pr[0][i]) for i in (2,9,10,11)]
 expected=[[x[2],x[3],x[6],x[5],x[7],x[8],x[9]] for x in obj['candidates']]
 # NCCU archived result table truncates only these two specific long party labels by final 字線.
 aliases={'新竹县':['傅家賢','1','男','中華民國臺灣基本法連',False,False,1984],'新竹市':['鄧秀寶','2','女','中華民國臺灣基本法連',False,False,1911]}
 ncmp=[r[:] for r in nc]
 if county in aliases:
  raw=aliases[county];assert nc.count(raw)==1; idx=nc.index(raw);assert expected[idx]==raw[:3]+['中華民國臺灣基本法連線']+raw[4:]
  ncmp[idx][3]='中華民國臺灣基本法連線';obj['nccuPartyLabelTruncation']={'actualRawRow':raw,'cecAndTVFullParty':'中華民國臺灣基本法連線','comparisonOnly':'NCCU result entity field omits final 線; original value retained; CEC candidate and party tables plus TV per-village formal party agree; no candidate field rewritten.'}
 assert ncmp==expected,(county,'NCCU')
 assert np==obj['ballots']['regional']['summaries'][0][2]
 obj['nccuCandidateRows']=nc;obj['nccuProfileRow']=np
 for row in csv.DictReader(open('區域立委_2012_'+traditional+'.csv',encoding='utf-8-sig')):
  c=obj['candidates'][int(row['號次'])-1]
  assert [row['候選人'],row['政黨'],row['當選註記']=='*']==[c[2],c[5],c[8]],(county,row,c)
for county,name,gender,party,votes in z['announcement']['winners']:
 obj=z['counties'][next(v[1] for v in codes.values() if v[0]==county)]
 winner=next(c for c in obj['candidates'] if c[8]); assert [winner[2],winner[6],winner[5],winner[9]]==[name,gender,'無黨籍及未經政黨推薦' if party=='無' else party,votes]
z['scopeLimits']=['2012七个单一区域选举县市各四票种原ZIP逐投所、官方县乡票与四统计、候选人及中選會1013150027正式电子公告核验；不改原票、候选值或几何。','2012历史编码仅原口径；代码字段前导单引号仅比较时去除，不冒充现代县乡编码；保留双村组码和原全零票组，不按现代村邻拆分。','TaiwanVotes来自CEC非独立采集，NCCU实际HTTP200候选及县概况原件另证。']
json.dump(z,open('proof.json','w'),ensure_ascii=False,separators=(',',':'));print('PROOF',Path('proof.json').stat().st_size)
