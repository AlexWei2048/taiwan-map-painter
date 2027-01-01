import csv,json,collections,hashlib,urllib.parse as u
from pathlib import Path
def rows(p):return list(csv.reader(open(p,encoding='utf-8-sig')))
def dig(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
codes={('10','020'):('嘉義市','嘉义市')}
town_map={'東區':'东区','西區':'西区'}
kindtitle={'regional':'區域立委','party':'立委不分區政黨票','plains':'平地原住民立委','mountain':'山地原住民立委'}
party_order=['合一行动联盟','中华统一促进党','亲民党','安定力量','台湾基进','时代力量','新党','喜乐岛联盟','中国国民党','一边一国行动党','劳动党','绿党','宗教联盟','民主进步党','台湾民众党','台湾维新','台澎党','国会政党联盟','台湾团结联盟']
s=json.load(open('history-legislative-2020.json'));turn=json.load(open('history-legislative-turnout-2020.json'))
z={'schemaVersion':1,'year':2020,'office':'legislative','scope':'chiayi_city_four_ballots_complete_source_only','pollingDate':'2020-01-11','officialArchive':{'url':'https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip','bytes':110316470,'centralDirectorySha256':dig('central.bin'),'range':[76602582,83806868],'rangeSha256':dig('fourballots.bin')},'nccu':{'candidateUrl':'https://vote.nccu.edu.tw/cec/vote3.asp?pass1=J%3A8%3A8I8888888888iii%28%28','profileUrl':'https://vote.nccu.edu.tw/cec/vote421.asp?pass1=J%3A8%3A8I8888888888','access':'2027-01-01 实际公开网页渲染候选L390–397及县概况L77逐行读取；直接HTML HTTP503，未取得源字节，不声明SHA。'},'announcement':{'url':'https://web.cec.gov.tw/api/file/6ab925ff-d453-4b86-9108-641125a08128.pdf','signedSha256':dig('signed.pdf'),'notice':'1093150021','page':3,'winners':[['嘉義市','王美惠','女','民主進步黨',80333]]},'files':{},'counties':{}}
ids={'嘉义市':'b5920ca9d812071cb5c2b283'}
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

# Actual NCCU public rendered rows 390–397 and profile row77.
nccu={'嘉义市':[['陳泰山','1','男','無黨籍及未經政黨推薦',False,False,215],['凌子楚','2','男','無黨籍及未經政黨推薦',False,False,7270],['戴寧','3','女','無黨籍及未經政黨推薦',False,False,14000],['黃宏成台灣阿成世界偉人財神總統','4','男','無黨籍及未經政黨推薦',False,False,1208],['傅大偉','5','男','中國國民黨',False,False,53154],['王美惠','6','女','民主進步黨',False,True,80333],['蔡永泉','7','男','無黨籍及未經政黨推薦',False,False,3501],['郭瑞豐','8','男','國會政黨聯盟',False,False,338]]}
nccuProfiles={'嘉义市':[213240,162257,160019,2238]}
for county,obj in z['counties'].items():
 assert nccu[county]==[[x[2],x[3],x[6],x[5],x[7],x[8],x[9]] for x in obj['candidates']],(county,'NCCU candidate')
 assert nccuProfiles[county]==obj['ballots']['regional']['summaries'][0][2]
 obj['nccuCandidateRows']=nccu[county];obj['nccuProfileRow']=nccuProfiles[county]
z['scopeLimits']=['仅2020嘉义市四票种原ZIP对应县乡票格和统计，区域8候选及正式签章当选公告；原值不动，既有全国候选和席次不重复计。','投开票所原资料不分拆、不涉及地图法界；维持原状。','TaiwanVotes基于CEC原档非独立采集；NCCU实际公开渲染8候选及县概况直接HTTP503不声明源字节SHA。']
json.dump(z,open('proof.json','w'),ensure_ascii=False,separators=(',',':'));print('PROOF',Path('proof.json').stat().st_size)
