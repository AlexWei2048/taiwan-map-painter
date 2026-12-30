import csv,json,collections,hashlib,urllib.parse as u,re
from pathlib import Path
from html.parser import HTMLParser
def rows(p):return list(csv.reader(open(p,encoding='utf-8-sig')))
def dig(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def eq(a,b,*w):assert a==b,(w,a,b)
def sums(a,n):return [sum(r[i] for r in a) for i in range(n)]
codes={('65','000'):('新北市','新北市','802907b8f32d4b745ddfc718')}
trans=str.maketrans({'區':'区','橋':'桥','莊':'庄','樹':'树','鶯':'莺','峽':'峡','蘆':'芦','門':'门','雙':'双','貢':'贡','萬':'万','烏':'乌','來':'来'})
kt={'regional':'區域立委','party':'立委不分區政黨票','plains':'平地原住民立委','mountain':'山地原住民立委'}
partyOrder=['小民参政欧巴桑联盟','台湾绿党','台湾双语无法党','台湾基进','中华统一促进党','民主进步党','制度救世岛','时代力量','中国国民党','司法改革党','新党','台湾民众党','台湾维新','亲民党','人民最大党','台湾团结联盟']
s=json.load(open('history-legislative-2024.json'));t=json.load(open('history-legislative-turnout-2024.json'))
z={'schemaVersion':1,'year':2024,'office':'legislative','scope':'newtaipei_split_town_four_ballots_twelve_districts_complete_source_only','pollingDate':'2024-01-13','officialArchive':{'url':'https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip','bytes':110316470,'etag':'dcba1ac908edc1:0','centralDirectorySha256':dig('central.bin'),'range':[90860318,97373126],'rangeSha256':dig('fourballots.bin')},'nccu':{'candidateUrl':'https://vote.nccu.edu.tw/cec/vote3.asp?pass1=J%3A8%3A%3CI8888888888iii%28%28','candidateSha256':dig('nccu3.html'),'profileUrl':'https://vote.nccu.edu.tw/cec/vote421.asp?pass1=J%3A8%3A%3CI8888888888','profileSha256':dig('nccu421.html')},'announcement':{'url':'https://web.cec.gov.tw/api/file/f00cb654-2a85-4b12-9d7b-cb576969c19f.pdf','textCopy':'https://web.cec.gov.tw/api/file/4a5b0001-a14d-4319-8dc1-676f5312c702.pdf','signedSha256':dig('signed.pdf'),'notice':'1133150030','pages':[1,2],'visuallyCheckedWinners':[['新北市','01','洪孟楷','男','中國國民黨',158596,1],['新北市','02','林淑芬','女','民主進步黨',118544,1],['新北市','03','李坤城','男','民主進步黨',100141,1],['新北市','04','吳秉叡','男','民主進步黨',107772,1],['新北市','05','蘇巧慧','女','民主進步黨',98586,1],['新北市','06','張宏陸','男','民主進步黨',78847,2],['新北市','07','葉元之','男','中國國民黨',78134,2],['新北市','08','張智倫','男','中國國民黨',89808,2],['新北市','09','林德福','男','中國國民黨',98260,2],['新北市','10','吳琪銘','男','民主進步黨',103437,2],['新北市','11','羅明才','男','中國國民黨',123399,2],['新北市','12','廖先翔','男','中國國民黨',92489,2]]},'files':{},'counties':{}}
for code,(trad,c,task) in codes.items():z['counties'][c]={'taskId':task,'officialCode':list(code),'towns':{},'ballots':{},'districts':[],'candidates':[]}
for k,title in kt.items():
 f={x:rows(k+'-'+x+'.csv') for x in ['elbase','elcand','elctks','elprof','elpaty']}
 z['files'][k]={x:{'sha256':dig(k+'-'+x+'.csv'),'bytes':Path(k+'-'+x+'.csv').stat().st_size,'rows':len(v)} for x,v in f.items()}
 for code,(trad,c,task) in codes.items():
  q=z['counties'][c]; towns={x[3]:x[5].translate(trans) for x in f['elbase'] if tuple(x[:2])==code and x[3]!='000' and x[4]=='0000'};trtown={x[5]:x[5].translate(trans) for x in f['elbase'] if tuple(x[:2])==code and x[3]!='000' and x[4]=='0000'}
  eq(set(towns.values()),set(t['ballots'][k]['town'][c]),c,k);eq(len(set(towns.values())),len(towns))
  if not q['towns']:q['towns']=towns
  eq(q['towns'],towns)
  vv={tuple(x[:6])+(int(x[6]),):int(x[7]) for x in f['elctks'] if tuple(x[:2])==code};gp={tuple(x[:6]):[int(x[i]) for i in [9,8,6,7]] for x in f['elprof'] if tuple(x[:2])==code};eq(len(vv),sum(tuple(x[:2])==code for x in f['elctks']));eq(len(gp),sum(tuple(x[:2])==code for x in f['elprof']))
  tf=title+'_2024_'+trad+'.csv';tv=list(csv.DictReader(open(tf,encoding='utf-8-sig')));tvmeta={'file':tf,'url':'https://www.taiwanvotes.tw/data/csv/'+u.quote(tf)+'?v=20261222132123','sha256':dig(tf),'rows':len(tv)}
  def replay(d,subtowns,cc,axis):
   n=len(cc);order=[x[6] for x in cc];eq([int(x[5]) for x in cc],list(range(1,n+1)));js=partyOrder if k=='party' else list(map(str,range(1,n+1)));eq(len(js),n)
   finalDistrict=c+'第'+d+'选区' if k=='regional' else '';tvsub=[x for x in tv if x['選區']==trad+'第'+d+'選區'] if k=='regional' else tv
   tc=collections.Counter()
   for x in tvsub:
    town=trtown[x['鄉鎮市區']];eq(town in subtowns.values(),True);num=order.index(x['政黨'])+1 if k=='party' else int(x['號次']);tc[town,num]+=int(x['得票數'])
    if k=='regional':eq(x['候選人'],order[num-1])
   summaries=[];stations=[]
   for ck,town in [('000',''),*subtowns.items()]:
    a=(*code,d if k=='regional' else ('01' if town else '00'),ck,'0000','0000');v=[vv[a+(i,)] for i in range(1,n+1)];st=gp[a];eq(sum(v),st[2]);eq(st[1],st[2]+st[3]);assert st[0]>=st[1]
    eq(v,[tc[town,i] for i in range(1,n+1)] if town else [sum(tc[T,i] for T in subtowns.values()) for i in range(1,n+1)],c,k,d,town,'TV')
    if k!='regional':eq(st,t['ballots'][k]['town'][c][town] if town else t['ballots'][k]['county'][c],c,k,town)
    rr=[r for r in s['rows'] if r['county']==c and r['electorate']==k and r['level']==('town' if town else 'county') and r['town']==town and (k!='regional' or r['district']==finalDistrict)];eq(len(rr),n);eq(v,[next(r for r in rr if (r['party'] if k=='party' else r['number'])==j)['votes'] for j in js],c,k,d,town,'project')
    sg=sorted(g for g in gp if g[5]!='0000' and (k!='regional' or g[2]==d) and (not town or g[3]==ck))
    if town:
     for g in sg:
      votes=[vv[g+(i,)] for i in range(1,n+1)];p=gp[g];eq(sum(votes),p[2]);eq(p[1],p[2]+p[3]);assert p[0]>=p[1];stations.append([town,g[4],g[5],votes,p])
    eq(v,[sum(vv[g+(i,)] for g in sg) for i in range(1,n+1)]);eq(st,sums([gp[g] for g in sg],4));summaries.append([town,v,st])
   eq(summaries[0][1],sums([r[1] for r in summaries[1:]],n));eq(summaries[0][2],sums([r[2] for r in summaries[1:]],4));return {'officialOrder':order,'projectOrder':js,'summaries':summaries,'stations':stations},len(tvsub)
  if k=='regional':
   dist={d:{x[3]:trtown[x[5]] for x in f['elbase'] if tuple(x[:2])==code and x[2]==d and x[3]!='000' and x[4]=='0000'} for d in sorted(set(x[2] for x in f['elcand'] if tuple(x[:2])==code))};eq(len(dist),12);alltowns=[k for sub in dist.values() for k in sub];eq(set(alltowns),set(towns));splits=sorted(towns[k] for k in set(alltowns) if alltowns.count(k)>1);eq(splits,sorted(['板桥区','三重区','中和区','新庄区']));q['splitTowns']=splits;alltv=0
   parties=dict((a[0],a[1]) for a in f['elpaty'])
   for d,sub in dist.items():
    cc=sorted([x for x in f['elcand'] if tuple(x[:3])==(*code,d)],key=lambda x:int(x[5]));r,count=replay(d,sub,cc,None);alltv+=count;district=c+'第'+d+'选区';dr=next(x for x in s['contests'] if x['county_name']==c and x['district_name']==district and x['electorate']==k);eq(dr['seats'],1);eq(dr['valid_votes'],r['summaries'][0][2][2]);cs=sorted([x for x in s['candidacies'] if x['contest_id']==dr['contest_id']],key=lambda x:int(x['ballot_number']));eq(len(cs),len(cc));cand=[]
    for x,a in zip(cs,cc):eq(int(x['ballot_number']),int(a[5]));eq(x['votes'],r['summaries'][0][1][int(a[5])-1]);eq(x['elected_official'],a[14]=='*');cand.append([x['candidacy_id'],x['candidate_name'],a[6],str(int(a[5])),x['party_name'],parties[a[7]] if a[7]!='999' else '無黨籍及未經政黨推薦','男' if a[8]=='1' else '女',a[13]=='Y',a[14]=='*',x['votes']])
    r.update({'districtCode':d,'district':district,'contestId':dr['contest_id'],'nccuLabel':trad+'第'+['一','二','三','四','五','六','七','八','九','十','十一','十二'][int(d)-1]+'選區','towns':sub,'candidates':cand});q['candidates']+=cand;q['districts'].append(r)
   eq(alltv,len(tv));st=gp[(*code,'00','000','0000','0000')];eq(st,t['ballots'][k]['county'][c]);eq(st,sums([d['summaries'][0][2] for d in q['districts']],4));townStats={town:sums([r[2] for d in q['districts'] for r in d['summaries'] if r[0]==town],4) for town in towns.values()};eq(townStats,t['ballots'][k]['town'][c]);allstations=[(r[0],r[2]) for d in q['districts'] for r in d['stations']];eq(len(allstations),len(set(allstations)));q['ballots'][k]={'taiwanVotes':tvmeta,'countyStats':st,'townStats':townStats};print(c,k,len(allstations),splits,flush=True)
  else:
   cc=sorted([x for x in f['elcand'] if x[:2]==['00','000']],key=lambda x:int(x[5]));r,count=replay('00',towns,cc,None);r['taiwanVotes']=tvmeta;q['ballots'][k]=r;print(c,k,len(r['stations']),flush=True)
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
 P=Table();P.feed(open(f).read())
 for q in z['counties'].values():
  for d in q['districts']:
   a=[r for r in P.rows if r and r[0]==d['nccuLabel']]
   if f=='nccu3.html':
    eq(len(a),len(d['candidates']))
    for r,x in zip(a,d['candidates']):eq([r[1],str(int(r[2])),r[3],r[5],int(r[6]),r[8],r[9]],[x[2],x[3],'M' if x[6]=='男' else 'F',x[5],x[9],'Y' if x[8] else 'N','Y' if x[7] else 'N'],r,x)
    d['nccuCandidateRows']=a
   else:eq(len(a),1);eq(list(map(int,[a[0][2],*a[0][9:12]])),d['summaries'][0][2]);d['nccuProfileRow']=a[0]
eq([[c[2],c[6],c[5],c[9]] for d in z['counties']['新北市']['districts'] for c in d['candidates'] if c[8]],[r[2:6] for r in z['announcement']['visuallyCheckedWinners']]);z['scopeLimits']=['区域十二选区独立键，4个分割乡镇按官方逐所及选区乡镇原表真实分组、合计；原件逐所及正式县乡票、统计和名录。','区级直接统计原件保留；本次不改正式contest的null字段。','全国原住民及不分区候选不重复计。','台湾Votes基于CEC，政大独立名录及概况，地理与法界不认证。']
json.dump(z,open('proof.json','w'),ensure_ascii=False,separators=(',',':'));print('PROOF',Path('proof.json').stat().st_size)



