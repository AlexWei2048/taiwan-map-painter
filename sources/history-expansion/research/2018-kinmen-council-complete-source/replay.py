import csv,json,collections as C,hashlib,re,subprocess
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import quote
B=Path('.'); J=lambda p:json.load(open(p)); H=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest(); nums=lambda s:int(s.replace(',',''))
S=J('formal.json');T=J('council-town.json');P=J('council-profiles.json');V=J('village.json');prior=J('previous-direct.json')
class Table(HTMLParser):
 def __init__(self):super().__init__();self.row=None;self.cell=None;self.rows=[]
 def handle_starttag(self,t,a):
  if t=='tr':self.row=[]
  if t=='td' and self.row is not None:self.cell=''
 def handle_data(self,d):
  if self.cell is not None:self.cell+=d
 def handle_endtag(self,t):
  if t=='td' and self.cell is not None:self.row.append(self.cell.strip());self.cell=None
  if t=='tr' and self.row is not None:self.rows.append(self.row);self.row=None
def table(p):
 x=Table();x.feed(Path(p).read_text());return x.rows
def pdf(p,f,l):return subprocess.check_output(['pdftotext','-f',str(f),'-l',str(l),'-layout',p,'-'],text=True)
def rows(p):return [[v.lstrip("'") for v in r] for r in csv.reader(open(p,encoding='utf-8-sig'))]
fs=['registered_voters','ballots_cast','valid_votes','invalid_votes']; towns={'金城鎮':'金城镇','金寧鄉':'金宁乡','烏坵鄉':'乌坵乡','金沙鎮':'金沙镇','金湖鎮':'金湖镇','烈嶼鄉':'烈屿乡'}
norm=lambda t:'乌坵乡' if t=='乌丘乡' else t
ids=['2018-council:金门县:regional:第'+str(i)+'选举区' for i in [1,2,3]]
cs={x['candidacy_id']:x for x in S['candidacies'] if x['contest_id'] in ids};ds={x['contest_id']:x for x in S['contests'] if x['contest_id'] in ids}
assert len(cs)==35 and len(ds)==3
parties=dict(rows('elpaty.csv'));official=[r for r in rows('elcand.csv') if r[:2]==['09','020']]
assert len(official)==35 and H('elcand.csv')=='16951fe545070e2c7df1e5d7e6922b4ff4513acbdc718675d02b41ce636b723e'
register=[]
for l in pdf('register.pdf',19,20).splitlines():
 m=re.match(r'\s*金門縣第([1-3])選舉區\s+(\S+)\s+(\S+)\s+(\S+)',l)
 if m:register.append([int(m[1]),m[2],m[3],m[4]])
assert len(register)==35
N=table('nccu-kinmen-roster.html');Q=table('nccu-kinmen-districts.html');assert len(N)==35 and len(Q)==3
NMap={(int('一二三'.index(r[0][4])+1),int(r[2])):r for r in N}
# Notice visual original PDF30/31 exact signed final. No subsequent recount inferred.
winners=[
[1,'董森堡','男','無',2843,30],[1,'許玉昭','女','中國國民黨',2388,30],[1,'石永城','男','無',2314,30],
[1,'王碧珍','女','無',2082,31],[1,'楊永立','男','無',2081,31],[1,'歐陽儀雄','男','中國國民黨',1994,31],[1,'洪允典','男','中國國民黨',1978,31],[1,'許建中','男','中國國民黨',1791,31],[1,'唐麗輝','女','無',1703,31],[1,'李養生','男','無',1464,31],
[2,'陳志龍','男','無',2597,31],[2,'李應文','男','中國國民黨',2454,31],[2,'蔡水游','男','中國國民黨',2115,31],[2,'周子傑','男','無',2070,31],[2,'張雲德','男','中國國民黨',1958,31],[2,'蔡春生','男','中華民族致公黨',1782,31],[2,'王秀玉','女','中國國民黨',949,31],[3,'洪成發','男','中國國民黨',2209,31],[3,'洪鴻斌','男','無',1952,31]]
wm={(r[0],r[1]):r for r in winners}
nop=lambda s:'無' if s=='無黨籍及未經政黨推薦' else s
tv=list(csv.DictReader(open('tv.csv',encoding='utf-8-sig')));assert len(tv)==538 and H('tv.csv')=='3f8275db7b75ad4a0db96c8f51660cab7b0dac43ccc2bdc765a47c721fb1a377'
tvg=C.Counter();tvv={}
for r in tv:
 d=int(re.search(r'第0*(\d+)選區',r['選區'])[1]);n=int(r['號次']);k=(d,r['鄉鎮市區'],r['村里'],n);assert k not in tvv;tvv[k]=int(r['得票數']);tvg[d,r['鄉鎮市區'],n]+=int(r['得票數'])
 c=cs[ids[d-1]+':'+str(n)];assert (r['候選人'],r['政黨'],r['當選註記'] in ['*','!'])==(c['candidate_name_official'],c['party_name_official'],c['elected_official'])
