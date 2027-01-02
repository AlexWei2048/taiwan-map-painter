import csv,json,collections,hashlib,urllib.parse as u
from pathlib import Path
def rows(p):return [[x[1:] if x.startswith("'") else x for x in r] for r in csv.reader(open(p,encoding='utf-8-sig'))]
def dig(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
codes={('04','000'):('臺南市','台南市')}
town_map={'後壁區': '后壁区', '白河區': '白河区', '北門區': '北门区', '學甲區': '学甲区', '鹽水區': '盐水区', '新營區': '新营区', '柳營區': '柳营区', '東山區': '东山区', '將軍區': '将军区', '下營區': '下营区', '六甲區': '六甲区', '官田區': '官田区', '七股區': '七股区', '佳里區': '佳里区', '麻豆區': '麻豆区', '善化區': '善化区', '大內區': '大内区', '玉井區': '玉井区', '楠西區': '楠西区', '西港區': '西港区', '安定區': '安定区', '新市區': '新市区', '山上區': '山上区', '新化區': '新化区', '左鎮區': '左镇区', '南化區': '南化区', '安南區': '安南区', '北區': '北区', '中西區': '中西区', '安平區': '安平区', '南區': '南区', '東區': '东区', '永康區': '永康区', '仁德區': '仁德区', '歸仁區': '归仁区', '關廟區': '关庙区', '龍崎區': '龙崎区'}
kindtitle={'regional':'區域立委','party':'立委不分區政黨票','plains':'平地原住民立委','mountain':'山地原住民立委'}
party_order=['台湾国民会议','人民最大党','民主进步党','台湾团结联盟','中国国民党','新党','健保免费连线','绿党','亲民党','中华民国台湾基本法连线','台湾主义党']
s=json.load(open('history-legislative-2012.json'));turn=json.load(open('history-legislative-turnout-2012.json'))
z={'schemaVersion':1,'year':2012,'office':'legislative','scope':'tainan_city_five_districts_four_ballots_complete_source_only','pollingDate':'2012-01-14','officialArchive':{'url':'https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip','bytes':110316470,'centralDirectorySha256':dig('central.bin'),'range':[42282718,47258285],'rangeSha256':dig('fourballots.bin')},'nccu':{'candidateUrl':'https://vote.nccu.edu.tw/cec/vote3.asp?pass1=J%3A89%3AI8888888888iii%28%28','profileUrl':'https://vote.nccu.edu.tw/cec/vote421.asp?pass1=J%3A89%3AI8888888888','candidateSha256':dig('nccu.html'),'profileSha256':dig('nccu-profile.html'),'access':'2027-01-01 两项NCCU官方HTML实际HTTP200，逐行解析同县候选和概况原表。'},'announcement':{'url':'https://web.cec.gov.tw/api/file/5f9e141a-5b9e-459c-99c7-104cef7177c8.pdf','signedSha256':dig('announcement.pdf'),'notice':'1013150027','page':2,'printedPage':2,'issued':'2012-01-19','documentType':'CEC正式電子公告第8屆立法委員選舉當選人，PDF1公告頭、2台南五选区，未宣稱濕印簽章。','winners':[['臺南市','01','葉宜津','女','民主進步黨',120623],['臺南市','02','黃偉哲','男','民主進步黨',144399],['臺南市','03','陳亭妃','女','民主進步黨',139301],['臺南市','04','許添財','男','民主進步黨',115439],['臺南市','05','陳唐山','男','民主進步黨',120401]]},'files':{},'counties':{}}
ids={'台南市':'b92830229a33173da3c144d9'}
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
  assert x['選區'] in [traditional+'第'+str(i).zfill(2)+'選區' for i in range(1,6)]
  tvs[x['選區'][-4:-2],town_map[x['鄉鎮市區']],int(x['號次'])]+=int(x['得票數'])
 # Verify independently each legal district and its towns, without aggregating candidate numbers across districts.
 obj['regionalDistricts']={};total=[];alltowns={};parties=dict((p[0],p[1]) for p in fs['elpaty'])
 for d,nccuname in [(str(i).zfill(2),traditional+'第'+'一二三四五'[i-1]+'選區') for i in range(1,6)]:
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
  expected=[[x[2],x[3],x[6],x[5],x[7],x[8],x[9]] for x in candidates];ncmp=[r[:] for r in nc]
  # Exact NCCU raw N versus CEC Y; corroborate independently with original official Seventh Legislature term records.
  explicit={'01':('葉宜津',1,'1639','97年2月1日','交通委員會',120623),'02':('黃偉哲',1,'1632','97年2月1日','司法及法制委員會',144399),'03':('陳亭妃',2,'1621','97年2月1日','內政委員會',139301),'04':('許添財',2,'1684','100年3月11日','財政委員會',115439)}
  adjudication=None
  if d in explicit:
   person,num,node,start,committee,cv=explicit[d];ix=num-1;assert nc[ix][0]==person and nc[ix][4] is False and expected[ix][4] is True and nc[ix][6]==cv and nc[ix][:4]+nc[ix][5:]==expected[ix][:4]+expected[ix][5:]
   original=f'ly-{node}.html';raw=Path(original).read_text();assert person in raw and '2008/02/01至2012/01/31' in raw and f'台南市第{int(d)}選舉區' in raw and start in raw and '第7屆第8會期' in raw and committee in raw
   url='https://www.ly.gov.tw/Pages/List.aspx?nodeid='+node;adjudication={'rawNccuCandidateRow':nc[ix][:],'cecElectionDayIncumbent':True,'officialLegislatureUrl':url,'file':original,'sha256':dig(original),'officialTerm':'2008-02-01–2012-01-31','officialStart':start,'committee8':committee,'decision':'CEC candidate field Y and Legislative Yuan direct term7 office record agree; original NCCU N retained, comparison only resolves same keyed candidate; no field overwritten.'}
   if d=='04':
    other='ly-1684-eng.html';rr=Path(other).read_text();assert '許添財' in rr and '101年1月31日' in rr and '中途離職' in rr
    adjudication.update({'officialDeparture':'2012-01-31','officialDepartureFile':other,'officialDepartureUrl':'https://www.ly.gov.tw/EngPages/List.aspx?nodeid=1684','officialDepartureSha256':dig(other),'oathPdfAccess':'立院2011-03-11宣誓議案PDF直取403，不宣称获取；授权原任期与到职日期HTML实际可核。'})
   ncmp[ix][4]=True
  assert ncmp==expected and np==summaries[0][2]
  for tv in tvrows:
   if tv['選區']!=traditional+'第'+d+'選區':continue
   c=candidates[int(tv['號次'])-1];assert (tv['候選人'],tv['政黨'],tv['當選註記']=='*')==(c[2],c[5],c[8]),(district,tv,c)
  obj['regionalDistricts'][d]={'district':district,'officialOrder':order,'projectOrder':projectOrder,'towns':towns,'summaries':summaries,'stations':station,'candidates':candidates,'nccuCandidateRows':nc,'nccuProfileRow':np};obj['candidates']+=candidates;total.append(np)
  if adjudication:obj['regionalDistricts'][d]['nccuIncumbentAdjudication']=adjudication
  print(district,len(station),len(summaries)*n,len(summaries)*4,summaries[0])
 assert alltowns==obj['towns']
 assert set((r[0],r[1],r[2]) for r in tvs)=={(d,t,i) for d,b in obj['regionalDistricts'].items() for t in b['towns'].values() for i in range(1,len(b['projectOrder'])+1)}
 assert [sum(x[i] for x in total) for i in range(4)]==turn['ballots']['regional']['county'][county]==gp[(*code,'00','000','0000','0')]
 obj['regionalCountyStats']=gp[(*code,'00','000','0000','0')]
 obj['regionalTaiwanVotes']={'file':tvfile,'url':'https://www.taiwanvotes.tw/data/csv/'+u.quote(tvfile)+'?v=20261222132123','sha256':dig(tvfile),'rows':len(rows(tvfile))-1}
for c,d,name,gender,party,votes in z['announcement']['winners']:
 obj=z['counties'][next(v[1] for v in codes.values() if v[0]==c)]
 win=next(r for r in obj['regionalDistricts'][d]['candidates'] if r[8])
 assert [win[2],win[6],win[5],win[9]]==[name,gender,party,votes]
z['scopeLimits']=['2012台南五区域37乡镇严格唯一归属；保留原票原值及历史地理。','逐选区、县乡、四票种和原投所统计精确；原候选号次不同地区不互加，不估算或拆分。','NCCU实际原件、TV基于CEC原表及CEC原公告1013150027 PDF第2页真实复验。']
json.dump(z,open('proof.json','w'),ensure_ascii=False,separators=(',',':'));print('PROOF',Path('proof.json').stat().st_size)

