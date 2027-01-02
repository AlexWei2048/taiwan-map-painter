import csv,json,collections,hashlib,urllib.parse as u
from pathlib import Path
def rows(p):return list(csv.reader(open(p,encoding='utf-8-sig')))
def dig(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
codes={('64','000'):('高雄市','高雄市')}
town_map={'桃源區': '桃源区', '那瑪夏區': '那玛夏区', '甲仙區': '甲仙区', '六龜區': '六龟区', '杉林區': '杉林区', '內門區': '内门区', '旗山區': '旗山区', '美濃區': '美浓区', '茂林區': '茂林区', '阿蓮區': '阿莲区', '田寮區': '田寮区', '燕巢區': '燕巢区', '大社區': '大社区', '大樹區': '大树区', '茄萣區': '茄萣区', '湖內區': '湖内区', '路竹區': '路竹区', '永安區': '永安区', '岡山區': '冈山区', '彌陀區': '弥陀区', '梓官區': '梓官区', '橋頭區': '桥头区', '楠梓區': '楠梓区', '左營區': '左营区', '仁武區': '仁武区', '鳥松區': '鸟松区', '大寮區': '大寮区', '林園區': '林园区', '鼓山區': '鼓山区', '鹽埕區': '盐埕区', '旗津區': '旗津区', '三民區': '三民区', '前金區': '前金区', '新興區': '新兴区', '苓雅區': '苓雅区', '前鎮區': '前镇区', '鳳山區': '凤山区', '小港區': '小港区'}
kindtitle={'regional':'區域立委','party':'立委不分區政黨票','plains':'平地原住民立委','mountain':'山地原住民立委'}
party_order=['合一行动联盟','中华统一促进党','亲民党','安定力量','台湾基进','时代力量','新党','喜乐岛联盟','中国国民党','一边一国行动党','劳动党','绿党','宗教联盟','民主进步党','台湾民众党','台湾维新','台澎党','国会政党联盟','台湾团结联盟']
s=json.load(open('history-legislative-2020.json'));turn=json.load(open('history-legislative-turnout-2020.json'))
z={'schemaVersion':1,'year':2020,'office':'legislative','scope':'kaohsiung_city_eight_districts_single_split_town_four_ballots_complete_source_only','pollingDate':'2020-01-11','officialArchive':{'url':'https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip','bytes':110316470,'centralDirectorySha256':dig('central.bin'),'range':[76602582,83806868],'rangeSha256':dig('fourballots.bin')},'nccu':{'candidateUrl':'https://vote.nccu.edu.tw/cec/vote3.asp?pass1=J%3A8%3A8I8888888888iii%28%28','profileUrl':'https://vote.nccu.edu.tw/cec/vote421.asp?pass1=J%3A8%3A8I8888888888','candidateSha256':dig('nccu.html'),'profileSha256':dig('nccu-profile.html'),'access':'2027-01-01 NCCU全国候选及县概况原HTML同日HTTP200固定原件重放，本轮不重复下载；实际原HTML逐行解析与SHA256。'},'announcement':{'url':'https://web.cec.gov.tw/api/file/6ab925ff-d453-4b86-9108-641125a08128.pdf','signedSha256':dig('signed.pdf'),'notice':'1093150021','page':[2,3],'printedPage':[2,3],'signedNoticeDate':'2020-01-17','winners':[['高雄市第1選舉區', '邱議瑩', '女', '民主進步黨', 91561], ['高雄市第2選舉區', '邱志偉', '男', '民主進步黨', 126469], ['高雄市第3選舉區', '劉世芳', '女', '民主進步黨', 102300], ['高雄市第4選舉區', '林岱樺', '女', '民主進步黨', 118219], ['高雄市第5選舉區', '李昆澤', '男', '民主進步黨', 123239], ['高雄市第6選舉區', '趙天麟', '男', '民主進步黨', 128072], ['高雄市第7選舉區', '許智傑', '男', '民主進步黨', 114998], ['高雄市第8選舉區', '賴瑞隆', '男', '民主進步黨', 135052]]},'files':{},'counties':{}}
ids={'高雄市':'c83d663b700350b234e23d3b'}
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

county='高雄市';traditional='高雄市';code=('64','000');obj=z['counties'][county];k='regional'
fs={f:rows(k+'-'+f+'.csv') for f in ['elbase','elcand','elctks','elprof','elpaty']}
z['files'][k]={f:{'sha256':dig(k+'-'+f+'.csv'),'bytes':Path(k+'-'+f+'.csv').stat().st_size,'rows':len(a)} for f,a in fs.items()}
vv={tuple(x[:6])+(int(x[6]),):int(x[7]) for x in fs['elctks'] if tuple(x[:2])==code}
gp={tuple(x[:6]):[int(x[i]) for i in [9,8,6,7]] for x in fs['elprof'] if tuple(x[:2])==code}
assert len(vv)==sum(1 for x in fs['elctks'] if tuple(x[:2])==code)
tvfile='區域立委_2020_高雄市.csv'
tvs=collections.Counter()
tvrows=list(csv.DictReader(open(tvfile,encoding='utf-8-sig')))
for x in tvrows:
 assert x['選區'] in [traditional+'第'+str(i).zfill(2)+'選區' for i in range(1,9)]
 tvs[x['選區'][-4:-2],town_map[x['鄉鎮市區']],int(x['號次'])]+=int(x['得票數'])
# Verify independently each legal district and its towns, without aggregating candidate numbers across districts.
obj['regionalDistricts']={};total=[];alltowns={};townstats=collections.defaultdict(list);parties=dict((p[0],p[1]) for p in fs['elpaty'])
for d,nccuname in [(str(i).zfill(2),traditional+'第'+'一二三四五六七八'[i-1]+'選區') for i in range(1,9)]:
 district=county+'第'+d+'选区'
 towns={x[3]:town_map[x[5]] for x in fs['elbase'] if tuple(x[:2])==code and x[2]==d and x[3]!='000' and x[4]=='0000'}
 overlap=set(towns)&set(alltowns);assert overlap==({'080'} if d=='06' else set()) and all(towns[i]==alltowns[i] for i in overlap);alltowns.update(towns)
 cand=sorted([x for x in fs['elcand'] if tuple(x[:2])==code and x[2]==d],key=lambda x:int(x[5])); n=len(cand);assert n>0
 order=[x[6] for x in cand];projectOrder=[str(i) for i in range(1,n+1)]
 ds=[x for x in s['contests'] if x['county_name']==county and x['electorate']=='regional' and x['district_name']==district];assert len(ds)==1 and ds[0]['seats']==1
 cs=sorted([x for x in s['candidacies'] if x['contest_id']==ds[0]['contest_id']],key=lambda x:int(x['ballot_number']));assert len(cs)==n
 station=[];summaries=[]
 for ck,town in [('000',''),*towns.items()]:
  a=(*code,d,ck,'0000','0000');assert a in gp
  votes=[vv[a+(i,)] for i in range(1,n+1)];st=gp[a]
  assert sum(votes)==st[2] and st[1]==st[2]+st[3] and st[0]>=st[1]
  assert votes==([tvs[d,town,i] for i in range(1,n+1)] if town else [sum(tvs[d,t,i] for t in towns.values()) for i in range(1,n+1)])
  actual=turn['ballots']['regional']['town'][county][town] if town else turn['ballots']['regional']['district'][county][str(int(d))]
  if town:townstats[town].append((d,st))
  if town not in ('苓雅区',):assert st==actual,(county,d,town,'stats',st,actual)
  rr=[r for r in s['rows'] if r['county']==county and r['electorate']==k and r['district']==district and r['level']==('town' if town else 'county') and r['town']==town]
  assert len(rr)==n and votes==[next(r for r in rr if r['number']==j)['votes'] for j in projectOrder]
  stations=sorted(x for x in gp if x[2]==d and x[5]!='0000' and (x[3]==ck if town else True))
  if town:
   for g in stations:
    v=[vv[g+(i,)] for i in range(1,n+1)];p=gp[g];assert sum(v)==p[2] and p[1]==p[2]+p[3] and p[0]>=p[1];station.append([town,g[4],g[5],v,p])
  assert votes==[sum(vv[g+(i,)] for g in stations) for i in range(1,n+1)] and st==[sum(gp[g][i] for g in stations) for i in range(4)]
  summaries.append([town,votes,st])
 assert ds[0]['valid_votes']==summaries[0][2][2]
 dr=[r for r in s['rows'] if r['county']==county and r['electorate']==k and r['district']==district and r['level']=='district'];assert len(dr)==n and summaries[0][1]==[next(r for r in dr if r['number']==j)['votes'] for j in projectOrder]
 candidates=[]
 for c,x in zip(cs,cand):candidates.append([c['candidacy_id'],c['candidate_name'],x[6],str(int(x[5])),c['party_name'],parties[x[7]] if x[7]!='999' else '無黨籍及未經政黨推薦','男' if x[8]=='1' else '女',x[13]=='Y',x[14]=='*',summaries[0][1][int(x[5])-1]])
 nr=[r for r in table('nccu.html') if len(r)==10 and r[0]==nccuname]
 pr=[r for r in table('nccu-profile.html') if len(r)==15 and r[0]==nccuname]
 assert len(nr)==n and len(pr)==1 and int(pr[0][3])==n
 nc=[[r[1],str(int(r[2])),'男' if r[3]=='M' else '女',r[5],r[9]=='Y',r[8]=='Y',int(r[6])] for r in nr]
 np=[int(pr[0][i]) for i in [2,9,10,11]]
 expected=[[x[2],x[3],x[6],x[5],x[7],x[8],x[9]] for x in candidates]
 if nc!=expected:print('NCCU DIFF',d,[(x,y) for x,y in zip(nc,expected) if x!=y])
 assert nc==expected and np==summaries[0][2]
 for tv in tvrows:
  if tv['選區']!=traditional+'第'+d+'選區':continue
  c=candidates[int(tv['號次'])-1];assert (tv['候選人'],tv['政黨'],tv['當選註記']=='*')==(c[2],c[5],c[8]),(district,tv,c)
 obj['regionalDistricts'][d]={'district':district,'officialOrder':order,'projectOrder':projectOrder,'towns':towns,'summaries':summaries,'stations':station,'candidates':candidates,'nccuCandidateRows':nc,'nccuProfileRow':np};obj['candidates']+=candidates;total.append(np)
 print(district,len(station),len(summaries)*n,len(summaries)*4,summaries[0])
assert alltowns==obj['towns']
assert {town:len(v) for town,v in townstats.items() if len(v)!=1}=={'苓雅区':2}
assert {t:[d for d,_ in townstats[t]] for t in ['苓雅区']}=={'苓雅区':['05','06']}
obj['regionalTownStats']={town:[sum(st[i] for _,st in v) for i in range(4)] for town,v in townstats.items()}
assert obj['regionalTownStats']==turn['ballots']['regional']['town'][county]
obj['splitTownDistrictStats']={t:{d:st for d,st in townstats[t]} for t in ['苓雅区']}
assert set((r[0],r[1],r[2]) for r in tvs)=={(d,t,i) for d,b in obj['regionalDistricts'].items() for t in b['towns'].values() for i in range(1,len(b['projectOrder'])+1)}
assert [sum(x[i] for x in total) for i in range(4)]==turn['ballots']['regional']['county'][county]==gp[(*code,'00','000','0000','0000')]
obj['regionalCountyStats']=gp[(*code,'00','000','0000','0000')]
obj['regionalTaiwanVotes']={'file':tvfile,'url':'https://www.taiwanvotes.tw/data/csv/'+u.quote(tvfile)+'?v=20261222132123','sha256':dig(tvfile),'rows':len(rows(tvfile))-1}
for d,name,gender,party,votes in z['announcement']['winners']:
 i=d.split('第')[1][0];w=next(r for r in obj['regionalDistricts'][i.zfill(2)]['candidates'] if r[8])
 assert [w[2],w[6],w[5] if party!='無' else ('無' if w[5]=='無黨籍及未經政黨推薦' else w[5]),w[9]]==[name,gender,party,votes]
z['scopeLimits']=['2020高雄八选区38乡，仅原苓雅D05/D06分区四统计只对账正式全乡合计；逐区票与TV及原所、正式全乡统计一致。不新造分区统计或估算，地理保持。','CEC用印公告1093150021 PDF2-3（2020-01-17）八原当选人。']
json.dump(z,open('proof.json','w'),ensure_ascii=False,separators=(',',':'));print('PROOF',Path('proof.json').stat().st_size)
