import csv,json,collections,hashlib,urllib.parse as u
from pathlib import Path
from html.parser import HTMLParser
def rows(p):return list(csv.reader(open(p,encoding='utf-8-sig')))
def dig(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
codes={('10','002'):('宜蘭縣','宜兰县'),('10','015'):('花蓮縣','花莲县'),('10','014'):('臺東縣','台东县')}
town_map={'宜蘭市': '宜兰市', '羅東鎮': '罗东镇', '蘇澳鎮': '苏澳镇', '頭城鎮': '头城镇', '礁溪鄉': '礁溪乡', '壯圍鄉': '壮围乡', '員山鄉': '员山乡', '冬山鄉': '冬山乡', '五結鄉': '五结乡', '三星鄉': '三星乡', '大同鄉': '大同乡', '南澳鄉': '南澳乡', '臺東市': '台东市', '成功鎮': '成功镇', '關山鎮': '关山镇', '卑南鄉': '卑南乡', '鹿野鄉': '鹿野乡', '池上鄉': '池上乡', '東河鄉': '东河乡', '長濱鄉': '长滨乡', '太麻里鄉': '太麻里乡', '大武鄉': '大武乡', '綠島鄉': '绿岛乡', '海端鄉': '海端乡', '延平鄉': '延平乡', '金峰鄉': '金峰乡', '達仁鄉': '达仁乡', '蘭嶼鄉': '兰屿乡', '花蓮市': '花莲市', '鳳林鎮': '凤林镇', '玉里鎮': '玉里镇', '新城鄉': '新城乡', '吉安鄉': '吉安乡', '壽豐鄉': '寿丰乡', '光復鄉': '光复乡', '豐濱鄉': '丰滨乡', '瑞穗鄉': '瑞穗乡', '富里鄉': '富里乡', '秀林鄉': '秀林乡', '萬榮鄉': '万荣乡', '卓溪鄉': '卓溪乡'}
kindtitle={'regional':'區域立委','party':'立委不分區政黨票','plains':'平地原住民立委','mountain':'山地原住民立委'}
party_order=['小民参政欧巴桑联盟','台湾绿党','台湾双语无法党','台湾基进','中华统一促进党','民主进步党','制度救世岛','时代力量','中国国民党','司法改革党','新党','台湾民众党','台湾维新','亲民党','人民最大党','台湾团结联盟']
s=json.load(open('history-legislative-2024.json'));turn=json.load(open('history-legislative-turnout-2024.json'))
z={'schemaVersion':1,'year':2024,'office':'legislative','scope':'three_east_counties_four_ballots_complete_source_only','pollingDate':'2024-01-13','officialArchive':{'url':'https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip','bytes':110316470,'etag':'dcba1ac908edc1:0','centralDirectorySha256':dig('central.bin'),'range':[90860318,97373126],'rangeSha256':dig('fourballots.bin')},'nccu':{'candidateUrl':'https://vote.nccu.edu.tw/cec/vote3.asp?pass1=J%3A8%3A%3CI8888888888iii%28%28','candidateSha256':dig('nccu3.html'),'profileUrl':'https://vote.nccu.edu.tw/cec/vote421.asp?pass1=J%3A8%3A%3CI8888888888','profileSha256':dig('nccu421.html')},'announcement':{'url':'https://web.cec.gov.tw/api/file/f00cb654-2a85-4b12-9d7b-cb576969c19f.pdf','textCopy':'https://web.cec.gov.tw/api/file/4a5b0001-a14d-4319-8dc1-676f5312c702.pdf','signedSha256':dig('signed.pdf'),'notice':'1133150030','pages':[3]},'files':{},'counties':{}}
ids={'宜兰县':'82eb902baa3ef2d53ccdd075','花莲县':'aadf0f757856e4f1b67e42db','台东县':'707a66395b09e081d95622b5'}
for code,(trad,county) in codes.items():z['counties'][county]={'taskId':ids[county],'officialCode':list(code),'towns':{},'ballots':{},'candidates':[]}
for k in kindtitle:
 fs={f:rows(k+'-'+f+'.csv') for f in ['elbase','elcand','elctks','elprof','elpaty']}
 z['files'][k]={f:{'sha256':dig(k+'-'+f+'.csv'),'bytes':Path(k+'-'+f+'.csv').stat().st_size,'rows':len(a)} for f,a in fs.items()}
 for code,(trad,county) in codes.items():
  obj=z['counties'][county]
  towns={x[3]:town_map[x[5]] for x in fs['elbase'] if tuple(x[:2])==code and x[3]!='000' and x[4]=='0000'}
  if not obj['towns']:obj['towns']=towns
  assert towns==obj['towns']
  candidates=[x for x in fs['elcand'] if (tuple(x[:2])==code if k=='regional' else x[:2]==['00','000'])]
  candidates.sort(key=lambda x:int(x[5]));order=[x[6] for x in candidates]
  n=len(candidates);projectOrder=party_order if k=='party' else [str(i) for i in range(1,n+1)];assert len(projectOrder)==n
  vv={tuple(x[:6])+(int(x[6]),):int(x[7]) for x in fs['elctks'] if tuple(x[:2])==code};gp={tuple(x[:6]):[int(x[i]) for i in [9,8,6,7]] for x in fs['elprof'] if tuple(x[:2])==code}
  assert len(vv)==sum(1 for x in fs['elctks'] if tuple(x[:2])==code)
  tvfile=kindtitle[k]+'_2024_'+trad+'.csv';tvs=collections.Counter()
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
   cs=sorted([x for x in s['candidacies'] if county in x['contest_id']],key=lambda x:int(x['ballot_number']))
   parties=dict((p[0],p[1]) for p in fs['elpaty'])
   for c,x in zip(cs,candidates):
    obj['candidates'].append([c['candidacy_id'],c['candidate_name'],x[6],str(int(x[5])),c['party_name'],parties[x[7]] if x[7]!='999' else '無黨籍及未經政黨推薦','男' if x[8]=='1' else '女',x[13]=='Y',x[14]=='*',summaries[0][1][int(x[5])-1]])
  obj['ballots'][k]={'officialOrder':order,'projectOrder':projectOrder,'taiwanVotes':{'file':tvfile,'url':'https://www.taiwanvotes.tw/data/csv/'+u.quote(tvfile)+'?v=20261222132123','sha256':dig(tvfile),'rows':len(rows(tvfile))-1},'summaries':summaries,'stations':station}
  print(county,k,len(station),len(summaries)*n,len(summaries)*4,summaries[0])
class Table(HTMLParser):
 def __init__(self):super().__init__();self.rows=[];self.r=None;self.cell=None
 def handle_starttag(self,tag,attrs):
  if tag=='tr':self.r=[]
  if tag=='td' and self.r is not None:self.cell=''
 def handle_data(self,data):
  if self.cell is not None:self.cell+=data
 def handle_endtag(self,tag):
  if tag=='td' and self.cell is not None:self.r.append(self.cell.strip());self.cell=None
  if tag=='tr' and self.r is not None:self.rows.append(self.r);self.r=None
for f in ['nccu3.html','nccu421.html']:
 t=Table();t.feed(open(f).read());by={k:[] for k in z['counties']}
 for r in t.rows:
  for trad,k in codes.values():
   if r and r[0]==trad:by[k].append(r)
 for k,a in by.items():
  if f=='nccu3.html':
   assert len(a)==len(z['counties'][k]['candidates']),(k,a)
   for r,x in zip(a,z['counties'][k]['candidates']):
    assert [r[1],str(int(r[2])),r[3],r[5],int(r[6]),r[8],r[9]]==[x[2],x[3],'M' if x[6]=='男' else 'F',x[5],x[9],'Y' if x[8] else 'N','Y' if x[7] else 'N'],(r,x)
   z['counties'][k]['nccuCandidateRows']=a
  else:
   assert len(a)==1 and list(map(int,[a[0][2],*a[0][9:12]]))==z['counties'][k]['ballots']['regional']['summaries'][0][2],(k,a)
   z['counties'][k]['nccuProfileRow']=a[0]
z['announcement']['visuallyCheckedWinners']=[['宜蘭縣','陳俊宇','男','民主進步黨',107308,3],['花蓮縣','傅崐萁','男','中國國民黨',68786,3],['臺東縣','黃建賓','男','中國國民黨',25778,3]]
z['scopeLimits']=['县乡四票种原票格与投票统计来源完整；已存在正式票数不新增。','仅区域候选核验三东部县级名录；不重复计全国原住民候选或政党席次。','不以逐所村里字段证明选举日边界；保持地理/法定边界既有状态，不补推定映射。','台湾Votes汇总数据基于CEC原档，非完全独立采集；政大候选及统计与CEC原件相互印证。']
json.dump(z,open('proof.json','w'),ensure_ascii=False,separators=(',',':'));print('PROOF',Path('proof.json').stat().st_size)