# Exact original station printed rows, no station splits.
pages=subprocess.check_output(['pdftotext','-layout','stations.pdf','-'],text=True).split('\f');seen={}
for page in range(4,13):
 d=int(re.search(r'第\s*(\d+)\s*選舉區',' '.join(pages[page-1].splitlines()[:3]))[1])
 for li,line in enumerate(pages[page-1].splitlines(),1):
  a=line.split()
  if len(a)<3 or not a[0].endswith(('里','村')) or not re.fullmatch(r'\d{4}',a[1]) or not all(re.fullmatch(r'[\d,]+|[\d]*\.\d+',n) for n in a[2:]):continue
  v=seen.setdefault((d,a[1]),{'name':a[0],'votes':[],'stats':None,'pages':[]});assert v['name']==a[0];v['pages'].append(page);cells=a[2:]
  if '.' in cells[-1]:
   A,B,Cc,D,E,F,G=map(nums,cells[-8:-1]);assert A+B==Cc and Cc+D==E and E+F==G and v['stats'] is None;v['stats']=[G,Cc,A,B];cells=cells[:-8]
  v['votes']+=list(map(nums,cells))
assert len(seen)==78
vs={};station=[];ag=C.defaultdict(list)
for u in V['units']:
 key=(int(u['districtCode']),u['nameOfficial']);assert key not in vs;vs[key]=u
for (d,num),v in sorted(seen.items()):
 u=vs[d,v['name']];assert len(v['votes'])==[20,13,2][d-1] and sum(v['votes'])==v['stats'][2]
 ag[d,v['name']].append(v['votes']+v['stats']);station.append([d,num,u['townOfficial'],v['name'],v['votes'],v['stats'],v['pages']])
assert len(ag)==len(vs)==37
for (d,v),allrows in ag.items():
 u=vs[d,v];town=u['townOfficial'];actual=[x[1] for x in u['votes']]+[u['statistics'][f] for f in fs];summ=[sum(x) for x in zip(*allrows)];assert summ==actual and summ[:-4]==[tvv[d,town,v,n] for n in range(1,len(u['votes'])+1)]
# Printed CEC county table2 pages2-6; issued ballots not mixed with four core stats.
p=pdf('towns.pdf',2,6).split('\f');raw={}
for j,(d,start,count,withStats) in enumerate([(1,0,16,False),(1,16,4,True),(2,0,13,False),(2,13,0,True),(3,0,2,True)]):
 for l in p[j].splitlines():
  m=re.match(r'^\s*(總\s*計|金城鎮|金寧鄉|烏坵鄉|金沙鎮|金湖鎮|烈嶼鄉)\s+(.*)$',l)
  if not m:continue
  t='' if '總' in m[1] else m[1];x=m[2].split();row=raw.setdefault((d,t),([],None));assert len(row[0])==start;row[0].extend(map(nums,x[:count]))
  if withStats:
   A,B,Cc=map(nums,x[count:count+3]);G=nums(x[-2]);assert A+B==Cc and Cc<=G;raw[d,t]=(row[0],[G,Cc,A,B])
assert len(raw)==9
arch={x['contest_id']:x for x in T['contests'] if x['contest_id'] in ids};profiles={x['contest_id']:x for x in P['contests'] if x['contest_id'] in ids}
candidates=[];contests=[];townRows=[];townStats=[];discrep=[]
for d,id in enumerate(ids,1):
 c=ds[id];votes,stats=raw[d,''];assert stats==[c[f] for f in fs] and sum(votes)==stats[2]
 q=Q[d-1];assert [int(q[i]) for i in [2,9,10,11]]==stats and int(q[6])==c['seats']
 csd=sorted((x for x in cs.values() if x['contest_id']==id),key=lambda x:int(x['ballot_number']));assert len(csd)==len(votes)
 contests.append([id,d,c['seats'],stats])
 for x in csd:
  n=int(x['ballot_number']);ce=next(r for r in official if int(r[2])==d and int(r[5])==n);nr=NMap[d,n]
  mark=ce[14].strip();pa=parties[ce[7]] if ce[7]!='999' else '無黨籍及未經政黨推薦'
  assert [ce[6],pa,'男' if ce[8]=='1' else '女',ce[13]=='Y',mark in ['*','!'],votes[n-1]]==[x['candidate_name_official'],x['party_name_official'],x['gender'],x['incumbent_at_election'],x['elected_official'],x['votes']]
  assert [nr[1],nr[5],'男' if nr[3]=='M' else '女',nr[9]=='Y',int(nr[6])] == [ce[6],pa,x['gender'],x['incumbent_at_election'],x['votes']]
  assert x['birth_year']==int(nr[4])==1911+int(ce[9][:3])
  assert any(r[0]==d and r[2:]==[ce[6],nop(pa)] for r in register)
  if (nr[8]=='Y')!=x['elected_official']:
   assert (d,n,ce[6],mark,nr[8],x['votes'])==(2,11,'謝東龍','-','Y',1767);discrep.append([d,n,ce[6],mark,nr[8],x['elected_official']])
  win=wm.get((d,ce[6]));assert bool(win)==x['elected_official']
  if win:assert win[2:5]==[x['gender'],nop(pa),x['votes']]
  candidates.append([x['candidacy_id'],id,n,x['candidate_name_official'],x['candidate_name'],x['party_name_official'],x['party_name'],x['gender'],x['incumbent_at_election'],x['elected_official'],x['votes'],x['birth_year'],x['elected_mark'],mark,nr])
 for (di,t),(v,st) in raw.items():
  if di!=d or not t:continue
  name=towns[t];a=next(r for r in profiles[id]['town_profiles'] if norm(r['town'])==name);assert st==[a[f] for f in fs]
  ar={int(x['ballot_number']):x for x in arch[id]['rows'] if norm(x['town'])==name};assert len(ar)==len(v)
  rr=[x for x in station if x[0]==d and x[2]==t];assert [sum(x) for x in zip(*(r[4]+r[5] for r in rr))]==v+st
  for n,val in enumerate(v,1):assert val==ar[n]['votes']==tvg[d,t,n];townRows.append([id,name,n,ar[n]['candidacy_id'],val])
  townStats.append([id,name,st])
