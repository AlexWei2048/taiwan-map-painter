import csv,json,collections,hashlib,urllib.parse as u
from pathlib import Path
def rows(p):return list(csv.reader(open(p,encoding='utf-8-sig')))
def dig(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
codes={('10','015'):('花蓮縣','花莲县'),('10','014'):('臺東縣','台东县'),('10','020'):('嘉義市','嘉义市')}
town_map={'花蓮市':'花莲市','新城鄉':'新城乡','秀林鄉':'秀林乡','吉安鄉':'吉安乡','壽豐鄉':'寿丰乡','鳳林鎮':'凤林镇','光復鄉':'光复乡','豐濱鄉':'丰滨乡','萬榮鄉':'万荣乡','瑞穗鄉':'瑞穗乡','玉里鎮':'玉里镇','富里鄉':'富里乡','卓溪鄉':'卓溪乡','臺東市':'台东市','成功鎮':'成功镇','關山鎮':'关山镇','卑南鄉':'卑南乡','鹿野鄉':'鹿野乡','池上鄉':'池上乡','東河鄉':'东河乡','長濱鄉':'长滨乡','太麻里鄉':'太麻里乡','大武鄉':'大武乡','綠島鄉':'绿岛乡','海端鄉':'海端乡','延平鄉':'延平乡','金峰鄉':'金峰乡','達仁鄉':'达仁乡','蘭嶼鄉':'兰屿乡','東區':'东区','西區':'西区'}
kindtitle={'regional':'區域立委','party':'立委不分區政黨票','plains':'平地原住民立委','mountain':'山地原住民立委'}
party_order=['民主进步党','亲民党','自由台湾党','和平鸽联盟党','军公教联盟党','民国党','信心希望联盟','中华统一促进党','中国国民党','台湾团结联盟','时代力量','大爱宪改联盟','绿党社会民主党联盟','台湾独立党','无党团结联盟','新党','健保免费连线','树党']
s=json.load(open('history-legislative-2016.json'));turn=json.load(open('history-legislative-turnout-2016.json'))
z={'schemaVersion':1,'year':2016,'office':'legislative','scope':'east_chiayi_four_ballots_complete_source_only','pollingDate':'2016-01-16','officialArchive':{'url':'https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip','bytes':110316470,'centralDirectorySha256':dig('central.bin'),'range':[62354927,68586522],'rangeSha256':dig('fourballots.bin')},'nccu':{'candidateUrl':'https://vote.nccu.edu.tw/cec/vote3.asp?pass1=J%3A89%3EI8888888888iii%28%28','profileUrl':'https://vote.nccu.edu.tw/cec/vote421.asp?pass1=J%3A89%3EI8888888888','candidateSha256':dig('nccu.html'),'profileSha256':dig('nccu-profile.html'),'access':'2027-01-01 两项NCCU官方HTML实际HTTP200，逐行解析同县候选和概况原表。'},'announcement':{'url':'https://web.cec.gov.tw/api/file/26f914ad-93b3-4c8e-9844-546ea286c970.pdf','signedSha256':dig('signed.pdf'),'notice':'1053150027','page':106,'printedPage':98,'issued':'2016-01-22','documentType':'CEC原委员会会议附件九(二)4正式公告（PDF104/106，印96/98）及行政院公报正式原刊；未取得另件带湿印签章原纸。','gazetteUrl':'https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg022018/ch02/type3/gov15/num6/Eg.pdf','gazettePage':3,'gazetteSha256':dig('gazette.pdf'),'winners':[['花蓮縣','蕭美琴','女','民主進步黨',63231],['臺東縣','劉櫂豪','男','民主進步黨',42317],['嘉義市','李俊俋','男','民主進步黨',73965]]},'files':{},'counties':{}}
ids={'花莲县':'007eec63d962e9683b6d5f7a','台东县':'19b86d34203f5dd0afbd2776','嘉义市':'ad65e8688233ca04c532f22d'}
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
  tvfile=kindtitle[k]+'_2016_'+traditional+'.csv';tvs=collections.Counter()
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
 obj=z['counties'][county]
 nr=[r for r in table('nccu.html') if len(r)==10 and r[0]==traditional];pr=[r for r in table('nccu-profile.html') if len(r)==15 and r[0]==traditional]
 assert len(nr)==len(obj['candidates']) and len(pr)==1
 nc=[[r[1],str(int(r[2])),'男' if r[3]=='M' else '女',r[5],r[9]=='Y',r[8]=='Y',int(r[6])] for r in nr]
 np=[int(pr[0][i]) for i in (2,9,10,11)]
 expected=[[x[2],x[3],x[6],x[5],x[7],x[8],x[9]] for x in obj['candidates']]
 if county=='嘉义市':
  assert expected[3][0]=='黃宏成台灣阿成世界偉人財神總統' and nc[3][0]=='黃宏成台灣阿成世界偉人財'
  obj['nccuNameLiteralTruncation']={'ballot':'4','officialFull':expected[3][0],'nccuPrinted':nc[3][0],'officialRosterPdfPage':99,'notes':'CEC正式抽签后名单PDF99印91、ELCAND及TV均为完整姓名；NCCU同号码推荐性别现任当选及2037票一致，仅尾三字截断，不更改正式名称。'}
  expected[3][0]=nc[3][0]
 assert nc==expected,(county,'NCCU')
 assert np==obj['ballots']['regional']['summaries'][0][2]
 obj['nccuCandidateRows']=nc;obj['nccuProfileRow']=np
 for row in csv.DictReader(open('區域立委_2016_'+traditional+'.csv',encoding='utf-8-sig')):
  c=obj['candidates'][int(row['號次'])-1]
  assert [row['候選人'],row['政黨'],row['當選註記']=='*']==[c[2],c[5],c[8]],(county,row,c)
z['scopeLimits']=['仅2016花莲、台东、嘉义市四票种原ZIP县乡票格及统计原件复验，区域候选全体、三正式当选公告一致；原值不改，全国名单候选和席次不重复计。','不拆投开票所、不推地理边界；ELCTKS与ELPROF原村组码不同仅在同县乡、唯一原投开票所号、四统计与票总一致时作统计对账；两码均保存。统计全零且原票表无候选行者单列noVoteRows、不生成零候选票。','台湾Votes基于CEC原档非独立采集，NCCU实际HTTP200原HTML。CEC选票档采用非old ZIP正式版本。']
json.dump(z,open('proof.json','w'),ensure_ascii=False,separators=(',',':'));print('PROOF',Path('proof.json').stat().st_size)