assert len(discrep)==1 and len(townRows)==88 and len(townStats)==6 and len(winners)==19
assert sum(c[3][0] for c in contests)==117763 and sum(c[3][1] for c in contests)==50385 and sum(c[3][2] for c in contests)==48197
urls={'nccu-kinmen-roster.html':'https://vote.nccu.edu.tw/cec/vote3.asp?pass1=O%3A89%40%38%3E9%3A%40888888iii%28%28','nccu-kinmen-districts.html':'https://vote.nccu.edu.tw/cec/vote4211.asp?pass1=O%3A89%40%38%3E9%3A%40888888','notice.pdf':'https://web.cec.gov.tw/api/file/6775c8f3-1cef-4e77-ba21-25beed32ac6b.pdf','towns.pdf':'https://web.cec.gov.tw/api/file/0a9be4e9-8474-475e-9009-2c395e04f38a.pdf','stations.pdf':'https://web.cec.gov.tw/api/file/4b1440ac-e622-46b5-87a9-350eb43d8b18.pdf','register.pdf':'https://web.cec.gov.tw/api/file/79937055-6206-40f2-b862-f01e47b943ac.pdf','meeting.pdf':'https://web.cec.gov.tw/api/file/45c52e6d-7909-4b68-820a-d242c07bd939.pdf','bulletin12.pdf':'https://web.cec.gov.tw/api/file/eb06086c-0dc5-49bf-967c-3a138170d8ca.pdf','bulletin3.pdf':'https://bulletin.cec.gov.tw/'+quote('01選舉公報/06縣市議員/107年/18金門縣/第3選舉區.pdf',safe='/'),'tv.csv':'https://www.taiwanvotes.tw/data/csv/'+quote('縣市議員_2018_金門縣.csv')+'?v=20261215012911'}
mirror='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/e1ddf82858b64ab41572e7dece0119d528d0c858/voteData/'+quote('2018-107年地方公職人員選舉/縣市區域議員',safe='/')+'/'
for f in ['elcand.csv','elpaty.csv']:urls[f]=mirror+f
proof={'schemaVersion':1,'year':2018,'office':'council','county':'金门县','taskId':'c1a458e7788d48284d2ec881','pollingDate':'2018-11-24','sourceFamily':'CEC official scanned declaration / printed precinct & town tables, exact official CEC candidate CSV mirror hash same as #1264 archived official ZIP; NCCU individual and district HTML original; TV same-source replay','sources':{f:{'url':u,'bytes':Path(f).stat().st_size,'sha256':H(f)} for f,u in urls.items()},'announcement':{'number':'1073150509','date':'2018-11-30','physicalPages':[30,31],'signature':'末页原印代理签章、原印戳；目视19当选姓名、性别、正式推荐、票数','winners':winners},'registration':register,'nccuDistrictRows':Q,'candidates':candidates,'contests':contests,'townRows':sorted(townRows),'townStats':sorted(townStats),'stations':station,'adjudication':{'difference':discrep,'cecRawMark':'-','nccuOriginalWinner':'Y','formalWinner':False,'tvMarker':'-','womenReservedWinner':{'candidate':'王秀玉','votes':949,'mark':'!'},'cnaContemporary':'https://www.cna.com.tw/news/aloc/201811270026.aspx','countyContemporary':'https://www.kmdn.gov.tw/1117/1271/1272/300361?cprint=pt','scope':'选举日正式当选，不推定之后任职、裁判或递补；同期本人拒绝验票，未发现更正公告。'},'extent':{'districts':3,'candidates':35,'winners':19,'towns':6,'townVotes':88,'townStatFields':24,'stations':78,'rawVillageCells':538,'villageUnits':37},'formalAssetBlob':'5fb5c2c95b5a0d18f226a75b072e21582c8087aa','existingReplay':'旧来源专项已核七项但source尚未完成；新取CED签章19人、NCCU逐人/分区原HTML、原CEC登记CSV hash匹配，未重新计量旧数据。'}
Path('proof.json').write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
print('verified',proof['extent'],'district',contests,'NCCU discrepancy',discrep)
